//! Where keys are kept and found.
//!
//! A config names its key (`"apiKey": "{env:OPENAI_API_KEY}"`) and never holds
//! it. The value of such a name is looked for in this order:
//!
//! 1. the environment variable of that name, so a key set in a shell wins;
//! 2. the system keychain (Keychain on macOS, Credential Manager on Windows,
//!    the Secret Service on Linux), under a service name that is the app's own;
//! 3. the keys file beside the config.
//!
//! A key the user enters on the settings screen goes to the keychain, unless
//! the app asks for the file instead, or the system has no keychain to offer:
//! then it goes to the keys file.

use std::collections::HashMap;
use std::io::ErrorKind;
use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use crate::files;
use crate::{Error, Result};

/// How often a deletion is looked at again on Windows, and how long after it.
/// See `forget_in_keychain`.
const PASSES: usize = 3;
const PAUSE: Duration = Duration::from_millis(100);

/// One thing at a time with the key store. The commands run on several
/// threads at once, and a lookup, a key being stored and everything being
/// forgotten are not to cross each other. On Windows this is more than
/// tidiness: a deletion that another call to Credential Manager overlaps, a
/// mere read included, can be undone (see `forget_in_keychain`).
static KEY_STORE: Mutex<()> = Mutex::new(());

fn one_at_a_time() -> MutexGuard<'static, ()> {
    KEY_STORE.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Where a key the user enters is kept.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub enum KeyStore {
    /// The system keychain: Keychain on macOS, Credential Manager on
    /// Windows, the Secret Service on Linux. Where the system has none to
    /// offer, the keys file.
    #[default]
    Keychain,
    /// The keys file beside the config, as plain text.
    File,
}

/// The key store of one app.
pub struct Keys {
    /// Where the app asked for entered keys to be kept.
    pub wanted: KeyStore,
    /// The name keys go under in the keychain: the app's identifier, unless
    /// the app gave another.
    pub service: String,
    /// The keys file.
    pub file: PathBuf,
}

impl Keys {
    fn entry(&self, name: &str) -> Result<keyring::Entry> {
        Ok(keyring::Entry::new(&self.service, name)?)
    }

    /// Where an entered key really goes: the keychain when the app asked for
    /// it and this system has one to offer, and the keys file otherwise. A
    /// Linux machine with no Secret Service running has none.
    fn store(&self) -> KeyStore {
        if self.wanted == KeyStore::Keychain && keyring::Entry::store_status().is_ok() {
            KeyStore::Keychain
        } else {
            KeyStore::File
        }
    }

    /// The value the keychain holds under a name. A keychain that cannot be
    /// read (locked, or gone) holds nothing as far as a lookup goes: the screen
    /// then says the key is missing, and saving one says what is wrong.
    fn in_keychain(&self, name: &str) -> Option<String> {
        if self.store() != KeyStore::Keychain {
            return None;
        }
        self.entry(name).ok()?.get_password().ok()
    }

    /// The values of some names. A name nothing holds is left out.
    pub fn lookup(&self, names: Vec<String>) -> Result<HashMap<String, String>> {
        let _one = one_at_a_time();
        let mut in_file = files::stored_keys(&self.file)?;
        let mut found = HashMap::new();
        for name in names {
            let value = std::env::var(&name)
                .ok()
                .filter(|value| !value.is_empty())
                .or_else(|| self.in_keychain(&name))
                .or_else(|| in_file.remove(&name));
            if let Some(value) = value {
                found.insert(name, value);
            }
        }
        Ok(found)
    }

    /// Keeps a value under a name, or forgets the name.
    pub fn set(&self, name: &str, value: Option<&str>) -> Result<()> {
        let _one = one_at_a_time();
        if self.store() == KeyStore::File {
            return files::store_key(&self.file, name, value);
        }
        match value {
            Some(value) => Ok(self.entry(name)?.set_password(value)?),
            None => self.forget_in_keychain(&[name.to_owned()]),
        }
    }

    /// Whether the keychain holds an entry under a name.
    fn holds(&self, name: &str) -> Result<bool> {
        match self.entry(name)?.get_secret() {
            Ok(_) => Ok(true),
            Err(keyring::Error::NoEntry) => Ok(false),
            Err(error) => Err(error.into()),
        }
    }

