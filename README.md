# Variable → Color Docs

A Figma plugin that generates beautiful, structured design token documentation directly on your Figma canvas from your local Variables and Text Styles.

## Features

- **Color tokens** — Renders swatches with hex values, opacity, and variable bindings using a reusable Figma component
- **Number tokens** — Context-aware visualizations: scale bars, radius previews, spacing demos, icon size boxes, and pill/component height demos
- **Typography tokens** — Live text style previews with font family, weight, size, line-height, and letter-spacing specs
- **Multi-mode support** — Generates docs for any mode in your variable collection
- **Variable binding** — Output nodes are bound to the original Figma variables so docs stay linked to your design system
- **Configurable layout** — Adjustable columns-per-row and section filtering (colors, numbers, typefaces)

## How It Works

1. Open the plugin in Figma (`Plugins → Variable → Color Docs`)
2. Select a variable collection from the dropdown
3. Toggle which sections to include (Colors, Numbers, Typefaces)
4. Adjust the columns-per-row slider
5. Click **Generate Docs**

The plugin creates a fully auto-laid-out frame on your current page containing all your design tokens, organized by group and type.

## Variable Types

| Type | Source | Visualization |
|------|--------|---------------|
| `COLOR` | Figma Variables | Swatch with hex label, opacity, variable binding |
| `FLOAT` | Figma Variables | Auto-detected: radius, spacing, icon, component size, or scale bar |
| `STRING` | Figma Variables + Text Styles | Font sample preview with full spec metadata |

### Number Token Auto-Detection

The plugin detects the purpose of number groups by name and renders appropriate visuals:

- **radius** — Rounded rectangle preview
- **spacing / space** — Two-block gap demo with dimension label
- **icon** — Sized icon placeholder
- **size / comp / component** — Pill/button height preview
- **default** — Horizontal scale bar

## Project Structure

```
├── manifest.json   # Figma plugin manifest
├── code.js         # Plugin backend (runs in Figma sandbox)
└── ui.html         # Plugin UI (runs in iframe)
```

## Development

This is a vanilla JS Figma plugin with no build step required.

1. Open Figma Desktop
2. Go to `Plugins → Development → Import plugin from manifest...`
3. Select the `manifest.json` file from this repo

Edits to `code.js` and `ui.html` are picked up on plugin re-run.

## License

MIT
