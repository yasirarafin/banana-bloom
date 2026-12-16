# Banana Bloom — Hold-to-Charge Gear Blast & Screen-Fill Lock Walkthrough

This walkthrough documents adding **Click-and-Hold Charge + Mechanical Gear Sound** across both modes and **Dynamic Screen-Fill Capacity + Reset Lock** in Stack Mode.

---

## 1. Click-and-Hold Charge & Gear Sound

- [js/physics.js](file:///c:/Development/banana%20project/js/physics.js) — Added `_updateCharge(now)` in the animation loop:
  - Holding still (`moved < 10px`) past `140ms` activates `.is-charging`, smoothly scaling the held banana/food cutout up to `1.85×` with a subtle wind-up tremble.
  - Emits `onChargeTick(charge, node)` on an accelerating ratchet cadence (`115ms` → `43ms`).
  - Moving `>= 10px` cancels charging cleanly so normal grab-and-fling dragging stays seamless.
  - Releasing (`pointerup`) snaps the held item back and invokes `onNodeClick(id, charge)` to blast out 2 children with charge-boosted velocity (`1 + charge * 0.95` horizontal, `1 + charge * 0.65` vertical) and extra pastel sparkles.
- [js/app.js](file:///c:/Development/banana%20project/js/app.js) — Added `SoundEngine.playGearTick(charge)` (bandpass-filtered sawtooth mechanical ratchet clicks rising in frequency) and `SoundEngine.playBlast(charge)` (punchy spring thump + harmony chime).
- [css/style.css](file:///c:/Development/banana%20project/css/style.css) — Added `.banana-node.is-charging` rules disabling CSS transition delay during live hold-scaling.

---

## 2. Dynamic Screen-Fill Lock (Stack Mode)

- [js/app.js](file:///c:/Development/banana%20project/js/app.js) — Removed the 30-item recycling cap in Stack Mode (`enforceNodeCap()` now applies to Tree Mode only) and added `getStackCapacity()`:
  - Dynamically computes how many cutouts fill the current viewport (`30–90` items based on screen width/height and node radius).
  - Once full, further clicks / **Drop 2** stop adding new items (no recycling of existing items), disable `#btn-drop-two` (`Full ✨`), and show `"Screen is full! Hit Reset to clear & play again ✨"`.
  - Clicking **Reset** clears the stack, re-enables **Drop 2**, and returns to the single centered banana bunch.
- [js/physics.js](file:///c:/Development/banana%20project/js/physics.js) — Added an AABB early-out (`|dx| >= minDist || |dy| >= minDist`) before `Math.hypot` in `_solveConstraints()` so 50–90 stacked items stay silky 60fps.

---

## 3. Verification Results

- Rebuilt [css/bundle.min.css](file:///c:/Development/banana%20project/css/bundle.min.css) (`35,369 B`) and [js/bundle.min.js](file:///c:/Development/banana%20project/js/bundle.min.js) (`47,844 B`, `node --check OK`).
- Node DOM simulation across `stack.php` (`1280×800` & `375×812`) and `index.php` (`1280×800`) confirmed:
  - Hold `~880ms`: `chargingDuringHold=true`, `scale(1.572)`, `gearsPlayed=8`, release blasts `countAfterBlast=3`.
  - Drag `>10px`: `chargingCanceledOnDrag=true`.
  - Stack fill lock: desktop `countAtFull=61` (`extraClickCount=61`, `dropDisabledAtFull=true`), mobile `countAtFull=48` (`extraClickCount=48`, `dropDisabledAtFull=true`), and **Reset** restores `countAfterReset=1`, `dropDisabledAfterReset=false`.
