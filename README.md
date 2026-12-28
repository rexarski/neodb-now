# NeoDB Now

An [Obsidian](https://obsidian.md) plugin that shows what you are reading, watching, listening to and playing on [NeoDB](https://neodb.social), as a grid of covers inside a note.

## Usage

Add a `neodb` code block to any note:

````markdown
```neodb
user: your-neodb-username
shelf: progress
在读: book
在看: tv, movie
在听: music
在玩: game
```
````

| Line | Meaning |
|---|---|
| `user` | NeoDB username. Always set this: without it the block shows the author's shelves. |
| `shelf` | `wishlist`, `progress` (default), `complete` or `dropped`. |
| Any other `Heading: categories` | One group of covers. The heading is free text. |

Categories: `book`, `movie`, `tv`, `music`, `podcast`, `game`, `performance`. Separate several with commas.

- Clicking a cover opens the item on NeoDB. If a note in your vault has a `neodb_uuid` property that matches the item, the cover opens that note instead.
- Shelves are cached for 30 minutes. The refresh button under the grid fetches them again.
- If a refresh fails, the last good copy stays visible with the error next to it.

### Limits

- Only shelves that are visible without logging in can be shown.
- Only accounts on `neodb.social` are supported.
- At most 5 pages are read per category.

## Network use and privacy

The plugin requests public shelf pages from `https://neodb.social`, and cover images load from the addresses those pages give. It needs no account or token and sends nothing from your vault apart from the username in the code block. Shelf contents are cached in the plugin's `data.json`.

## Installation

The plugin is not in the Obsidian community plugin directory yet.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/rexarski/neodb-now/releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/neodb-now/`. Create the folder if needed. `.obsidian` is hidden: press `Cmd+Shift+.` in Finder to show it.
3. Restart Obsidian.
4. In **Settings → Community plugins**, turn on community plugins if they are off, then enable **NeoDB Now**.

### With BRAT

[BRAT](https://github.com/TfTHacker/obsidian42-brat) also keeps the plugin up to date.

1. Install and enable **BRAT** from the community plugins.
2. Run the command **BRAT: Add a beta plugin for testing** and enter `rexarski/neodb-now`.
3. Enable **NeoDB Now** in **Settings → Community plugins**.

## Development

Plain JavaScript with no dependencies and no build step.

```sh
git clone https://github.com/rexarski/neodb-now.git
cd neodb-now
./deploy.sh /path/to/vault
```

`deploy.sh` copies the three plugin files into the vault. Then run **Reload app without saving** from the Obsidian command palette.

The plugin reads NeoDB's HTML. If the page layout changes, `parseShelf()` in `main.js` is the place to fix.

### Releasing

1. Change `version` in `manifest.json`, and add the version with its minimum Obsidian version to `versions.json`.
2. Commit and push.
3. Create a release whose tag is exactly the version, with no `v` in front:

   ```sh
   gh release create 0.1.0 main.js manifest.json styles.css --title 0.1.0 --generate-notes
   ```

## Roadmap

Planned:

- [ ] A better way to share shelf contents than NeoDB's own. The settings tab has a placeholder for it.
- [ ] A setting for the default username, replacing the built-in one.
- [ ] Submit to the community plugin directory.

Ideas:

- [ ] Other NeoDB instances.
- [ ] Settings for cache time, cover size and items per group.
- [ ] Show ratings and comments.
- [ ] Create a note from a cover, with `neodb_uuid` filled in.
- [ ] Use the NeoDB API with a token, for private shelves and to stop depending on the page layout.

## License

[MIT](LICENSE)
