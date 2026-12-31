//! The half of the settings screen of `ai-sdk-catalog-settings` that cannot
//! run in a webview: reading and writing the app's config file, keeping keys
//! in the system keychain, and showing a page of the screen's documentation
//! in the system's browser.
//!
//! An app adds it in one line:
//!
//! ```ignore
//! tauri::Builder::default().plugin(tauri_plugin_ai_sdk_catalog::init())
//! ```
//!
//! and allows its windows to call it with `"ai-sdk-catalog:default"` in a
//! capability file: the window with the settings screen, and each window that
//! calls a model. The page side is `tauriHost()` of the npm package
//! `ai-sdk-catalog-settings/tauri`.
//!
//! An app has a config file and keys of its own. Nothing is shared between
//! apps.
//!
//! An app that offers to put everything back as it was installed forgets the
//! keys with [`forget_keys`]: they are in the keychain, not in a directory the
//! app can delete.

use std::path::PathBuf;
use std::sync::Arc;

use tauri::{
    Manager, Runtime,
    plugin::{Builder as PluginBuilder, TauriPlugin},
};

mod commands;
mod docs;
mod error;
mod files;
mod keys;

pub use error::{Error, Result};
pub use files::{CONFIG as CONFIG_FILE, KEYS as KEYS_FILE};
pub use keys::KeyStore;

/// The plugin with its places chosen. Leave everything out for the usual ones.
#[derive(Default)]
pub struct Builder {
    app_dir: Option<PathBuf>,
    store: KeyStore,
    service: Option<String>,
}

impl Builder {
    /// The plugin at the usual places, to change with the methods below.
    pub fn new() -> Self {
        Self::default()
    }

    /// The directory of this app's files: its config, `ai-sdk-catalog.json`,
    /// and `keys.json` beside it. Default: the app's config directory, as the
    /// operating system places it.
    pub fn app_dir(mut self, dir: impl Into<PathBuf>) -> Self {
        self.app_dir = Some(dir.into());
        self
    }

    /// Where a key the user enters is kept. Default: the system keychain.
    /// `KeyStore::File` keeps it in the keys file beside the config instead,
    /// as plain text that every program of the user can read.
    pub fn key_store(mut self, store: KeyStore) -> Self {
        self.store = store;
        self
    }

    /// The name keys go under in the system keychain. Default: the app's
    /// identifier, so each app has its keys to itself.
    pub fn keychain_service(mut self, service: impl Into<String>) -> Self {
        self.service = Some(service.into());
        self
    }

    /// The plugin, to hand to `tauri::Builder::plugin`.
    pub fn build<R: Runtime>(self) -> TauriPlugin<R> {
        PluginBuilder::new("ai-sdk-catalog")
            .invoke_handler(tauri::generate_handler![
                commands::load,
                commands::save,
                commands::lookup,
                commands::set_key,
                commands::open_docs
            ])
            .setup(move |app, _api| {
                let app_dir = match self.app_dir {
                    Some(dir) => dir,
                    None => app.path().app_config_dir()?,
                };
                let service = match self.service {
                    Some(name) => name,
                    None => app.config().identifier.clone(),
                };
                app.manage(Arc::new(files::ConfigFile {
                    path: app_dir.join(files::CONFIG),
                }));
                app.manage(Arc::new(keys::Keys {
                    wanted: self.store,
                    service,
                    file: app_dir.join(files::KEYS),
                }));
                Ok(())
            })
            .build()
    }
}

/// The plugin at the usual places, with keys in the system keychain.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new().build()
}

/// Forgets every key the app keeps: each entry the system keychain holds under
/// the app's service name, and the keys file. The config file stays.
///
/// For an app's own "reset everything". It may wait for the user, whom a
/// keychain can ask a question, and on Windows it takes a tenth of a second at
/// the least, since each deletion is looked at again: not for the main thread.
pub fn forget_keys<R: Runtime>(app: &impl Manager<R>) -> Result<()> {
    app.state::<Arc<keys::Keys>>().forget_all()
}
