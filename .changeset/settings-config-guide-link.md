---
"ai-sdk-catalog-settings": minor
---

The screen's last row has a link to the page of the documentation that explains the config file, beside the "Edit as JSON" switch, with the form and with the JSON: "Examples", in all 19 languages, followed by the mark of a link that opens outside the app.
Japanese leads to the Japanese page and every other language to the English one.

In a Tauri app the page opens in the system's browser.
A Tauri window opens no new window for a link by itself, so the plugin follows it with a new command, `open_docs`, which `ai-sdk-catalog:default` allows.
The command opens the pages of this repository's documentation and refuses every other address.
The npm package and the crate have to be updated together: `tauriHost()` of this version calls a command that the crate has from this version on.

`Host` has a new optional function, `open(url)`, which shows a page in the user's browser.
`tauriHost()` brings it, and a host without it leaves the link an ordinary one, which a browser opens in a new tab.
When a host cannot open the page, what it says is shown under the link.

`Labels` has two new members.
`configGuide` is the link's words, which an app that passes a `Labels` object of its own has to add.
`configGuideUrl` is where the link leads, for a language the documentation is written in: left out, the link leads to the English page.
The crate's `Error` has two new variants, `NotDocs` and `Browser`.

The last row keeps its words whole where it is too narrow: it breaks between the switch, the link and the "Save" button, which stays at the end of its line, in a right-to-left page too.
