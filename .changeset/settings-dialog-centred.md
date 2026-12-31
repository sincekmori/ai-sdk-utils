---
"ai-sdk-catalog-settings": patch
---

The question before a provider is deleted stands in the middle of the window in every page.
In a page whose styles take the margin of every element away, as the preflight of Tailwind CSS does, it stood in the window's top left corner.
The dialog's style left its margin to the browser's own rule for a dialog, which such a page overrules; it now says `margin: auto` itself.
