---
name: VisionExtract AI
description: A light box with masking shutters — the document page is the only lit object on a graphite bench of reading instruments.
colors:
  stage: "#0e1012"
  stage-sunk: "#08090b"
  chassis: "#15181b"
  chassis-2: "#1c2024"
  chassis-3: "#23282d"
  line: "#282d32"
  line-strong: "#3a4147"
  line-faint: "#1d2226"
  ink: "#e9ebed"
  ink-2: "#aab2b9"
  ink-3: "#929ba2"
  ink-4: "#818a92"
  lamp: "#e8a33d"
  lamp-hot: "#f6b757"
  lamp-deep: "#b87b22"
  lamp-wash: "rgb(232 163 61 / 0.14)"
  lamp-edge: "rgb(232 163 61 / 0.55)"
  on-lamp: "#1a1204"
  mark-table: "#6fb894"
  mark-chart: "#6c9fd4"
  mark-figure: "#a98ecb"
  ok: "#6fb894"
  warn: "#d8a03a"
  bad: "#d98177"
  sheet: "#ffffff"
  sheet-edge: "rgb(255 255 255 / 0.14)"
  stage-veil: "rgb(8 9 11 / 0.66)"
  ring: "rgb(232 163 61 / 0.85)"
  sheet-ink: "#3b4147"
typography:
  page-title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  section:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  subhead:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  prose:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "normal"
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
    fontFeature: "tabular-nums"
  control:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  meta:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Cascadia Mono, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.01em"
    fontFeature: "tabular-nums"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Cascadia Mono, monospace"
    fontSize: "0.625rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.14em"
  figure:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Cascadia Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontFeature: "tabular-nums"
rounded:
  square: "0"
  hair: "1px"
  xs: "3px"
  sm: "4px"
  md: "5px"
  lg: "6px"
  pill: "99px"
spacing:
  hair: "2px"
  xs: "0.25rem"
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.625rem"
  xl: "0.75rem"
  2xl: "1rem"
  3xl: "1.25rem"
  4xl: "1.5rem"
components:
  button:
    backgroundColor: "{colors.chassis-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 0.625rem"
    height: "1.875rem"
  button-hover:
    backgroundColor: "{colors.chassis-3}"
    textColor: "{colors.ink}"
  button-active:
    backgroundColor: "{colors.chassis}"
  button-lamp:
    backgroundColor: "{colors.lamp}"
    textColor: "{colors.on-lamp}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 0.625rem"
    height: "1.875rem"
  button-lamp-hover:
    backgroundColor: "{colors.lamp-hot}"
    textColor: "{colors.on-lamp}"
  button-lamp-active:
    backgroundColor: "{colors.lamp-deep}"
    textColor: "{colors.on-lamp}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    height: "1.875rem"
  button-ghost-hover:
    backgroundColor: "{colors.chassis-2}"
    textColor: "{colors.ink}"
  button-lg:
    typography: "{typography.figure}"
    padding: "0 0.875rem"
    height: "2.25rem"
  button-square:
    padding: "0"
    width: "1.875rem"
    height: "1.875rem"
  field:
    backgroundColor: "{colors.stage}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "0 0.5rem"
    height: "1.75rem"
    width: "100%"
  segment:
    backgroundColor: "{colors.stage-sunk}"
    rounded: "{rounded.lg}"
    padding: "2px"
  segment-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "0 0.625rem"
    height: "1.625rem"
  segment-item-selected:
    backgroundColor: "{colors.chassis-3}"
    textColor: "{colors.ink}"
  segment-sm-item:
    typography: "{typography.meta}"
    rounded: "{rounded.xs}"
    padding: "0 0.4375rem"
    height: "1.25rem"
  rail:
    backgroundColor: "{colors.chassis}"
    textColor: "{colors.ink}"
    height: "3.5rem"
    padding: "0 0.75rem"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.sheet-ink}"
    rounded: "{rounded.square}"
  register-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    padding: "0 0.75rem"
    height: "2.375rem"
  register-row-lit:
    backgroundColor: "{colors.lamp-wash}"
    textColor: "{colors.lamp}"
  register-row-compact:
    height: "1.75rem"
  crop-chip:
    backgroundColor: "{colors.sheet-ink}"
    textColor: "{colors.sheet}"
    typography: "{typography.meta}"
    rounded: "{rounded.square}"
    padding: "1px 5px"
  crop-chip-lit:
    backgroundColor: "{colors.lamp}"
    textColor: "{colors.on-lamp}"
  handle:
    backgroundColor: "{colors.lamp}"
    rounded: "{rounded.hair}"
    size: "8px"
  doc-panel:
    backgroundColor: "{colors.chassis-2}"
    textColor: "{colors.ink}"
    typography: "{typography.prose}"
    rounded: "{rounded.lg}"
    padding: "1.75rem 1.25rem"
  toast:
    backgroundColor: "{colors.chassis-3}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    padding: "0.625rem 0.75rem"
    width: "24rem"
