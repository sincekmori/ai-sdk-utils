# ai-sdk-catalog-settings

## 0.2.2

### Patch Changes

- 7c735ce: A filled button ("Save", and "Delete" in the question before a provider is deleted) no longer looks a pixel larger on every side than the button beside it: the line around it has the colour of `--acs-field`, as every other button's has, and no longer that of its fill.
  A see-through line, as in the dark theme of shadcn/ui, now shows what is behind the button or the field, and no longer its fill.

## 0.2.1

### Patch Changes

- 0d8ec5e: The link to the documentation ("Examples") leads to the page in the screen's own language in all 19 languages, now that the documentation is written in each of them: until now Japanese alone had a page of its own.
  A `Labels` object without `configGuideUrl` leads to the page in the language the user's browser asks for.

## 0.2.0

### Minor Changes

- 2c82e7b: The screen's last row has a link to the page of the documentation that explains the config file, beside the "Edit as JSON" switch, with the form and with the JSON: "Examples", in all 19 languages, followed by the mark of a link that opens outside the app.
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

### Patch Changes

- 2c82e7b: The question before a provider is deleted stands in the middle of the window in every page.
  In a page whose styles take the margin of every element away, as the preflight of Tailwind CSS does, it stood in the window's top left corner.
  The dialog's style left its margin to the browser's own rule for a dialog, which such a page overrules; it now says `margin: auto` itself.
- 2c82e7b: The screen's marks follow the page's root font size, as its words, fields and spacing already did: the arrow of a row, the plus, the cross that removes a header and the ring that turns were a fixed number of pixels, and are now sized in `rem`.
  With the usual 16px they look as they did.

## 0.1.5

### Patch Changes

- c815c35: The README's example of calling a model compiles in strict TypeScript.
  The README also corrects which models are on offer for a provider at another address than its vendor's, and says to call `forget_keys` off the main thread.
- Updated dependencies [c815c35]
- Updated dependencies [c815c35]
  - ai-sdk-catalog@0.15.1
  - ai-sdk-ping@0.4.1

## 0.1.4

### Patch Changes

- cf61a15: The README names the Tauri plugin by its version on crates.io: `tauri-plugin-ai-sdk-catalog = "0.1"` in place of the git repository.

## 0.1.3

### Patch Changes

- 0bd9106: The form that adds the first provider now has a Cancel button, which goes back to the choice of a vendor with nothing kept. The button was there only when another provider was already set up, so a vendor chosen by mistake could not be taken back.
- 0bd9106: The red star of a required field stays beside the field's name.
  In Spanish and Russian it fell alone to the next line, since the default role's name just filled its column, which is now a little wider.
- 0bd9106: In a right-to-left page, what is code is now read left to right: the config as JSON, a key, an address, a header.
  The JSON stood with its brackets turned around, and an address that ends in a slash showed the slash in front.
  What a provider says is wrong is shown in the direction of its own language.
- 0bd9106: The screen's words are clearer, in all 19 languages.
  The question before a provider is deleted says that it is a provider, sets its name in quotation marks, and says that the deletion cannot be undone.
  The heading over the roles says that models are assigned there: "Model assignments" in English, where it was "Roles".
  In Japanese, the default role is 「既定」.

## 0.1.2

### Patch Changes

- af3f974: In a right-to-left page, the arrow of a closed provider row now points to the row's end, as it does left to right. It pointed back into the row.

## 0.1.1

### Patch Changes

- 3468e17: No change to the code: this is the first release published from CI, so it is the first with a provenance record, which 0.1.0, published by hand, does not have.

## 0.1.0

### Minor Changes

- cad6c3c: First release: the settings screen for an app that uses `ai-sdk-catalog`, as a React component, with the store behind it for a window that has no screen, a host for Tauri (with its plugin, `tauri-plugin-ai-sdk-catalog`, which keeps the config file and the keys), and the screen's words in 19 languages.

### Patch Changes

- Updated dependencies [cad6c3c]
- Updated dependencies [cad6c3c]
  - ai-sdk-ping@0.4.0
  - ai-sdk-catalog@0.15.0
