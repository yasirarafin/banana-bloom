# Banana Bloom — Gravity Ground Stack Mode Walkthrough

This walkthrough documents the addition of **Stack Mode** (`stack.php`), built alongside the untouched **Tree Mode** (`index.php`).

---

## 1. What Was Added & Updated

- [stack.php](file:///c:/Development/banana%20project/stack.php) — New entry point launching `Banana Bloom` in `stack` mode (`$mode = 'stack'`).
- [includes/page.php](file:///c:/Development/banana%20project/includes/page.php) — Shared PHP page template used by both [index.php](file:///c:/Development/banana%20project/index.php) (`$mode = 'tree'`) and [stack.php](file:///c:/Development/banana%20project/stack.php) (`$mode = 'stack'`), adding:
  - A subtle top-left `Tree | Stack` mode switcher pill (`.mode-switcher`).
  - The glowing frosted glass `.ground-shelf` floor line in Stack Mode.
  - The extra `Drop 2` button (`#btn-drop-two`) in Stack Mode's bottom control bar.
- [css/style.css](file:///c:/Development/banana%20project/css/style.css) — Added `.mode-switcher`, `.mode-link`, and `.ground-shelf` styling plus mobile responsive adjustments (`<= 640px`).
- [js/physics.js](file:///c:/Development/banana%20project/js/physics.js) — Extended `BananaPhysics` with `mode: 'stack'`:
  - Free-fall detachment (no SVG tethers pulling items up).
  - Crisper gravity (`0.48`) and 6-pass constraint iterations for stable physical pile-up stacking.
  - Snugger medallion collision spacing (`padding: 4px`, `softness: 0.56`) and gentle shelf friction (`0.86`) so dropped items rest cleanly on top of `.ground-shelf`.
- [js/app.js](file:///c:/Development/banana%20project/js/app.js) — Wired `APP_MODE === 'stack'`:
  - Clicking the top `banana-bunch` OR any stacked medallion on the ground spawns 2 more random banana forms/products that launch upward and rain down onto the pile.
  - Double-clicking any stacked item morphs it in place (`morphNodeToNext`), while `(i)` / right-click opens its info card.
  - Soft cap of `32` active nodes in Stack Mode recycles the oldest fallen medallion with a sparkle puff.
  - `sessionStorage` (`banana_bloom_discovered_v1`) preserves `X / 16 Foods Discovered` progress seamlessly when switching between `Tree` and `Stack` modes.

---

## 2. Verification Results

- **PHP Linting**: `php -l` passed with 0 errors on `includes/page.php`, `index.php`, `stack.php`, and `data/bananas.php`.
- **JS Syntax Check**: `node --check` passed cleanly on `js/physics.js` and `js/app.js`.
- **Live Server Check (`http://127.0.0.1:8088`)**:
  - `index.php`: `HTTP 200`, `data-mode="tree"`, `hasGroundShelf=False`, `hasDropTwo=False`.
  - `stack.php`: `HTTP 200`, `data-mode="stack"`, `hasGroundShelf=True`, `hasDropTwo=True`.