---

# Design System: VisionExtract AI

## Overview

**Creative North Star: "The Light Box with Masking Shutters"**

VisionExtract AI is a viewing bench, not a dashboard. The document page lies on a stage under a lamp; every other thing on screen is a machined instrument arranged around it. The chassis emits no light of its own. Luminance is the hierarchy and it is not negotiable: the page sheet is the brightest surface in the room, and nothing in the chassis is permitted to compete with it. The regions an operator cuts out of a page are shutters closed over that lit object — when one opens, the rest of the page falls into shadow and only that region stays under the lamp.

The room is graphite and never reaches pure black. Hairlines are one declared width. One accent exists — a viewing-lamp amber — and it is spent on exactly two things per surface: the edge of the open shutter and the single primary action. Everything else is neutral ink at four weights on chassis at three steps. One typeface at two weights carries the interface; a tabular monospace appears only where measurement is the content — filenames, coordinates, page counts, percentages, character counts. Region kinds are told apart by the shape of their corner notation first and by hue only as a second confirmation, so the system survives being read in monochrome.

Light mode inverts the room without inverting the logic: a daylight bench, the page still on white, the chassis in warm paper gray, the same lamp pushed to a darker amber so it still reads as the one lit thing against a bright ground. The operator runs this loop dozens of times per document, so the world is tuned for the tenth pass: declared density steps rather than accidental reflow, keyboard operation on the page, and no state that has to be decoded.

**Key Characteristics:**
- Luminance, not color, carries the hierarchy: the white sheet outranks the graphite chassis by an order of magnitude.
- One accent (`lamp`) with two permitted jobs; never a decoration, never on a resting state.
- One hairline width (1px) and three hairline strengths; chassis separation is drawn, not shadowed.
- One face at two weights (400/600), plus tabular monospace reserved for measurement.
- Region kinds read as corner marks first, hue second.
- Square corners on anything registered to the page; 3–6px radii on instrument chrome.
- Both themes ship as one logic; dark is the default and the theme resolves before first paint.

## Colors

A graphite room, a white page, and a single viewing lamp. The palette is almost entirely neutral by design; every chromatic token has a job that is not decoration.

The frontmatter carries the **dark** values, which are the default. Each token is redeclared under `:root[data-theme="light"]`; both renditions are listed below because a token is only fully specified when both grounds are known.

