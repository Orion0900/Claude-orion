# Browser checks

A script that drives the built app in headless Chromium on an iPad-sized,
touch-enabled screen, then a desktop and an iPhone. It serves `dist/` itself.

```bash
npm run build
node tests/smoke.mjs
```

It opens an empty book with the Add to Home Screen hint, pastes a whole
message into a new recipe's link and keeps just the TikTok link, asks for a
name, adds a photo (shrunk to a 1200 × 900 JPEG), a preset tag and one of its
own, servings, time, ingredients with a group, numbered steps and notes, and
checks the recipe page: the facts, the tags, Watch on TikTok, the group, the
steps renumbered and the notes. It keeps the screen on and lets it go again,
ticks an ingredient and a step and finds them still ticked after a reload,
adds a recipe from Grandma's recipe box and one that's only a Pinterest link
typed without https://, and warns about a TikTok link already in the book.
Then it searches, filters by tag and by favorites, sorts A to Z, reloads,
edits (cancelling once), shares the recipe as text, backs up, renames the
book, deletes with Undo, restores the backup, refuses a file that isn't one,
and opens a recipe that isn't there. In landscape the ingredients and steps
sit side by side.

On a desktop, a fresh book restored from a six-recipe backup asks for a
backup; Not now hides it until the next open, and backing up clears it. On
an iPhone nothing is wider than the screen. It fails on any page or console
error. Set `SHOTS=<dir>` to save screenshots along the way.

`node tests/look.mjs <dir>` saves screenshots of a filled-in book as the
installed app: the book and a recipe on an iPad in both themes and both
orientations, the form, and the book and a recipe on an iPhone.
