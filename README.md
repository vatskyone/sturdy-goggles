# Talo — phone concept & 3D visualizer

A compact 6.1" value-flagship smartphone concept, and an interactive Three.js
visualizer of every hardware part. It opens on a product overview page with live
renders in each colour; *Explore in 3D* gives an exploded view, see-inside mode, X-ray, section cuts, a
searchable parts list with specs/suppliers/notes, a bill of materials, a
decision log and per-part review comments.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open the printed URL (default http://localhost:5173). `npm run build` produces a static
site in `dist/` that can be hosted anywhere (GitHub Pages, any file server).

`npm run check` validates the component database (unique ids, categories, every part has a 3D model).

## Using the viewer

| Action | How |
|---|---|
| Inspect a part | Click it in 3D or in the left list |
| Fly to a part | Double-click, or **F** / *Focus* (interior parts switch on X-ray automatically) |
| Explode | **E**, or the slider (Tight / Normal / Wide spread) |
| See inside | **N** / *Inside* — casings turn see-through, showing each part's internals (lens stacks, battery layers, speaker chambers…) |
| X-ray | **X** — everything except the selection becomes ghosted |
| Section cut | **S** — slice across (stack-up), lengthwise or through the thickness; drag the offset |
| Isolate | **I** / *Isolate* — show only the part (and what is mounted on it) |
| Views | **1–8** — front, back, left, right, top, bottom, iso, iso-back |
| Reset | **R** · **Esc** clears selection |

On the hosted claude.ai page, comments are **shared**: they live in the page's comment store, and
everyone who can open the page sees the same threads. A thread can pin to a part in 3D (in comment
mode, click the part), to a decision card, or to the whole project (see `src/ui/shared-comments.js`).
Run locally, comments are stored in your browser instead. Use **Export comments** to download them
as JSON (e.g. to commit under `docs/`) and **Import** to merge someone else's file.

## Project layout

```
src/data/phone.js      headline spec, categories, decision log
src/data/parts.js      component database (specs, suppliers, cost, mass, notes, explode offsets)
src/scene/models.js    procedural 3D geometry for each part (mm units, shared layout constants)
src/scene/viewer.js    Three.js scene: explode, picking, x-ray, section, labels, camera moves
src/ui/*               sidebar, inspector, spec/BOM/decision panels, comment store
docs/DESIGN.md         design rationale and engineering budget
```

To add a part: add an entry in `src/data/parts.js`, add a builder `B.<id>` in `src/scene/models.js`,
run `npm run check`.