| Token | Dark | Light | Where it lands |
|---|---|---|---|
| `stage` | `#0e1012` | `#dedad3` | The bench surface the page rests on; also the ground inside `.field` and code blocks. |
| `stage-sunk` | `#08090b` | `#cfcac2` | The falloff at the edges of the stage gradient; the well inside a segmented switch. |
| `chassis` | `#15181b` | `#f2efea` | Instrument panels: the rail, the crop register, the page ribbon, the document ledger. |
| `chassis-2` | `#1c2024` | `#fbf9f6` | Raised chrome: button faces, the read pane's paper, diagram figures. |
| `chassis-3` | `#23282d` | `#ffffff` | The topmost step: button hover, the selected segment, the toast. |
| `line` | `#282d32` | `#cec8bf` | The declared hairline. Every panel edge, every divider, every control border at rest. |
| `line-strong` | `#3a4147` | `#a9a196` | Emphasis hairline: field borders, registration corners at rest, scrollbar thumbs, page-thumb rings. |
| `line-faint` | `#1d2226` | `#ded9d1` | Within-panel dividers where a full hairline would over-segment (register rows, table rows). |
| `ink` | `#e9ebed` | `#17191c` | Primary text and the value under the operator's attention. |
| `ink-2` | `#aab2b9` | `#3b4248` | Secondary prose, control labels at rest, de-emphasized body copy. |
| `ink-3` | `#929ba2` | `#4a5158` | Metadata, micro-labels, icon strokes in the product mark. |
| `ink-4` | `#818a92` | `#565d64` | The quietest legible step: placeholders, counts, list markers, separators. |
| `lamp` | `#e8a33d` | `#8a5408` | The one accent. Open-shutter edge and notation, the single primary action, caret, selection, links, focus ring. |
| `lamp-hot` | `#f6b757` | `#6d4206` | Primary-action hover. Dark brightens toward the filament; light deepens toward the ink. |
| `lamp-deep` | `#b87b22` | `#b3730f` | Primary-action active/pressed. |
| `lamp-wash` | `rgb(232 163 61 / 0.14)` | `rgb(138 84 8 / 0.13)` | The fill inside an open shutter, the lit register row, the drop-target ground. |
| `lamp-edge` | `rgb(232 163 61 / 0.55)` | `rgb(138 84 8 / 0.62)` | The 1px outline of an open shutter over the sheet — softer than `lamp` so it does not cut the page. |
| `on-lamp` | `#1a1204` | `#fffaf2` | Text and glyphs sitting on a lamp fill. |
| `mark-table` | `#6fb894` | `#276b4b` | Confirmation hue for table regions, in registers and the ledger only. |
| `mark-chart` | `#6c9fd4` | `#2c5f95` | Confirmation hue for chart regions. |
| `mark-figure` | `#a98ecb` | `#6a4b96` | Confirmation hue for figure regions. |
| `ok` | `#6fb894` | `#276b4b` | Extraction succeeded: page-extracted dot, copy confirmation, success toast rule. |
| `warn` | `#d8a03a` | `#7a5907` | A result exists but is degraded — an unrenderable diagram falling back to source. |
| `bad` | `#d98177` | `#a5392c` | Failure text, error toast rule, delete-on-hover. |
| `sheet` | `#ffffff` | `#ffffff` | The page. Identical in both themes — the subject does not change when the room does. |
| `sheet-edge` | `rgb(255 255 255 / 0.14)` | `rgb(26 29 32 / 0.16)` | The 1px ring that seats the sheet on the stage. |
| `stage-veil` | `rgb(8 9 11 / 0.66)` | `rgb(222 218 211 / 0.7)` | The masking veil drawn over everything outside an open shutter. |
| `ring` | `rgb(232 163 61 / 0.85)` | `rgb(138 84 8 / 0.95)` | The focus outline. |
| `sheet-ink` | `#3b4147` | `#3b4147` | Not a theme token. Fixed ink for anything drawn *on* the white sheet. |

### Named Rules

**The One Lamp Rule.** Amber is spent on exactly two things per surface: the edge of the open shutter and the single primary action. It never borders an idle control, never tints an icon at rest, never marks a disabled state, and never appears twice as a fill in the same viewport. Audit test: count the amber fills on screen — more than one and the surface has lost its hierarchy.

**The Never-Black Rule.** The dark room bottoms out at `stage-sunk` and climbs in five declared steps; pure black is not a ground anywhere. In the daylight room the raised chassis reaches `#ffffff`, which the sheet shares — there the sheet is told apart by its seating ring and its lift, not by its value.

**The Hue Stays Off the Sheet Rule.** Nothing chromatic is drawn on the page except the lamp itself. Region notation over the sheet draws in `sheet-ink` at rest and in `lamp` when lit; the kind hues (`mark-table`, `mark-chart`, `mark-figure`) appear only away from the page — in the crop register, the inspection view and the ledger.

**The Fixed Ink Rule.** The sheet is white in both themes, so anything overlaid on it uses fixed values (`sheet-ink`, `#ffffff`) rather than theme tokens. A themed ink on the page would invert into illegibility in one of the two rooms.

## Typography

**Body Font:** Archivo (with `ui-sans-serif`, `system-ui`, `-apple-system`, "Segoe UI", sans-serif)
**Label/Mono Font:** JetBrains Mono (with `ui-monospace`, "SF Mono", "Cascadia Mono", monospace)

Both load from Google Fonts at weights 400 and 600 only. There is no display face: the largest type in the product is a 1.5rem document heading, because nothing in an instrument should shout.

**Character:** Archivo is a grotesque with tight, even color and no personality to spare — it disappears into the chassis and lets the page be the interesting object. JetBrains Mono appears only where a value must be compared against another value; its tabular figures mean a page counter, a percentage or a character count never jitters as it changes. `font-variant-numeric: tabular-nums` is set on `body`, so figures lock across the whole interface, not only in monospace.

### Hierarchy

