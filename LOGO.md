# Kestrel Bay: logo and favicon brief

This is the brief for designing the Kestrel Bay logo and favicon. Hand it to a designer, or use the prompts at the end with an AI image tool.

## About the game

Kestrel Bay is an original open-world crime and driving game that runs in the browser. You explore a sunny, low-poly coastal city on foot or by car, take jobs, hit stunt ramps on the beach and escape the police. The mood is warm, sunny and a little rebellious: beach hotels, palm trees, neon at night and car chases at sunset.

## What to make

| Deliverable | Format | Size | Notes |
| --- | --- | --- | --- |
| Full logo | SVG (plus PNG) | Wide, about 4:1 | A symbol beside the name "KESTREL BAY" |
| Symbol | SVG (plus PNG) | Square | The symbol on its own, for avatars and loading screens |
| Favicon | SVG | Square | A simplified symbol that reads at 16 px |
| Favicon fallback | PNG | 32 × 32 | Transparent background |
| Home-screen icon | PNG | 180 × 180 | Solid background, no transparency (for iPhone and iPad) |

## Logo direction

- **Symbol idea:** a kestrel (a small falcon that hovers over coastlines) over the bay at sunset. Other directions are welcome if they feel coastal and fast.
- **Shape:** bold and simple, with flat colour and no fine detail, so it still works when small.
- **Name:** "KESTREL BAY" in heavy, condensed capitals that feel sporty and arcade-like. Convert the text to outlines in the final files.
- **Style:** it should match the game's low-poly, sunny look. Avoid photorealism, 3D bevels and gritty textures.

## Colours

Use the game's own palette:

| Colour | Hex | Role in the game |
| --- | --- | --- |
| Coral | `#ff5a5f` | Main accent, titles |
| Sand | `#ffd27a` | Warm highlight, sunshine |
| Teal | `#19c3b1` | Sea, secondary accent |
| Deep navy | `#0d1020` | Outlines, dark backgrounds |

The logo must work on both white and dark backgrounds.

## Favicon requirements

- Readable at 16 × 16 and 32 × 32 pixels: one bold shape, high contrast, and no text or thin lines.
- Square and centred, with a little padding.
- Ideally a simplified version of the logo's symbol, so the two look related.

## Rules

- **Must be original.** It must not resemble the logo, lettering or artwork of any existing game, brand or film.
- No photos, and no details smaller than about 2 px at the favicon size. The logo should still work in a single colour.
- Supply the SVG source files, not only PNGs.

## Where the files go

The finished kit is in [`brand-kit/`](brand-kit), with the artwork in `brand-kit/assets/`. Link the favicon in the `<head>` of `index.html`:

```html
<link rel="icon" href="brand-kit/assets/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="brand-kit/assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="brand-kit/assets/apple-touch-icon.png">
```

To show the logo at the top of the README:

```html
<p align="center"><img src="brand-kit/assets/logo.svg" width="560" alt="Kestrel Bay logo"></p>
```

## Prompts for an AI image tool

**Logo**

> Flat vector logo for an original open-world driving game called "KESTREL BAY". A round badge with a kestrel silhouette gliding over a sea at sunset, next to the name in bold condensed uppercase letters. Colours: coral #ff5a5f, sand #ffd27a, teal #19c3b1, deep navy #0d1020. Clean, simple shapes, no heavy gradients, no 3D, white background. Original design, not resembling any existing game logo.

**Favicon**

> Minimal flat app icon, a bold kestrel silhouette over a sunset circle with a teal sea band, deep navy outline. Colours coral #ff5a5f, sand #ffd27a, teal #19c3b1, deep navy #0d1020. Very simple, high contrast, readable at 16 pixels, centred, no text.