    /// Deletes the entries under these names. Forgetting what was never there
    /// is done already.
    ///
    /// On Windows an entry can come back some milliseconds after its deletion
    /// succeeded, when another call to Credential Manager overlaps the
    /// deletion (measured on Windows 11, build 26300: back after 3 to 11 ms,
    /// only for deletions another call overlapped, never otherwise). The lock
    /// keeps this app's own calls apart; another program's cannot be, so the
    /// entries are looked at again after a pause, and what is back is deleted
    /// again. The lock stays held meanwhile, or a key stored in the pause
    /// would be taken for one that came back.
    fn forget_in_keychain(&self, names: &[String]) -> Result<()> {
        let mut left = names.to_vec();
        for _ in 0..PASSES {
            for name in &left {
                match self.entry(name)?.delete_credential() {
                    Ok(()) | Err(keyring::Error::NoEntry) => {}
                    Err(error) => return Err(error.into()),
                }
            }
            if left.is_empty() || !cfg!(windows) {
                return Ok(());
            }
            std::thread::sleep(PAUSE);
            let mut back = Vec::new();
            for name in left {
                if self.holds(&name)? {
                    back.push(name);
                }
            }
            left = back;
        }
        if left.is_empty() {
            Ok(())
        } else {
            Err(Error::Kept(left.len()))
        }
    }

    /// What a search of the keychain is asked, to find this app's entries.
    /// Keychain on macOS and the Secret Service on Linux are asked for the
    /// service name itself. Credential Manager on Windows knows an entry by one
    /// name only, `<name>.<service>`, and is asked for the names that end so.
    fn search(&self) -> (&'static str, String) {
        if cfg!(windows) {
            let service: String = self
                .service
                .chars()
                .flat_map(|letter| {
                    // Every letter that means something in a pattern, as itself.
                    let plain = letter.is_alphanumeric() || letter == '_';
                    (!plain).then_some('\\').into_iter().chain([letter])
                })
                .collect();
            ("pattern", format!("\\.{service}$"))
        } else {
            ("service", self.service.clone())
        }
    }

    /// The name an entry the search found is kept under, when the entry is
    /// this app's.
    fn name_of(&self, entry: &keyring_core::Entry) -> Result<Option<String>> {
        if cfg!(windows) {
            // `<name>.<service>` does not say where the name ends when either
            // half has a dot in it, and the search finds every name that ends
            // like ours, another app's `<name>.other.<service>` too. The entry
            // itself says whose it is: it is ours when the name it states,
            // with our service, is the name it is kept under. An entry that
            // cannot be asked is not passed over, or forgetting would leave it
            // behind without a word. One that went away meanwhile is nobody's.
            return match entry.get_attributes() {
                Ok(mut attributes) => Ok(attributes.remove("username").filter(|name| {
                    attributes.get("target_name") == Some(&format!("{name}.{}", self.service))
                })),
                Err(keyring::Error::NoEntry) => Ok(None),
                Err(error) => Err(error.into()),
            };
        }
        Ok(entry
            .get_specifiers()
            .filter(|(service, _)| *service == self.service)
            .map(|(_, name)| name))
    }

    /// The names the keychain holds for this app, each once.
    fn names_in_keychain(&self) -> Result<Vec<String>> {
        let (by, what) = self.search();
        let asked = HashMap::from([(by, what.as_str())]);
        let mut names = Vec::new();
        for entry in keyring_core::Entry::search(&asked)? {
            names.extend(self.name_of(&entry)?);
        }
        names.sort();
        names.dedup();
        Ok(names)
    }