- **Page title** (600, 1.5rem, 1.25, -0.015em): the top heading inside extracted Markdown. Carries a `line` rule under it.
- **Section** (600, 1.1875rem, 1.25, -0.015em): second-level headings in extracted Markdown.
- **Subhead** (600, 1rem, 1.25, -0.015em, `ink-2`): third-level headings; a step quieter in color, not only in size.
- **Prose** (400, 0.9375rem, 1.65): extracted document body. Paragraphs and list items are capped at 72ch; explanatory copy elsewhere is capped at 60ch.
- **Body** (400, 0.875rem, 1.5): the interface default set on `body`. Interstitial copy that sits between body and prose uses 0.8125rem.
- **Control** (400, 0.75rem): button and segment labels. The large button step rises to 0.8125rem.
- **Meta** (mono, 400, 0.6875rem, 1.2, +0.01em): the `.t-meta` instrument. Filenames, counts, coordinates, percentages, engine strings. Goes to 600 when its row is lit.
- **Label** (mono, 400, 0.625rem, 1.2, +0.14em, uppercase, `ink-3`): the `.t-label` instrument. Panel titles and field captions — "Pliego", "Registro de recortes", "Página ocluida". Never a sentence.
- **Figure** (mono, tabular, -0.01em): the `.t-figure` instrument for transport readouts, rendered at 0.8125rem with the current page at 600 `ink` and the total at 400 `ink-3`.

### Named Rules

**The Mono Earns It Rule.** JetBrains Mono is permitted on filenames, coordinates, dimensions, page numbers, counts, percentages, model identifiers and the uppercase micro-label. It is never used for prose, button labels, headings or any sentence the operator reads rather than compares.

**The Two Weights Rule.** 400 and 600 are the only weights loaded, in either face. Emphasis that cannot be carried at 600 is carried by color step or by the lamp — never by a weight the product does not ship, and never by italics outside extracted document content.

**The Zero-Padded Count Rule.** Page numbers and crop counts are zero-padded to two digits (`03 / 12`, `01_recorte.png`). Column width stays constant as the document advances, so the eye never re-finds the number.

## Layout

The application is a full-height column that never scrolls as a whole: a fixed rail across the top, then a working region that owns its own overflow. Nothing outside the working region moves.

**The rail** is 3.5rem tall (also declared as `--rail-h`), `chassis` on a `line` bottom edge, in three zones: identity left, page transport absolutely centered, bench actions right. It carries the only shadow in the chassis, a `lift-1`, so it reads as overhanging the stage.

**The bench** (editing) is a row at `md` and above: page ribbon at the left edge (5.75rem wide, one thumbnail per page, vertical scroll), the stage filling the remainder, and the crop register pinned below the stage at `max-height: 36vh` (42vh below `md`). Below `md` the whole thing stacks: the ribbon becomes a horizontal scrolling strip across the top, and the page transport leaves the rail to float over the stage as a bordered capsule at `top: 0.5rem`.

**The stage** centers the sheet at the largest size that fits, measured with a `ResizeObserver` against its own padding, then scaled by a zoom step (0.5×–4×, 0.2 increments, reset to fit). Its padding is deliberately asymmetric — `1.25rem` sides, `4rem` top, `9rem` bottom on narrow screens; `3rem` sides, `2.5rem` top, `6rem` bottom from `md` — because the floating instruments and the primary action occupy the bottom band and must never overlap the page.

**The document surface** (reading) is the same row: ribbon, then a tab bar on `chassis`, then a scrolling pane on `stage`, then a one-line ledger on `chassis` at the bottom. The read pane centers a `52rem` panel; the inspection view widens to `68rem` and splits into two columns at `lg`.

**Rhythm.** Spacing steps come from a 0.25rem base. The reused set is 2px (segment inset), 0.25, 0.375, 0.5, 0.625, 0.75, 1, 1.25 and 1.5rem. Chassis gutters are `0.75rem`, stepping to `1rem` at `md`. Reading panes use `1rem/1.5rem` stepping to `2rem/2.25rem` at `md`.

**Breakpoints** are Tailwind's defaults and each one is given a single job:

| Step | Width | What changes |
|---|---|---|
| `sm` | 640px | Text labels appear beside button icons; the rail reveals the document identity line. |
| `md` | 768px | The layout hinge: column becomes row, the ribbon rotates to the left edge, the transport moves into the rail, gutters step up. |
| `lg` | 1024px | Batch extraction appears in the rail; the register's hint line appears; the inspection view splits into two columns. |
| `xl` | 1280px | The register reveals each region's measured dimensions. |

