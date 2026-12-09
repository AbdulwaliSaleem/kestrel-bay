# Kestrel Bay — gaming logo and icon kit

A bolder arcade direction: a sharp kestrel, oversized stacked title lettering,
coral sunset, sand outlines and a teal speed sweep. The compact title is the
main artwork for start and loading screens; the separate 4:1 logo fits headers
and README banners.

## Install

Copy `assets/` into your game project. Add these lines inside your existing
`index.html` head:

```html
<link rel="icon" href="assets/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
```

For the README header:

```html
<p align="center"><img src="assets/logo.svg" width="560" alt="Kestrel Bay logo"></p>
```

For the game title screen:

```html
<img src="assets/title-logo.svg" width="720" alt="Kestrel Bay">
```

The kit's `index.html` is an offline preview of the artwork. Keep your existing
game entry page and copy the favicon links into it.

## Assets

The `assets/` folder contains **31 files: 13 SVGs, 17 PNGs and one ICO**.

| Files in assets/ | Dimensions | Use |
| --- | --- | --- |
| `title-logo.svg` / `title-logo.png` | SVG: 2014 × 881; PNG: 2400 × 1050 | Compact stacked title for start and loading screens |
| `title-logo-dark.svg` / `.png` | Same dimensions | Explicit filename for dark-surface use; same full-colour artwork |
| `logo.svg` / `logo.png` | SVG: 1600 × 400; PNG: 2400 × 600 | Wide 4:1 logo for headers and README banners |
| `logo-dark.svg` / `.png` | Same dimensions | Explicit filename for dark-surface use; same full-colour artwork |
| `symbol.svg` / `symbol.png` | SVG: 256 × 256; PNG: 1024 × 1024 | Standalone kestrel emblem for avatars and larger UI |
| `favicon.svg` | 16 × 16 viewBox; 32 × 32 intrinsic size | Separately simplified browser icon |
| `favicon-16.png`, `favicon-32.png`, `favicon-48.png` | 16, 32 and 48 px square | Transparent browser exports; 32 px is the requested fallback |
| `favicon.ico` | 16, 32 and 48 px entries | Additional browser fallback |
| `apple-touch-icon.png` | 180 × 180; opaque RGB | iPhone and iPad home-screen icon |
| `apple-touch-icon.svg` | 256 × 256 viewBox | Editable source for the opaque app icons |
| `app-icon-192.png`, `app-icon-512.png` | 192 and 512 px square; opaque RGB | Additional application icons |
| `title-logo-mono-navy.svg` / `.png`, `title-logo-mono-white.svg` / `.png` | Same dimensions as the title logo | One-colour title artwork |
| `logo-mono-navy.svg` / `.png`, `logo-mono-white.svg` / `.png` | Same dimensions as the wide logo | One-colour wide logo |
| `symbol-mono-navy.svg` / `.png`, `symbol-mono-white.svg` / `.png` | Same dimensions as the symbol | One-colour emblem |

Logos, symbols and favicons have transparent backgrounds. The Apple and app
icons have solid navy backgrounds and no alpha channel. The full-colour title
and wide logo use navy and sand borders to work on both white and dark surfaces.

## Use and edit

- Use the compact title when it can be displayed prominently. Use the wide
  version in shallow spaces, preserving its 4:1 proportions.
- Use the simplified favicon at 16 and 32 px. It retains the kestrel, sunset
  and teal accent while removing the large emblem's fine internal features.
- Use navy monochrome artwork on light surfaces and white monochrome artwork
  on dark surfaces. Their open areas are transparent.
- Keep the artwork's proportions and allow space around its outer silhouette.
  The title's outlines and speed sweep are already part of the design.

Every SVG contains editable vector paths. Lettering is outlined; the artwork
does not require font files, embedded images or external resources. The PNGs
are exports of the SVG artwork.

### Source files

| File | Contents |
| --- | --- |
| `source/title-paths.json` | Editable Bézier path layers for the compact title artwork |
| `source/gaming_wordmark.py` | Custom broad letter geometry for the wide wordmark |
| `source/build_assets.py` | Symbol and favicon geometry, layouts and coordinated exports |
| `palette.json` | The four original game colours |

Open the production SVGs directly in a vector editor, or edit the source files
and rebuild. The export script requires Python 3 and Pillow. PNG rendering also
requires Inkscape on `PATH`.

```sh
python source/build_assets.py --svg-only
python source/build_assets.py
```

The first command regenerates SVGs; the second regenerates SVG, PNG and ICO
assets. Both overwrite the corresponding files in this kit's `assets/` folder.

## Original game palette

| Colour | Hex |
| --- | --- |
| Coral | `#ff5a5f` |
| Sand | `#ffd27a` |
| Teal | `#19c3b1` |
| Deep navy | `#0d1020` |

White is used for the white monochrome variants and preview surfaces.
Antialiasing creates blended pixels at PNG edges.

## File checks

The SVGs were checked for valid XML, palette use, outlined lettering and the
absence of raster, font, script and external-resource dependencies. PNG pixel
dimensions and transparency were checked, all three ICO entries decode, and
the Apple icon contains opaque RGB pixels. The principal vector artwork fits
inside its export canvas without clipping.
