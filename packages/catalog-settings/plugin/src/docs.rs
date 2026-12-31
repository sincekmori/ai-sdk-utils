//! The pages the screen sends its user to: those of its own documentation,
//! shown in the system's browser.
//!
//! A webview opens no page outside the app by itself, so the screen's link is
//! followed here. Only the documentation is opened: a page that may call this
//! plugin cannot use it to send the user anywhere else.

use tauri::Url;

use crate::{Error, Result};

/// The documentation site of `ai-sdk-catalog`. The npm package's links lead
/// to pages of it: this is `site` in `src/docs.ts` there, and a test of the
/// package holds the two together.
const SITE: &str = "https://sincekmori.github.io/ai-sdk-utils/";

/// An address as the system is handed it, when it is a page of the
/// documentation. It is read first and written anew, and it is the address
/// written anew that has to begin with the site. So written, `..` has been
/// followed, a quotation mark or a space is its code, and another scheme,
/// host or port, or a name in front of the host, shows before the path does:
/// what the system gets is the address that was checked, and nothing a
/// browser would read another way.
pub fn page(address: &str) -> Result<Url> {
    Url::parse(address)
        .ok()
        .filter(|url| url.as_str().starts_with(SITE))
        .ok_or_else(|| Error::NotDocs(address.to_owned()))
}

/// Hands a page to the program the system opens a web address with, and does
/// not wait for that program to end.
pub fn show(page: &Url) -> Result<()> {
    open::that_detached(page.as_str()).map_err(|source| Error::Browser {
        url: page.to_string(),
        source,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The address the system would be handed, or nothing when it is refused.
    fn opened(address: &str) -> Option<String> {
        page(address).ok().map(String::from)
    }

    #[test]
    fn a_page_of_the_documentation_is_opened_in_each_of_its_languages() {
        for address in [
            "https://sincekmori.github.io/ai-sdk-utils/catalog/configuration/",
            "https://sincekmori.github.io/ai-sdk-utils/ja/catalog/configuration/",
            "https://sincekmori.github.io/ai-sdk-utils/catalog/configuration/#secrets",
        ] {
            assert_eq!(opened(address).as_deref(), Some(address));
        }
    }

    #[test]
    fn an_address_anywhere_else_is_refused() {
        for address in [
            // Another site, also one whose name only begins like the documentation's.
            "https://example.com/ai-sdk-utils/catalog/configuration/",
            "https://sincekmori.github.io.example.com/ai-sdk-utils/",
            "https://sincekmori.github.io@example.com/ai-sdk-utils/",
            // The documentation's host, outside the documentation.
            "https://sincekmori.github.io/",
            "https://sincekmori.github.io/ai-sdk-utils",
            "https://sincekmori.github.io/another/",
            "https://sincekmori.github.io/ai-sdk-utils/../another/",
            "https://sincekmori.github.io/ai-sdk-utils/%2e%2e/another/",
            // Not the web as the documentation is served.
            "http://sincekmori.github.io/ai-sdk-utils/",
            "https://sincekmori.github.io:8443/ai-sdk-utils/",
            "https://user:secret@sincekmori.github.io/ai-sdk-utils/",
            // Not a web address at all: a program or a file the system would open.
            "file:///ai-sdk-utils/",
            "/ai-sdk-utils/catalog/configuration/",
            "calc.exe",
            "",
        ] {
            assert_eq!(opened(address), None, "{address}");
        }
    }

    #[test]
    fn the_system_is_handed_the_address_that_was_checked() {
        // What a shell could read as its own is written as its code.
        assert_eq!(
            opened("https://sincekmori.github.io/ai-sdk-utils/a b\"c/").as_deref(),
            Some("https://sincekmori.github.io/ai-sdk-utils/a%20b%22c/")
        );
        // An address that leaves the documentation and comes back is the page it comes to.
        assert_eq!(
            opened("https://SINCEKMORI.github.io/another/../ai-sdk-utils/ja/").as_deref(),
            Some("https://sincekmori.github.io/ai-sdk-utils/ja/")
        );
    }

    #[test]
    fn a_refusal_names_the_address() {
        let said = page("https://example.com/").unwrap_err().to_string();
        assert!(said.contains("https://example.com/"), "{said}");
    }
}
