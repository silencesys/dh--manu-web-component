# `<manu-viewer>`

A zero-dependency custom element that embeds a [manu.is](https://manu.is) manuscript viewer inside a TEI Publisher page. It synchronises the visible page with TEI Publisher's event bus, forwards iframe navigation back to TEI Publisher, and can auto-resolve the IIIF manifest and folio from a TEI document.

---

## Installation

Include the script as an ES module anywhere in the page `<head>`:

```html
<script type="module" src="resources/js/manu-viewer.js"></script>
```

The element self-registers as `<manu-viewer>` on first load and is a no-op on subsequent loads (safe to include more than once).

---

## Quick start

**Direct iframe URL**

```html
<manu-viewer src="https://manu.is/view/am-673a"></manu-viewer>
```

**Via manuscript slug + folio**

```html
<manu-viewer manuscript="am-673a" folio="2r" height="700"></manu-viewer>
```

**Via IIIF manifest**

```html
<manu-viewer
  manifest="https://example.org/iiif/am673a/manifest.json"
  page="2r">
</manu-viewer>
```

**Tied to a `pb-view` (TEI Publisher)**

```html
<manu-viewer
  source="view1"
  channel="transcription"
  event="manu-annotation"
  height="600">
</manu-viewer>
<pb-view id="view1" src="document1" view="page" subscribe="transcription" emit="transcription"></pb-view>
```

---

## Attribute reference

### Source / URL

| Attribute | Description |
|---|---|
| `src` | Full manu.is URL to load directly. |
| `base-url` | Base URL for URL construction (default: `https://manu.is/view`). |
| `manifest` | IIIF manifest URL. Appended as `?manifest=…` to `base-url`. |
| `path` | Path appended to `base-url` verbatim. |
| `manuscript` / `manu-id` / `manifest-id` / `route-id` | Manuscript slug used to construct `{base-url}/{manuscript}/{folio}`. All aliases are equivalent. |
| `page` / `canvas-label` | Canvas label / folio label. Used with `manuscript`, `manifest`, or `src`. |
| `folio` | Folio identifier. Takes precedence over `page` when `manuscript` is set. |

**URL resolution order** (first match wins):

1. `manuscript` or `folio` → `{base-url}/{manuscript}/{folio-or-page-slug}`
2. `src` → used as-is, `page` applied on top if present
3. `manifest` → `{base-url}?manifest={manifest}&page={page}`
4. `path` → `{base-url}/{path}`

Page values are normalised to lowercase slugs (`"Fol. 2r"` → `"fol-2r"`).

### Annotation

| Attribute | Description |
|---|---|
| `annotation-id` | Fragment identifier appended as `#annotationId` to the resolved URL. Stripped of a leading `#` if present. |
| `annotation-key` | Space- or comma-separated list of property names the element inspects when an annotation event arrives (default: `annotationId annotationID annotation id ref targetId`). |

### TEI Publisher integration

| Attribute | Description |
|---|---|
| `event` | DOM / pbEvents event name to subscribe to (default: `manu-annotation`). |
| `channel` | TEI Publisher channel (default: `transcription`). |
| `source` / `source-view` | CSS selector or element `id` of a `pb-view` (or any element) to observe for page changes. |
| `selector` | Marker element selector inside the source element (default: `[data-manu-viewer]`). |
| `document` | `id` of a `pb-document` element (or element whose `src` / `path` gives the document path). |
| `document-path` | Explicit TEI document path; skips `document` lookup. |
| `api-base` | Base URL for the document metadata API (default: `api/document/`). |

### Navigation

| Attribute | Description |
|---|---|
| `emit-navigation` | Emit `pb-navigate` when the iframe turns a page (default: `true`). |
| `navigation-event` | Event name for outgoing navigation (default: `pb-navigate`). |
| `navigation-channel` | Channel for navigation events (defaults to `channel`). |
| `listen-manu-events` / `listen-manu-navigation` / `listen-navigation` | Listen to `postMessage` events from the iframe (default: `true`). All three attributes are aliases. |
| `controls` / `navigation-controls` / `pagination-controls` / `show-pagination` | Show built-in previous / next pagination buttons (default: `false`). |

### iframe passthrough

| Attribute | Description |
|---|---|
| `height` | Viewer height; a bare number is treated as px (default: `600px`). |
| `title` | `<iframe title>` for accessibility. |
| `sandbox` | `<iframe sandbox>`. Set to `"none"` to remove the attribute entirely. Default: `allow-scripts allow-same-origin allow-popups allow-forms`. |
| `loading` | `<iframe loading>` (`lazy` or `eager`; default: `lazy`). |
| `referrerpolicy` / `referrer-policy` | `<iframe referrerpolicy>` (default: `strict-origin-when-cross-origin`). |
| `allow` | `<iframe allow>` (default: `fullscreen`). |

### manu.is UI toggles

These boolean attributes are forwarded as query-string parameters to the manu.is URL. Each accepts `true`, `false`, `1`, `0`, or presence/absence.

| Attribute | Query param |
|---|---|
| `hide-open-in-manu` | `hideOpenInManu` |
| `hide-license` | `hideLicense` |
| `hide-user-login` | `hideUserLogin` |
| `hide-manu-title` | `hideManuTitle` |
| `hide-index` | `hideIndex` |
| `hide-layers` | `hideLayers` |
| `hide-pagination` | `hidePagination` |

---

## Source-view integration

When `source` is set, `<manu-viewer>` observes another element and keeps itself in sync automatically.

```html
<manu-viewer source="view1" selector="[data-manu-viewer]"></manu-viewer>
<pb-view id="view1" …></pb-view>
```

**How it works:**

1. The element with id `view1` (or matching the CSS selector in `source`) is observed with a `MutationObserver`.
2. Inside it, `<manu-viewer>` looks for the first element matching `selector` (default `[data-manu-viewer]`).
3. It reads `data-src`, `data-manifest`, `data-path`, `data-manuscript`, `data-page`, `data-folio`, `data-canvas-label`, and `data-annotation-id` from that marker element.
4. If no marker (or no page/manifest) is found, it falls back to fetching `{api-base}/{document-path}` and extracting the IIIF manifest and current folio from the TEI XML (`<facsimile source>`, `<surface sameAs>`, `<pb facs>`).

**Marker element example** (typically rendered by the ODD):

```html
<span data-manu-viewer
  data-manifest="https://example.org/iiif/am673a/manifest.json"
  data-page="2r">
</span>
```

---

## Events

### Emitted

| Event | `detail` | Description |
|---|---|---|
| `manu-viewer-src-change` | `{ src, annotationId }` | Fired whenever the resolved `src` changes. |
| `manu-annotation-change` | `{ annotationId, src }` | Fired when the active annotation changes. |
| `manu-viewer-load` | `{ src, annotationId }` | Fired when the iframe fires its `load` event. |
| `manu-viewer-navigation` | `{ message }` | Fired when the iframe emits a `manu:navigation` postMessage. |
| `manu-viewer-navigate` | `{ direction, unit, source, manu? }` | Fired (and forwarded to TEI Publisher as `pb-navigate`) when page navigation direction is determined. |

All events bubble and are `composed` (cross shadow DOM boundaries).

### Received (DOM / pbEvents)

The element subscribes to `event` (default `manu-annotation`) on the configured `channel`. The event payload is inspected for an annotation ID using the `annotation-key` list. Additionally, any of the following payload properties update the viewer directly: `src`, `url`, `href`, `manifest`, `path`, `manuscript`, `page`, `folio`, `canvas-label`, `canvasLabel`.

### Received (iframe postMessage)

When `listen-manu-events` is enabled (default), the element listens for messages from the manu.is iframe:

- **`{ type: "manu:navigation", href, pageNumber, … }`** — updates `_frameReportedSrc` and may emit `pb-navigate`.
- **Direction strings / action objects** — any message resolvable to a forward/backward direction triggers `pb-navigate`.

---

## JavaScript API

```js
const viewer = document.querySelector('manu-viewer');

// Set or clear the active annotation
viewer.setAnnotation('annotation-123');
viewer.setAnnotation('');           // clears

// Update multiple properties at once
viewer.setView({
  manifest: 'https://example.org/iiif/manifest.json',
  page: '3v',
  annotationId: 'foo'
});

// Programmatic navigation (emits pb-navigate)
viewer.navigate('forward');
viewer.navigate('backward');
```

---

## CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--manu-viewer-height` | `600px` | Viewer height (also set by the `height` attribute). |
| `--manu-viewer-border` | `none` | iframe border. |
| `--manu-viewer-background` | `#fff` | Background of the frame wrapper. |
| `--manu-viewer-pagination-bottom` | `14px` | Bottom offset of the pagination overlay. |
| `--manu-viewer-pagination-background` | `rgba(255,255,255,0.96)` | Pagination bar background. |
| `--manu-viewer-pagination-border` | `1px solid rgba(20,20,20,0.16)` | Pagination bar border. |
| `--manu-viewer-pagination-radius` | `4px` | Pagination bar border radius. |
| `--manu-viewer-pagination-shadow` | `0 2px 8px rgba(0,0,0,0.16)` | Pagination bar box shadow. |
| `--manu-viewer-pagination-color` | `#222` | Pagination button text colour. |
| `--manu-viewer-pagination-button-size` | `38px` | Pagination button width and height. |
| `--manu-viewer-pagination-divider` | `1px solid rgba(20,20,20,0.14)` | Divider between pagination buttons. |
| `--manu-viewer-pagination-hover-background` | `rgba(0,0,0,0.06)` | Button hover background. |
| `--manu-viewer-pagination-active-background` | `rgba(0,0,0,0.1)` | Button active background. |
| `--manu-viewer-pagination-focus-color` | `#1a73e8` | Focus ring colour. |

---

## Shadow parts

Style internals from outside using `::part()`:

```css
manu-viewer::part(iframe)            { border-radius: 8px; }
manu-viewer::part(pagination)        { background: #111; }
manu-viewer::part(pagination-button) { color: #fff; }
manu-viewer::part(previous)          { border-right: 1px solid #444; }
manu-viewer::part(next)              { }
```

| Part | Element |
|---|---|
| `iframe` | The `<iframe>` element. |
| `pagination` | The `<nav>` overlay containing the buttons. |
| `pagination-button` | Both previous and next `<button>` elements. |
| `previous` | The previous-page button only. |
| `next` | The next-page button only. |

---

## Host states

| Attribute | Meaning |
|---|---|
| `[unresolved]` | Set when no URL can be resolved; the element is hidden via `:host([unresolved]) { display: none }`. |
| `[hidden]` | Standard HTML hidden; the element hides itself. |