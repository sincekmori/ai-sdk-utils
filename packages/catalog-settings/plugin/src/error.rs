use serde::{Serialize, ser::Serializer};

/// What a call into the plugin gives back.
pub type Result<T> = std::result::Result<T, Error>;

/// What can go wrong. The screen gets each as its sentence.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// A file could not be read or written.
    #[error(transparent)]
    Io(#[from] std::io::Error),
    /// The keys file is not JSON that gives each name its value.
    #[error("the keys file is not valid JSON: {0}")]
    Json(#[from] serde_json::Error),
    /// The system keychain answered with an error.
    #[error("the system keychain refused: {0}")]
    Keychain(keyring::Error),
    /// The system keychain is there and stays shut: the user's to open.
    #[error(
        "the system keychain is locked, or it would not let this app in ({0}): unlock it and try again"
    )]
    Locked(String),
    /// Keys were removed and the system keychain still holds this many of
    /// them. Seen on Windows, where a deletion can be undone.
    #[error(
        "the system keychain still holds {0} of this app's keys after they were removed more than once: try again"
    )]
    Kept(usize),
    /// Tauri could not run a command's work to its end.
    #[error(transparent)]
    Tauri(#[from] tauri::Error),
}

/// A keychain that is there but stays shut is the user's to open, so it gets
/// a sentence that says so.
impl From<keyring::Error> for Error {
    fn from(error: keyring::Error) -> Self {
        match error {
            keyring::Error::NoStorageAccess(reason) => Self::Locked(reason.to_string()),
            other => Self::Keychain(other),
        }
    }
}

impl Serialize for Error {
    fn serialize<S: Serializer>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}