### Named Rules

**The md Hinge Rule.** One breakpoint carries the structural change. Below 768px the bench stacks and the transport floats over the stage; at 768px and above the bench is a row and the transport lives in the rail. No other breakpoint moves a region — `sm`, `lg` and `xl` only reveal or hide detail.

**The Declared Density Rule.** Density is chosen, not reflowed. The crop register offers a named step (Normal / Compacta) that drops in a stated order: row height 2.375rem → 1.75rem, notation glyph 15px → 12px, and the editable label column disappears while the filename, kind switch and retire control stay. The control only appears when there are more than two rows to compress.

**The Nothing-Overlaps-the-Page Rule.** Floating instruments over the stage are paid for in stage padding, not in overlap. Any new floating control must extend the padding band it lands in.

## Elevation & Depth

The chassis is flat. Separation between panels is drawn with a 1px hairline in `line` — never with a shadow, never with a tonal jump alone. Depth exists for exactly one reason: to say that something sits above the plane of the bench. That is why the vocabulary is small and its users are countable.

The stage adds the only atmospheric device in the system: a radial falloff, `radial-gradient(120% 90% at 50% 40%, chassis 0%, stage 55%, stage-sunk 100%)`, which puts a soft pool of light under the sheet and lets the room darken toward the corners. It is a ground, not a surface — no content sits in its gradient.

### Shadow Vocabulary

- **lift-1** (`0 1px 2px rgb(0 0 0 / 0.5)` dark · `0 1px 2px rgb(56 48 36 / 0.1)` light): a seam. Used on the rail, where it overhangs the stage, and on the selected segment in a switch.
- **lift-2** (`0 6px 16px -6px rgb(0 0 0 / 0.65)` dark · `0 6px 16px -6px rgb(56 48 36 / 0.22)` light): a transient object. Used only on the status toast.
- **lift-3** (`0 18px 44px -18px rgb(0 0 0 / 0.8)` dark · `0 18px 44px -18px rgb(56 48 36 / 0.32)` light): the page. Used only on `.sheet`, always paired with the `0 0 0 1px sheet-edge` ring in the same `box-shadow` declaration.
- **lamp-lift** (`0 4px 14px -4px rgb(232 163 61 / 0.34)` dark · `0 4px 14px -4px rgb(138 84 8 / 0.28)` light): the lamp's own warmth under the primary action. It is removed when that action is disabled.

### Named Rules

**The Five Lifted Things Rule.** Shadows appear on the sheet, the rail, the selected segment, the toast, and the primary action — and nowhere else. Every other surface in the product is separated by a hairline. A sixth shadow user is a design error until this list is amended.

**The One Edge Rule.** A surface declares its edge once: either a `border` hairline or a ring carried inside `box-shadow`. The sheet uses the ring because its edge must sit outside the image; the chassis uses the border. Never both on the same element.

## Shapes

Two form languages that never mix, split by what an element is registered to.

**Instrument chrome is machined and lightly softened.** Buttons and inline code take 5px; fields and inner segment items take 4px; the small segment step and the ribbon's thumbnail hit area take 3px; segment wells, reading panels and the document article take 6px. The scrollbar thumb is the single pill (99px) and it is browser furniture, not chrome. Nothing in the product exceeds 6px.

**Anything registered to the page is square.** Region shutters, their filename chips, the corner notation, the resize handles (1px, effectively square at 8px), page thumbnails, the registration corners of the drop target and the extraction-state dot all have square corners. The page has square corners; so does everything that claims a position on it.

**The registration frame** is the drop target's silhouette and the product's one piece of ornament: four 1.75rem L-shaped corner arms at 2px in `line-strong`, inset 1px, drawn from `::before`/`::after` on the element plus a `.reg-b` child for the bottom pair. It turns `lamp` when the target is hot, on a 160ms transition.

**Borders are 1px, always.** The only exceptions are the registration arms at 2px and region notation at 1–3px, both of which are drawings rather than edges.

### Named Rules

**The Registered Square Rule.** If an element's position means something on the page — a shutter, a chip, a handle, a thumbnail, a notation mark — it has square corners. Radius is a property of instruments, not of measurements.

**The One Hairline Rule.** 1px is the only border width in the chassis, expressed at three strengths (`line-faint` within a panel, `line` between panels, `line-strong` for emphasis). A 2px border is not available; use the next hairline strength instead.

## Components

Everything in the chassis is an instrument: it states its state plainly, changes on a 160ms ease, and never uses the lamp to attract attention it has not earned.

