//! Where the files are, and reading and writing them.
//!
//! An app has two files, in a directory of its own that no other app uses:
//!
//! - `ai-sdk-catalog.json`: the config, which the settings screen reads and
//!   writes as text;
//! - `keys.json`: the values `{env:NAME}` stands for, each under its name, for
//!   keys that are not kept in the system keychain.

use std::collections::HashMap;
use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

use serde_json::{Map, Value as Json};

use crate::Result;

/// The name of the config file in the app's directory.
pub const CONFIG: &str = "ai-sdk-catalog.json";

/// The name of the keys file in the app's directory.
pub const KEYS: &str = "keys.json";

/// The app's config file: where it is, or where the first save makes it.
pub struct ConfigFile {
    pub path: PathBuf,
}

/// A file's text. A file that is not there yet has none.
pub fn read(path: &Path) -> Result<String> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(text),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(String::new()),
        Err(error) => Err(error.into()),
    }
}

/// One write at a time. The commands run on several threads at once, a file
/// is replaced by way of a neighbour whose name is fixed, and the keys file is
/// read, changed and written back: two writers at once would take each
/// other's neighbour away, or lose each other's key.
static WRITING: Mutex<()> = Mutex::new(());

fn writing() -> MutexGuard<'static, ()> {
    WRITING.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Writes a file whole, or not at all: the text goes to a neighbour first and
/// takes the file's place in one step. Only the user can read it, since a
/// config may hold a key.
pub fn save(path: &Path, text: &str) -> Result<()> {
    let _one = writing();
    write(path, text)
}

fn write(path: &Path, text: &str) -> Result<()> {
    let dir = path.parent().unwrap_or(Path::new("."));
    fs::create_dir_all(dir)?;
    let draft = path.with_extension("tmp");
    let mut options = fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut file = options.open(&draft)?;
    file.write_all(text.as_bytes())?;
    file.sync_all()?;
    fs::rename(&draft, path)?;
    Ok(())
}

/// What the keys file holds now. No file, or an empty one, holds nothing.
fn entries(path: &Path) -> Result<Map<String, Json>> {
    let text = read(path)?;
    if text.trim().is_empty() {
        return Ok(Map::new());
    }
    Ok(serde_json::from_str(&text)?)
}

/// The keys file as it is now: the names it holds, each with its value.
pub fn stored_keys(path: &Path) -> Result<HashMap<String, String>> {
    Ok(entries(path)?
        .into_iter()
        .filter_map(|(name, value)| match value {
            Json::String(value) => Some((name, value)),
            _ => None,
        })
        .collect())
}

/// Puts a value into the keys file under a name, or takes the name out. The
/// other names stay as they are, in their order.
pub fn store_key(path: &Path, name: &str, value: Option<&str>) -> Result<()> {
    let _one = writing();
    let mut keys = entries(path)?;
    match value {
        Some(value) => {
            keys.insert(name.to_owned(), Json::from(value));
        }
        None => {
            keys.shift_remove(name);
        }
    }
    write(path, &format!("{}\n", serde_json::to_string_pretty(&keys)?))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// An empty directory of this test's own, removed when the test is over.
    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("catalog-plugin-{}-{name}", std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            Self(dir)
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn the_config_is_read_as_text_and_replaced_whole() {
        let dir = Scratch::new("config");
        let config = dir.0.join(CONFIG);
        // No file yet: no text, and looking for it makes nothing.
        assert_eq!(read(&config).unwrap(), "");
        assert!(!dir.0.exists());
        save(&config, "{ \"roles\": {} }\n").unwrap();
        assert_eq!(read(&config).unwrap(), "{ \"roles\": {} }\n");
        // A save replaces the text, and leaves nothing else behind.
        save(&config, "{}").unwrap();
        assert_eq!(read(&config).unwrap(), "{}");
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 1);
    }

    #[test]
    fn a_key_is_stored_found_and_forgotten() {
        let dir = Scratch::new("keys");
        let keys = dir.0.join(KEYS);
        assert!(stored_keys(&keys).unwrap().is_empty());
        store_key(&keys, "ACME_API_KEY", Some("secret")).unwrap();
        store_key(&keys, "OTHER", Some("value")).unwrap();
        assert_eq!(stored_keys(&keys).unwrap()["ACME_API_KEY"], "secret");
        store_key(&keys, "ACME_API_KEY", None).unwrap();
        let left = stored_keys(&keys).unwrap();
        assert_eq!(left.len(), 1);
        assert_eq!(left["OTHER"], "value");
    }

    #[cfg(unix)]
    #[test]
    fn a_written_file_is_the_users_alone() {
        use std::os::unix::fs::PermissionsExt;
        let dir = Scratch::new("mode");
        let keys = dir.0.join(KEYS);
        store_key(&keys, "NAME", Some("value")).unwrap();
        let mode = fs::metadata(&keys).unwrap().permissions().mode();
        assert_eq!(mode & 0o777, 0o600);
    }

    /// The commands run on several threads: keys stored at the same moment
    /// are all there afterwards.
    #[test]
    fn keys_stored_at_once_are_all_kept() {
        let dir = Scratch::new("at-once");
        let keys = dir.0.join(KEYS);
        std::thread::scope(|scope| {
            for number in 0..16 {
                let keys = &keys;
                scope.spawn(move || {
                    store_key(keys, &format!("KEY_{number}"), Some("value")).unwrap();
                });
            }
        });
        assert_eq!(stored_keys(&keys).unwrap().len(), 16);
    }

    #[test]
    fn a_keys_file_written_by_hand_keeps_its_order() {
        let dir = Scratch::new("by-hand");
        let keys = dir.0.join(KEYS);
        fs::create_dir_all(&dir.0).unwrap();
        fs::write(&keys, r#"{ "LAST": "z", "NAME": "old", "FIRST": "a" }"#).unwrap();
        store_key(&keys, "NAME", Some("new")).unwrap();
        store_key(&keys, "LAST", None).unwrap();
        assert_eq!(
            fs::read_to_string(&keys).unwrap(),
            "{\n  \"NAME\": \"new\",\n  \"FIRST\": \"a\"\n}\n"
        );
    }
}
