# Banana Bloom — Pure Borderless Asset Cutouts Walkthrough

This walkthrough documents removing the whitish frosted squircle cards around floating banana forms and food products across both **Tree Mode** ([index.php](file:///c:/Development/banana%20project/index.php)) and **Stack Mode** ([stack.php](file:///c:/Development/banana%20project/stack.php)).

---

## 1. Changes Made

- [css/style.css](file:///c:/Development/banana%20project/css/style.css) — Removed `background`, `border`, `backdrop-filter`, `box-shadow`, and `padding: 12%` from `.banana-node.is-medallion .node-visual` and `.banana-node.is-root.is-medallion .node-visual` so every asset renders as a pure transparent cutout (~20–35% larger visual fill), with hover-only name pills and `(i)` badges on both desktop and mobile.
- [css/themes.css](file:///c:/Development/banana%20project/css/themes.css) — Added adaptive `--asset-shadow` and `--asset-hover-shadow` tokens so pure cutouts cast crisp natural shadows on all 12 Light themes and remain clearly separated with a subtle warm backlight glow on all 12 Dark themes.
- [js/physics.js](file:///c:/Development/banana%20project/js/physics.js) — Tightened `spacingPad` (`-4` in Stack Mode, `10` in Tree Mode) so borderless cutouts nestle naturally together on the ground shelf and tree branches without artificial air gaps.

---

## 2. Verification

- `node --check js/physics.js` and `node --check js/app.js` passed with 0 syntax errors.
- Live HTTP checks against `http://127.0.0.1:8088/css/style.css` and `http://127.0.0.1:8088/css/themes.css` returned `HTTP 200` with `borderlessCutout=True` and `hasAssetShadowVar=True`.