### Buttons

- **Shape:** gently machined corners (5px), 1.875rem tall, 0.625rem of horizontal padding, 0.4375rem gap between icon and label, `white-space: nowrap`.
- **Default (`.btn`):** raised chrome (`chassis-2`) behind secondary ink (`ink-2`), inside a resting hairline (`line`). Icons sit at 0.875rem (3.5 units) and the label at 0.75rem/400.
- **Hover / active:** hover climbs one chassis step (`chassis-3`), brings the ink to full (`ink`) and strengthens the border (`line-strong`); active drops to `chassis`. Both transition background, color and border over 160ms.
- **Disabled:** `opacity: 0.4` with the cursor left as default. No color change — the control is dimmed, not restyled.
- **Primary (`.btn-lamp`):** the single lit control on a surface. Lamp fill, lamp border, `on-lamp` label at 600, and the `lamp-lift` glow. Hover goes to `lamp-hot`, active to `lamp-deep`, and the glow is removed when disabled. At most one per surface.
- **Ghost (`.btn-ghost`):** transparent fill and border, used for transport arrows and row-level actions; it acquires the default chrome and hairline only on hover.
- **Size and squaring:** `.btn-lg` raises to 2.25rem with 0.875rem padding and 0.8125rem text and is reserved for the primary action; `.btn-sq` collapses padding to give a square icon button at 1.875rem (or 2.25rem when combined with `.btn-lg`).

### Segmented Switch

- **Style:** a sunk well (`stage-sunk`) inside a hairline, 6px radius, 2px inset, holding 1.625rem items at 4px radius.
- **State:** the selected item rises to `chassis-3` with `ink` at 600 and a `lift-1` seam — it reads as the one pressed key on a keyboard. Unselected items warm to `chassis-2`/`ink` on hover only when they are not already selected.
- **Semantics:** the same component serves `role="tablist"` (`aria-selected`) and `role="radiogroup"` (`aria-checked`); both attributes drive the identical selected style.
- **Compact step (`.seg-sm`):** 1.25rem items, 0.6875rem mono, 3px radius, 1px inset. Used inline inside register rows for the region-kind switch, where the active item additionally takes its kind's hue as its text color.

### Inputs / Fields

- **Style:** a well, not a raised surface — `stage` ground inside a `line-strong` hairline at 4px radius, 1.75rem tall, full width, 0.75rem text, placeholder in `ink-4`.
- **Focus:** the border becomes `lamp` and the focus outline tightens to a 1px offset. The global rule applies first: `:focus` clears the outline and `:focus-visible` draws 2px of `ring` at 2px offset with a 3px radius, so the ring is keyboard-only everywhere in the product.

### Navigation

- **The rail** is the only persistent navigation. Identity left: a 20×24 line-drawn mark of a sheet with one shuttered region, then "VisionExtract AI" at 0.8125rem/600 with "AI" dropped to `ink-3`, and under it a mono line carrying the document title and an `n/total extraídas` count that turns `ok` once anything has been extracted.
- **Transport:** centered, ghost chevrons around a `.t-figure` readout — current page at 600 `ink`, separator at `ink-4`, total at `ink-3`, both zero-padded. Bound to `←`/`→` globally except while typing. It relocates to a floating capsule over the stage below `md`.
- **Actions:** right-aligned — the surface switch (segmented, Banco / Documento, with the extracted count inline), batch extraction (label becomes a live `Extrayendo n/total`), load-another, and the theme toggle as a square icon button showing the room you would move to.

### Page Ribbon

- **Style:** one 3.25rem-wide thumbnail per page on `chassis`, rendered at the page's true aspect ratio, cropped to its top edge, headed by a `.t-label` reading "Pliego".
- **State:** the current page carries a 2px `lamp` ring and full opacity; the rest sit at 0.85 opacity behind a `stage/15` scrim that clears on hover, ringed in `line-strong`. Below each thumbnail: the zero-padded page number (`ink` when current, `ink-3` otherwise), a 5×5px square that fills `ok` when the page has been extracted and is otherwise an `ink-4` outline, and the crop count in `ink-4` when non-zero.
- **Behavior:** the active thumbnail scrolls itself into view (`block: nearest`) whenever the page changes.

### Crop Register