    /// Forgets every key this app keeps: each entry the keychain holds under
    /// the app's service name, and the keys file. What an environment variable
    /// says is not this app's to forget.
    ///
    /// A name found is forgotten as the entry of this app's service and that
    /// name, so an entry of another app that the search happened to find too
    /// stays as it is.
    pub fn forget_all(&self) -> Result<()> {
        let _one = one_at_a_time();
        if self.store() == KeyStore::Keychain {
            self.forget_in_keychain(&self.names_in_keychain()?)?;
        }
        match std::fs::remove_file(&self.file) {
            Err(error) if error.kind() != ErrorKind::NotFound => Err(error.into()),
            _ => Ok(()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A key store whose keys file is in a directory of this test's own, with
    /// nothing in it yet.
    fn keys(store: KeyStore, name: &str) -> Keys {
        let dir =
            std::env::temp_dir().join(format!("catalog-plugin-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        Keys {
            wanted: store,
            service: "ai-sdk-catalog-test".to_owned(),
            file: dir.join(files::KEYS),
        }
    }

    /// Removes the directory a test's keys file was written to.
    fn clean(keys: &Keys) {
        if let Some(dir) = keys.file.parent() {
            let _ = std::fs::remove_dir_all(dir);
        }
    }

    #[test]
    fn the_environment_wins_over_a_stored_key() {
        let keys = keys(KeyStore::File, "order");
        keys.set("PATH", Some("stored")).unwrap();
        keys.set("CATALOG_PLUGIN_ONLY_STORED", Some("stored"))
            .unwrap();
        let names = vec![
            "PATH".to_owned(),
            "CATALOG_PLUGIN_ONLY_STORED".to_owned(),
            "CATALOG_PLUGIN_NOWHERE".to_owned(),
        ];
        let found = keys.lookup(names).unwrap();
        assert_eq!(found["PATH"], std::env::var("PATH").unwrap());
        assert_eq!(found["CATALOG_PLUGIN_ONLY_STORED"], "stored");
        assert!(!found.contains_key("CATALOG_PLUGIN_NOWHERE"));
        clean(&keys);
    }

    /// For a system with no keychain to offer, which a test cannot make: run
    /// it on Linux with the session bus pointed nowhere,
    /// `DBUS_SESSION_BUS_ADDRESS=unix:path=/nonexistent cargo test -- --ignored no_keychain`.
    #[test]
    #[ignore = "needs a system without a keychain"]
    fn with_no_keychain_keys_go_to_the_file() {
        let keys = keys(KeyStore::Keychain, "fallback");
        assert_eq!(keys.store(), KeyStore::File);
        keys.set("CATALOG_PLUGIN_FALLBACK", Some("kept")).unwrap();
        let found = keys
            .lookup(vec!["CATALOG_PLUGIN_FALLBACK".to_owned()])
            .unwrap();
        assert_eq!(found["CATALOG_PLUGIN_FALLBACK"], "kept");
        let in_file = files::stored_keys(&keys.file).unwrap();
        assert_eq!(in_file["CATALOG_PLUGIN_FALLBACK"], "kept");
        clean(&keys);
    }

    #[test]
    fn forgetting_everything_takes_the_keys_file_away() {
        let keys = keys(KeyStore::File, "forget-file");
        keys.set("CATALOG_PLUGIN_A", Some("a")).unwrap();
        keys.set("CATALOG_PLUGIN_B", Some("b")).unwrap();
        keys.forget_all().unwrap();
        assert!(!keys.file.exists());
        assert!(
            keys.lookup(vec!["CATALOG_PLUGIN_A".to_owned()])
                .unwrap()
                .is_empty()
        );
        // With nothing left to forget, forgetting is done already.
        keys.forget_all().unwrap();
        clean(&keys);
    }

    /// Touches the real keychain of whoever runs it, so it runs only when asked
    /// for. It stores two values under a service name of its own, and one under
    /// a service whose name only ends the same way, which has to stay.
    #[test]
    #[ignore = "writes to the system keychain"]
    fn forgetting_everything_empties_the_keychain_of_this_app_only() {
        let mut keys = keys(KeyStore::Keychain, "forget-keychain");
        keys.service = format!("catalog.plugin.test.{}", std::process::id());
        let mut neighbour = self::keys(KeyStore::Keychain, "forget-neighbour");
        neighbour.service = format!("other.{}", keys.service);
        keys.set("CATALOG_PLUGIN_A", Some("a")).unwrap();
        keys.set("CATALOG.PLUGIN.B", Some("b")).unwrap();
        neighbour.set("CATALOG_PLUGIN_A", Some("theirs")).unwrap();

        // Asked under the lock, as everything that touches the key store is.
        let held = {
            let _one = one_at_a_time();
            keys.names_in_keychain().unwrap()
        };
        assert_eq!(held, ["CATALOG.PLUGIN.B", "CATALOG_PLUGIN_A"]);

        keys.forget_all().unwrap();
        let left = {
            let _one = one_at_a_time();
            keys.names_in_keychain().unwrap()
        };
        assert!(left.is_empty());
        let names = vec!["CATALOG_PLUGIN_A".to_owned(), "CATALOG.PLUGIN.B".to_owned()];
        assert!(keys.lookup(names).unwrap().is_empty());
        let theirs = neighbour
            .lookup(vec!["CATALOG_PLUGIN_A".to_owned()])
            .unwrap();
        assert_eq!(theirs["CATALOG_PLUGIN_A"], "theirs");
        neighbour.forget_all().unwrap();
        assert!(
            neighbour
                .lookup(vec!["CATALOG_PLUGIN_A".to_owned()])
                .unwrap()
                .is_empty()
        );
    }

    /// Touches the real keychain of whoever runs it, so it runs only when asked
    /// for: `cargo test -p tauri-plugin-ai-sdk-catalog -- --ignored`. It stores
    /// one value under a name of its own and removes it again.
    #[test]
    #[ignore = "writes to the system keychain"]
    fn a_key_goes_to_the_keychain_and_comes_back() {
        let keys = keys(KeyStore::Keychain, "keychain");
        let name = format!("CATALOG_PLUGIN_TEST_{}", std::process::id());
        keys.set(&name, Some("kept")).unwrap();
        let found = keys.lookup(vec![name.clone()]).unwrap();
        assert_eq!(found[&name], "kept");
        keys.set(&name, None).unwrap();
        assert!(keys.lookup(vec![name.clone()]).unwrap().is_empty());
        // Forgetting twice is not an error.
        keys.set(&name, None).unwrap();
        // The keychain held it all along: no keys file was made.
        assert!(!keys.file.exists());
    }
}
