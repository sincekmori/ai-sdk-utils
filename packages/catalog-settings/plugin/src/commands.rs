//! What the settings screen can ask for. Each command is one line of the
//! `Host` interface on the TypeScript side (`tauriHost`).
//!
//! None of them runs on the main thread, where an app's windows live: a file
//! is read from a disk, a keychain may ask the user a question and wait for
//! the answer, and a browser takes its time to start. Each goes to the pool of
//! threads that may block.

use std::collections::HashMap;
use std::sync::Arc;

use serde::Serialize;
use tauri::{State, command};

use crate::Result;
use crate::docs;
use crate::files::{self, ConfigFile};
use crate::keys::Keys;

/// The app's config file as it is now.
#[derive(Serialize)]
pub struct Loaded {
    /// Where the file is, or where it will be made.
    path: String,
    /// The file's text. Empty when there is no file yet.
    text: String,
}

/// Runs work that may wait (for a disk, for the user) off the main thread
/// and off the async runtime's own threads.
async fn waiting<T: Send + 'static>(
    work: impl FnOnce() -> Result<T> + Send + 'static,
) -> Result<T> {
    tauri::async_runtime::spawn_blocking(work).await?
}

/// The config file as text. Parsing and checking it are the library's, on the
/// other side.
#[command]
pub(crate) async fn load(config: State<'_, Arc<ConfigFile>>) -> Result<Loaded> {
    let config = Arc::clone(&config);
    waiting(move || {
        Ok(Loaded {
            path: config.path.display().to_string(),
            text: files::read(&config.path)?,
        })
    })
    .await
}

/// Replaces the config file's whole text.
#[command]
pub(crate) async fn save(config: State<'_, Arc<ConfigFile>>, text: String) -> Result<()> {
    let config = Arc::clone(&config);
    waiting(move || files::save(&config.path, &text)).await
}

/// The values of the names a config uses as `{env:NAME}`. A name nothing holds
/// is left out.
#[command]
pub(crate) async fn lookup(
    keys: State<'_, Arc<Keys>>,
    names: Vec<String>,
) -> Result<HashMap<String, String>> {
    let keys = Arc::clone(&keys);
    waiting(move || keys.lookup(names)).await
}

/// Keeps a key under a name, or, with no value, forgets the name.
#[command]
pub(crate) async fn set_key(
    keys: State<'_, Arc<Keys>>,
    name: String,
    value: Option<String>,
) -> Result<()> {
    let keys = Arc::clone(&keys);
    waiting(move || keys.set(&name, value.as_deref())).await
}

/// Shows a page of the screen's documentation in the system's browser. An
/// address anywhere else is refused.
#[command]
pub(crate) async fn open_docs(url: String) -> Result<()> {
    let page = docs::page(&url)?;
    waiting(move || docs::show(&page)).await
}