- **Style:** a bottom-pinned panel on `chassis` under a `line` edge, capped at 36vh (42vh below `md`), with a 2.25rem header carrying the panel label, the zero-padded row count and the density switch. Rows divide on `line-faint`.
- **Row anatomy, in fixed order:** notation glyph, filename in mono at a fixed 8.5rem, the kind switch, the editable label, the measured size (`xl` and up), and the retire button.
- **Lit state:** `lamp-wash` ground with a 2px `lamp` bar inset on the left edge, the filename promoted to `lamp` at 600, and the notation glyph redrawn in lamp. Exactly one row is lit at a time — a hover anywhere takes the light off the standing selection.
- **Editing:** the label becomes a `.field` with a `ok`-checked confirm button; Enter commits, Escape cancels, blur commits. A pencil in `ink-4` fades in on row hover as the only affordance.
- **Retired:** removed regions drop into a strip at the bottom of the panel as 1.5rem-tall buttons carrying an undo glyph, their notation and their label, so nothing set aside is unrecoverable.

### Extracted Document (`.doc`)

- **Style:** prose at 0.9375rem/1.65 with 0.875rem between blocks and a 72ch measure on paragraphs and list items, set inside a `chassis-2` panel at 6px with a `line` hairline, centered at 52rem.
- **Structure:** h1 takes a `line` rule beneath it; h3 steps down to `ink-2`; unordered lists use square markers in `ink-4`; emphasis goes `ink-2` italic; horizontal rules are the hairline.
- **Tables:** wrapped in a scrollable 5px box on a `line` hairline, `chassis` header row using `.t-label` in `ink-2`, rows divided on `line-faint`, cells tabular.
- **Code:** inline code and blocks sit on `stage` inside a hairline in mono; blocks wrap rather than clip.
- **Blockquote:** a single `lamp` hairline on the left with `ink-2` text — the one place the lamp appears in reading matter.
- **Diagrams:** Mermaid is initialized from the live tokens rather than a library theme, re-rendering when the room changes; the figure sits on `chassis-2` inside a hairline. If a diagram cannot render, it degrades to its source in a `.t-label` `warn` caption over a code block — never to a blank space.

### Region Notation (signature)

The system that lets three region kinds be told apart without relying on color. Each kind draws a different corner figure from absolutely positioned 1px bars:

- **Table** — four full corner brackets: a registered rectangle. Arms are 13px by default.
- **Chart** — two top brackets over a full-width baseline: an axis.
- **Figure** — four short ticks (55% of the arm, minimum 5px) around a 9px centre cross: a sight.

On the sheet the notation is drawn at 18px arms, 2px at rest and 3px when lit, in `sheet-ink` at rest and `lamp` when lit. Away from the sheet it collapses to a glyph (arm = 38% of the box) at 15px in the register, 12px compact, 14px in the inspection view, 11px in the retired strip, drawn in its kind's hue. Every notation is `aria-hidden`; the kind is always also stated in text.

### Region Shutter (signature)

The object the product is about. A shutter is an absolutely positioned box over the sheet, in page percent, square-cornered, carrying its notation and its filename chip.

- **At rest:** no fill, no outline — only the notation in `sheet-ink` and the chip in `sheet-ink` with white text, placed inside the box at its top-left so it never lands on page text.
- **Lit:** `lamp-wash` fill, a 1px `lamp-edge` outline, notation at 3px in `lamp`, and the chip promoted to a `lamp` fill with `on-lamp` text at 600, moved above the box — except when the box is within 5% of the top edge, where it stays inside. While one shutter is lit, the others drop their chips so labels never pile up.
- **The veil:** four `stage-veil` rectangles mask everything outside the lit shutter. A hover masks at full strength (a deliberate look at one region); a standing selection masks at 0.45 (the page is being held, not examined). The veil crossfades over 150ms.
- **Selected:** eight 8px `lamp` handles in a 1px `on-lamp` ring appear at the corners and edge midpoints, offset -4px, each with its own resize cursor.
- **Drafting:** dragging anywhere on the sheet draws a new shutter live in `lamp-wash` with a 1px `lamp` outline and a 600 chip showing the filename it is about to take. There is no drawing mode; the sheet is always live.
- **Keyboard:** each shutter is focusable; arrows nudge by 1% (5% with Shift), Enter/Space selects, Delete retires, Escape deselects.

### Status Toast

- **Style:** fixed under the rail at the right edge, max 24rem, `chassis-3` at 5px with `lift-2`, entering on the 200ms slide. Its type is carried by a 1px left border and a matching icon: `ok`, `bad`, or `lamp` for information (whose icon carries the slow pulse).
- **Behavior:** success and info self-dismiss after 5 seconds; errors persist until dismissed. Success and info take `role="status"`, errors `role="alert"`.

