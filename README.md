# Stacksketch

Draw a tech stack diagram in the browser: drag service logos onto a canvas, connect them, and write
notes on why each part is there. There is no login and no server. Diagrams stay in your browser's
IndexedDB, so export a JSON file to back one up or move it to another computer.

## Run it

You need Node.js 22.12 or later.

```sh
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`. Any web server can host it, in any folder.

## Use it

- **Add a service:** drag it from the library, or select it with the keyboard and press Enter.
- **Connect:** hover a node, then drag from one of its dots to another node.
- **Write notes:** click a node. Double-click it to edit only the label.
- **Draw a box or add text:** pick a tool above the canvas, then drag or click. You can
  write in a new box at once. Later, double-click it or press Enter. The panel on the left sets colors, borders and text size.
- **Select several nodes:** Shift+drag a box, or Ctrl+click each node.

| Key | Action |
|---|---|
| `V`, `R`, `T` | Select, box, and text tool |
| `Enter` | Write in the selected box or text |
| `/` | Focus library search |
| `Ctrl+F` | Search the current diagram |
| `Ctrl+Z`, `Ctrl+Shift+Z` | Undo, redo |
| `Ctrl+C`, `Ctrl+V`, `Ctrl+D` | Copy, paste, duplicate |
| `Delete` or `Backspace` | Delete the selection |
| `Esc` | Stop writing or drawing, or clear the selection |
| Arrow keys | Move the focused, selected node |

Use Cmd instead of Ctrl on macOS. Below 1024 px of window width, diagrams are read-only.

## Add a service

You only edit data. No component changes.

1. Get the official logo as an SVG. Use the vendor's brand page or a maintained logo set. Do not
   draw, guess, or recolor one.
2. Save it as `public/logos/<id>.svg`.
3. Add an entry to `src/catalog/services.json`:

   ```json
   {
     "id": "duckdb",
     "name": "DuckDB",
     "category": "databases",
     "aliases": ["duck", "embedded olap"],
     "logo": { "light": "logos/duckdb.svg" },
     "website": "https://duckdb.org"
   }
   ```

   - `id` is lowercase with dashes. **Never rename or reuse an id**, because saved diagrams depend
     on it.
   - `category` is an id from `src/catalog/categories.json`. To add a category, add it there. The
     library shows categories in the order of that file.
   - `aliases` are other names that search should find.
   - `logo.dark` is optional. Without it, the logo stays on a light tile in the dark theme.
4. Record the source and usage terms in `LOGO_SOURCES.md`.
5. Run `npm run check:catalog`. It fails on a duplicate id, an unknown category, or a missing logo.
6. Update the count in `src/catalog/search.test.ts` and `tests/library.spec.ts`.

If you cannot find a logo, set `"logo"` to the path it should have, and list the service in
`MISSING_LOGOS.md`. The app shows a tile with initials until the file exists, and the check keeps
failing to remind you.

## Checks

```sh
npm run typecheck
npm test                 # unit tests
npm run check:catalog
npx playwright install chromium   # once
npm run test:e2e         # builds the app and tests it in a browser
```

## Code map

| Path | What it does |
|---|---|
| `src/model/types.ts` | The saved data model |
| `src/model/schema.ts` | Validates imported files and stored data |
| `src/model/flow.ts` | The only place that converts between the model and React Flow |
| `src/store/editor.ts` | The open diagram, editing, undo and redo |
| `src/store/session.ts` | Autosave, switching diagrams, and conflicts between tabs |
| `src/store/db.ts` | IndexedDB, through Dexie |
| `src/catalog/` | The service catalog and its search |
| `src/lib/exportImage.ts` | PNG and SVG export |
| `src/components/` | The interface |

- **Saving:** each stored diagram has a revision number. A tab can only save when it has seen the
  latest revision, so it never overwrites newer changes from another tab.
- **Untrusted input:** notes never render raw HTML or load remote images, links open only for
  `http`, `https` and `mailto`, and uploaded logos render through `<img>`. The built page also has a
  Content Security Policy (see `vite.config.ts`), so a new script or remote host needs a change there.
- **`html-to-image` stays at 1.11.11.** The React Flow docs say later versions export images
  wrongly. SVG exports contain HTML, so they work in browsers but not in every drawing program.

Logos are trademarks of their owners. See [LOGO_SOURCES.md](LOGO_SOURCES.md) before you publish
this app: the Azure icons in particular have restricted terms.
