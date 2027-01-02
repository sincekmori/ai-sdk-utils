---
"ai-sdk-catalog-settings": patch
---

A filled button ("Save", and "Delete" in the question before a provider is deleted) looks as tall as the button beside it.
Both were 2rem tall, but the line around a filled button had the colour of its fill, so it looked a pixel larger on every side than "Cancel" or "Delete" beside it, whose pale line is hard to tell from what is behind it.
Every button now has the same line around it, in the colour of `--acs-field`, and is filled inside that line.
A theme whose line is see-through, as the dark one of shadcn/ui is, shows that line over what is behind the button or the field, and no longer over its fill.
