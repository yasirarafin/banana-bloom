# Banana Bloom — Speed, Zero-Lag & Mobile Optimization Walkthrough

This walkthrough documents the performance, bundle-size, rendering-pipeline, and mobile UX optimizations applied across **Tree Mode** ([index.php](file:///c:/Development/banana%20project/index.php)) and **Stack Mode** ([stack.php](file:///c:/Development/banana%20project/stack.php)).

---

## 1. Asset & Network Payload Optimizations

- **280px Stage Cutout Tier ([assets/optimized/sm/](file:///c:/Development/banana%20project/assets/optimized/sm))**: Generated `280px` WebP and PNG copies for all 20 items (`253.3 KB` total across all 20 WebPs — `6.0–17.1 KB` per file) for spawned stage cutouts and pantry slots, while retaining `480px–720px` assets in [assets/optimized/](file:///c:/Development/banana%20project/assets/optimized) for the solo root hero and Info Card previews. Updated [data/bananas.php](file:///c:/Development/banana%20project/data/bananas.php) to expose `webpSm` and `pngSm`.
- **Single Minified Bundles ([scripts/build-bundles.mjs](file:///c:/Development/banana%20project/scripts/build-bundles.mjs))**:
  - [css/bundle.min.css](file:///c:/Development/banana%20project/css/bundle.min.css): Combined & minified `css/style.css` + `css/themes.css` (`46,727 B` → `35,204 B`).
  - [js/bundle.min.js](file:///c:/Development/banana%20project/js/bundle.min.js): Combined & minified `js/physics.js` + `js/app.js` (`64,549 B` → `43,781 B`).
  - [includes/page.php](file:///c:/Development/banana%20project/includes/page.php): Loads single cache-busted `bundle.min.css` and deferred `bundle.min.js` (`?v=filemtime`), plus non-blocking asynchronous Google Fonts (`media="print" onload="this.media='all'"`).
- **Staggered Idle Preload**: [js/app.js](file:///c:/Development/banana%20project/js/app.js) preloads `webpSm` stage assets in batches of 5 via `requestIdleCallback` so first paint and early taps remain unblocked.

---

## 2. Zero-Lag Rendering & Physics Optimizations

- **Removed Expensive Per-Frame Filters**:
  - Eliminated SVG `<filter id="ribbon-glow">` (`feGaussianBlur`) on `.tree-edge` in [css/style.css](file:///c:/Development/banana%20project/css/style.css) and [includes/page.php](file:///c:/Development/banana%20project/includes/page.php).
  - Replaced dual stacked `drop-shadow()` chains with a single fast shadow pass in [css/themes.css](file:///c:/Development/banana%20project/css/themes.css) (lighter radius on `<= 768px`).
  - Replaced live SVG `feTurbulence` + full-screen `mix-blend-mode` noise in `strawberry-milkshake` and `honey-espresso` with static CSS micro-grain patterns.
  - Stripped ~90 lines of dead `.aurora-bg` CSS.
- **Zero-GC & Dirty-Checked Physics ([js/physics.js](file:///c:/Development/banana%20project/js/physics.js))**:
  - Replaced per-frame `Array.from(this.nodes.values())` with a cached `this._nodeList` updated only on node add/remove.
  - Added dirty-checking on `style.transform` (`< 0.12px` / `< 0.15deg`) and SVG `d` attributes so resting stacked cutouts perform zero redundant DOM writes; omits `rotate()` when settled (`|tilt| < 0.08`).
  - Added `visibilitychange` auto-pause/resume in both `BananaPhysics` and `ParticleFX`.

---

## 3. Mobile Responsiveness & Touch Polish

- **Viewport & Gesture Safety**: Set `height: 100dvh`, `overscroll-behavior: none`, `touch-action: none`, and `-webkit-tap-highlight-color: transparent` so mobile drags never trigger accidental pull-to-refresh and `.ground-shelf` measures its live floor position dynamically (`_computeFloorPad()`).
- **Compact Mobile HUD (`<= 640px`)**: Single-row non-wrapping top HUD (`Tree | Stack`, `☀️`, `🎨`, compact `✨ 0 / 16`), tighter bottom pill bar above safe-area insets, `@media (hover: hover)` hover-only effects (no sticky hover on touch), lighter mobile `backdrop-filter` blur, and responsive node caps (`22` Stack / `18` Tree on mobile vs `32` / `26` on desktop).

---

## 4. Verification Summary

- `node scripts/build-bundles.mjs` succeeded (`node --check js/bundle.min.js` passed).
- `php -l` passed with 0 errors across all 5 PHP files.
- Live `http://127.0.0.1:8088` returned `HTTP 200` on `index.php`, `stack.php`, `css/bundle.min.css`, `js/bundle.min.js`, and all `40` files in `assets/optimized/sm/` (`failed=0`).
- Node simulation on `js/bundle.min.js` confirmed:
  - Mobile Stack (`375×812`): `activeNodes=22`, `usesSmWebp=true`, `idleWritesPerFrame=0`.
  - Mobile Tree (`375×812`): `activeNodes=18`, `usesSmWebp=true`.
  - Desktop Stack (`1280×800`): `activeNodes=31`, `usesSmWebp=true`, `idleWritesPerFrame=2.57`.
