# Programmable Software Systems Lab website

A static site. Content lives in `data/` so you usually edit these files (unless you are trying to change the layout or something structural!)

| File | What it controls |
| --- | --- |
| `data/people.json` | People and alumni |
| `data/news.json` | News on the home page |
| `data/site.json` | Lab name, intro paragraph, footer links |
| `images/people/` | Headshots |

**Preview locally:** run `npx serve .`

## Add or update a person

Copy an existing entry in `data/people.json` into the section:

```json
{
  "name": "Your Name",
  "role": "PhD Student",
  "photo": "images/people/your-name.webp",
  "link_label": "website",
  "link_url": "https://you.github.io"
}
```

- `link_label` is the word shown under your name (`website`, `linkedin`, `github`, ...).
- `role` isn't shown on your card, but it appears in the alumni list later.
- **Graduating:** move your entry to "Alumni and Past Advisees" and add `"then": "Where you went"`.

## Change a photo

Add a square 400×400 **WebP** to `images/people/` (convert at https://squoosh.app) and point `photo` at it. A GitHub avatar URL like `https://github.com/USERNAME.png` also works.

When replacing a photo, use a new file name (e.g. `your-name-2.webp`) as otherwise browsers will cache the old file.

## Add news

Add an entry to `data/news.json`. The order is sorted by date, regardless of position in the file.

```json
{ "date": "2026-09", "text": "Welcome to **Jane Doe**, who joins as a PhD student!" }
```

`text` supports `**bold**` and `[links](https://...)`. Items mentioning an "award" get a 🏆 automatically.

## Add a paper

Papers come from Konstantinos's bib file (https://angelhof.github.io/files/papers.bib). Add the paper there and it appears here automatically. Each entry needs `title` and `year`. Optional fields: `url`, `file` (pdf), `github` (`owner/repo`), `award`, and `note = {cv-only}` to hide an entry.