### Motion

One easing curve, `--ease: cubic-bezier(0.22, 1, 0.36, 1)`, a hard exponential-out that arrives fast and settles. Four durations, each with one job:

- **160ms** — the state transition. Buttons, segments, registration corners, shutter fill and outline, register rows. Always from an already-visible default; nothing fades in from nothing.
- **150ms** — the masking veil's crossfade, deliberately a hair faster than the shutter it serves so the room darkens before the edge lights.
- **200ms** — `slide-down`: the toast and the intake error entering, 0.375rem of travel with opacity.
- **1.8s / 900ms** — the two ambient loops: a soft opacity pulse on a live information icon, and a linear spin on the working indicator. The spinner is the only motion in the product that is not on `--ease`.

`@media (prefers-reduced-motion: reduce)` clamps every animation and transition in the document to 0.01ms and every loop to a single iteration. The product remains fully legible with all motion removed, because no state is communicated by motion alone.

### Themed Browser Surfaces

The browser's own chrome is part of the world and is never left at its defaults: selection paints `lamp` with `on-lamp` text, the caret and `accent-color` are `lamp`, and scrollbars are declared in both syntaxes — `scrollbar-color: line-strong transparent` with `scrollbar-width: thin` for the standard, and a 10px WebKit thumb in `line-strong` inset by a 3px transparent content-box border at 99px, warming to `ink-4` on hover, with a transparent track and corner. `theme-color` is declared per scheme (`#0e1012` / `#dedad3`) so the mobile browser chrome joins the room.

### Theming

Dark is the default and the theme is resolved before first paint by an inline script in `index.html`: stored preference under `vx-theme`, else the OS preference, written to `data-theme` on `<html>`. The room never flashes. The toggle lives at the right end of the rail, persists on change, and degrades silently when storage is blocked. `color-scheme` is declared per theme so native form controls follow. Libraries that cannot accept `var()` read the live computed value through a token resolver rather than holding their own copy.

## Do's and Don'ts

### Do:
- **Do** let luminance carry the hierarchy: the sheet is the brightest thing on screen, and a new surface earns attention by being closer to the page, not by being more colorful.
- **Do** spend the lamp on exactly two things per surface — the open shutter's edge and the single primary action.
- **Do** draw separation with the 1px hairline at one of its three strengths (`line-faint` within a panel, `line` between panels, `line-strong` for emphasis).
- **Do** give region kinds a distinguishing *shape* first; hue is a second confirmation and is never the only signal.
- **Do** keep square corners on anything registered to the page, and 3–6px on instrument chrome.
- **Do** reserve JetBrains Mono for filenames, coordinates, counts, dimensions and model identifiers, and zero-pad every counter to two digits.
- **Do** route every state transition through `--ease` at 160ms, starting from an already-visible default.
- **Do** declare both theme values for any new color token, and use fixed ink for anything drawn on the white sheet.
- **Do** make new density reductions an explicit named step that drops ornament in a stated order.
- **Do** keep the focus ring keyboard-only: `:focus` clears, `:focus-visible` draws 2px of `ring` at 2px offset.

### Don't:
- **Don't** put a second lamp-filled control on a surface, or use the lamp for a border, an idle icon, a badge or a disabled state.
- **Don't** add a sixth shadow. Shadows belong to the sheet, the rail, the selected segment, the toast and the primary action; everything else separates with a hairline.
- **Don't** put a border and a drop shadow on the same element — a surface declares its edge once.
- **Don't** let any chassis surface exceed the panel step above it in lightness, and don't introduce pure black as a ground in the dark room.
- **Don't** draw a kind hue on the sheet, or theme any ink that sits on the page.
- **Don't** use a border wider than 1px in the chassis; step to the next hairline strength instead.
- **Don't** ask for a weight or a face the product does not load — 400 and 600, Archivo and JetBrains Mono, nothing else.
- **Don't** set prose, button labels or headings in mono, and don't set filenames or measurements in the sans.
- **Don't** communicate a state through motion alone; the reduced-motion block removes it entirely.
- **Don't** float an instrument over the stage without paying for it in stage padding — the page is never overlapped.
- **Don't** add a mode the operator has to enter. The sheet is always live to marking, and reading and authoring are the same object.
- **Don't** make a destructive action final: what is retired stays recoverable from the register.
