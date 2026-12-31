# ai-sdk-catalog-settings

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
