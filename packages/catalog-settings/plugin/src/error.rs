use serde::{Serialize, ser::Serializer};

pub type Result<T> = std::result::Result<T, Error>;

/// What can go wrong. The screen gets each as its sentence.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error("the keys file is not valid JSON: {0}")]
    Json(#[from] serde_json::Error),
    #[error("the system keychain refused: {0}")]
    Keychain(keyring::Error),
    #[error(
        "the system keychain is locked, or it would not let this app in ({0}): unlock it and try again"
    )]
    Locked(String),
    #[error(
        "the system keychain still holds {0} of this app's keys after they were removed more than once: try again"
    )]
    Kept(usize),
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
