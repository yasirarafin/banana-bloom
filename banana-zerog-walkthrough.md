# Banana Bloom — Zero-G Physics Fix Walkthrough

This walkthrough documents the fix to **Zero-G mode** in [js/physics.js](file:///c:/Development/banana%20project/js/physics.js) across both **Tree Mode** ([index.php](file:///c:/Development/banana%20project/index.php)) and **Stack Mode** ([stack.php](file:///c:/Development/banana%20project/stack.php)).

---

## 1. Root Causes Found

1. **Reduced-Motion Precedence Bug**: `_integrate()` evaluated `this.reducedMotion ? 0.16 : (this.zeroG ? ...)`, so when Windows/OS reduced-motion (`prefers-reduced-motion: reduce`) was active, gravity remained locked on (`0.16`) even when **Zero-G** was toggled ON.
2. **Residual Gravity & Weak Lift**: Zero-G previously retained downward gravity (`0.02`), gave only a tiny lift impulse (`0.6–2.0px`), used identical `createdAt` phase across sibling pairs, and kept Stack Mode floor friction active.

---

## 2. Fixes Applied in [js/physics.js](file:///c:/Development/banana%20project/js/physics.js)

- Prioritized `this.zeroG` before `this.reducedMotion`, setting true zero downward gravity (`gravity = 0`) and smooth low-drag glide (`damping = 0.991`).
- Boosted `setZeroG(true)` lift impulse (`liftY: 3.4–7.6`, `driftX: ±1.6`) so items resting on the ground shelf immediately float up into mid-air.
- Added per-node randomized `floatPhase` and soft mid-screen suspension currents (`node.y > vh * 0.68` gently drifts upward; `< vh * 0.24` gently drifts downward).
- Increased Zero-G wall/floor restitution to `0.85` and bypassed floor friction while Zero-G is enabled.

---

## 3. Simulation Verification

Simulated 300+ physics frames in Node against live `http://127.0.0.1:8088`:
- **Stack Mode (`reducedMotion: false`)**: Settled at `y=592` → Zero-G lifted to `y=407.55` (45f) and `y=139.05` (120f) → Zero-G OFF dropped back to `y=592`.
- **Stack Mode (`reducedMotion: true`)**: `y=555.25` → Zero-G lifted to `y=291.84` (45f) and `y=115.3` (120f) → Zero-G OFF returned to `y=580.08`.
- **Tree Mode (`reducedMotion: false`)**: Hanging at `y=220.93` → Zero-G floated to `y=185.3` (45f) and `y=74.45` (120f) → Zero-G OFF returned to `y=220.31`.
