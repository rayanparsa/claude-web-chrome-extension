# Rast

A Chrome extension that makes claude.ai comfortable to read in Persian. "Rast" (راست) means both "right" and "correct".

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="store/preview/dark.png" />
  <img src="store/preview/light.png" alt="A Persian chat with Rast: the text, list and table read right to left, while the English quote and the code stay left to right" />
</picture>

<img src="store/settings-1280x800.png" alt="Rast settings: the Reading, Code and Instructions tabs" />

## Download

[**Download the latest build**](https://github.com/rayanparsa/claude-web-chrome-extension/releases/download/latest-main/rast-for-claude.zip), made automatically from `main`.

1. Unzip it into a folder you will keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select that folder. Do not drop the zip itself: Chrome would run a copy you cannot update.

To update, replace the folder's contents with a newer build and click the reload icon on the Rast card.

## Build it yourself

```sh
pnpm install
pnpm build
```

Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select the `.output/chrome-mv3` **folder**. Do not drop the zip there: Chrome would run a frozen copy that rebuilding cannot update. Reload any open claude.ai tab.

Shortcuts: `Alt+Shift+F` for focus mode, `Alt+Shift+R` to turn Rast on or off. Change them at `chrome://extensions/shortcuts`.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Development build with reload |
| `pnpm check` | Types, unit tests and browser tests (uses installed Chrome with a temporary profile) |
| `pnpm zip` | Package for the Chrome Web Store |
| `pnpm assets` | Render icons and store images again |

## How it works

- `src/dom.ts` holds every claude.ai selector. **If the site changes and something stops working, start here.**
- `src/direction.ts` compares Persian and English word counts for each block. A list or a table is judged as a whole, and the language of the message lowers the bar for short lines full of English terms.
- The popup is styled with Tailwind CSS v4 (`entrypoints/popup/style.css` holds the colors and shared parts).
- `src/css.ts` builds the claude.ai stylesheet from the settings. It is plain CSS on purpose: its values change at runtime and it targets markup that is not ours.
- `src/code-blocks.ts` colors code with the CSS Custom Highlight API, so the page's own nodes are not changed.
- `src/font-fetch.ts` downloads and caches fonts in the background worker, because the site's security policy blocks them in the page.
- `src/instructions.ts` is the default text for Claude, also in `docs/claude-instructions.md`.

The browser tests run against `tests/e2e/fixture.html`, a small copy of claude.ai's markup from December 2026, not the live site.
