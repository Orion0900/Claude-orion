# Recipe Book

Our recipe book as an app for the iPad: every recipe we love in one place,
with the TikTok or Pinterest link it came from, a photo, the ingredients, the
steps and our own notes. A kitchen journal, kept on the iPad instead of paper.

## Installing it on an iPad

It's a web app that installs like a native one:

1. Open **https://orion0900.github.io/Claude-orion/recipe-book/** in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.

It gets its own icon, opens full screen and works with no signal. Install it
before adding recipes: the Home Screen app keeps its own book, separate from
the Safari tab. The same steps put it on an iPhone. An installed app picks up
new versions by itself the next time it opens with a connection, keeping the
book.

### Deploying it

Every push to `main` runs
[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml), which builds
this app into `/recipe-book/` on the GitHub Pages site next to the others.
Merging is the only step.

## What it does

**The book.** Every recipe as a card: its photo, or its first letter on a
colored card, with where it came from (TikTok, Pinterest, Instagram, YouTube
or the website's name). Search finds a recipe by its name, an ingredient, a
tag or a note ("feta", "chicken", even "tiktok"), with or without accents.
Tags narrow the book to Dinner, Dessert or any tag of your own, and the heart
keeps favorites a tap away. Newest first, or A to Z. The book's name is yours
to change under **⋯**.

**Adding a recipe.** The link comes first: copy it from TikTok's or
Pinterest's Share button and paste it, or paste a whole text message and only
the link is kept. A link already in the book gets a heads-up. Then the name, a
photo (the dish, or a screenshot from the video), tags, how many it serves,
how long it takes, and the ingredients, steps and notes, one per line. Bullets
and numbers pasted in with a list are tidied away, and a line ending in a
colon ("For the sauce:") starts a group. Only the name is required, so a
recipe can start as just a link. For one that isn't online, write where it's
from instead: "Grandma's recipe box".

**Cooking from it.** A recipe reads like a page of the journal: the photo
taped in, **Watch on TikTok** to open the video, ingredients to tick off as
they go in, numbered steps to tap as they're done, and our notes on a sticky
note. On an iPad the ingredients and steps sit side by side. **Keep screen
on** stops the iPad locking mid-recipe. Ticks survive popping over to TikTok
and back, and clear when the recipe is edited.

**Sharing.** The share button sends a recipe as text (the link, ingredients,
steps and notes) to Messages or anywhere else.

**Backups.** Recipes live on the device. **Back up recipes** (under **⋯**)
makes one file with every recipe and photo, to save in Files or iCloud Drive;
once the book has five recipes it reminds you if a month goes by without one.
**Restore a backup** adds the recipes from a file and never deletes any, which
also makes it how the book moves to another iPad or iPhone: AirDrop the file
over and restore it there.

Deleting a recipe (from its Edit page) asks first and offers **Undo**.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production bundle into dist/
npm test         # unit tests
npm run icons    # redraw the Home Screen icons
```

Browser checks are in [`tests/`](tests/README.md). No API keys, no account,
no server.

## How it keeps recipes

In IndexedDB, one record per recipe with its photo, since localStorage has no
room for photos. A photo is shrunk to 1200 pixels on its long side and kept as
a JPEG of a few hundred kilobytes, so it travels with the recipe into a
backup. iOS can drop the database connection while an app sits in the
background, so a read or write that fails is tried once more on a fresh
connection. The first save asks the browser to keep the app's storage. Where
there's no IndexedDB at all (some private windows) the book works from memory
and says so.

Ingredients and steps are kept exactly as typed, one per line, and split into
lines only to show them, so editing is plain text and nothing pasted in is
lost.
