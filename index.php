<?php
declare(strict_types=1);

require_once __DIR__ . '/data/bananas.php';
$catalog = getBananaCatalog();
$totalProducts = count($catalog['products']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>Banana Bloom — Interactive Banana Creation Tree</title>
    <meta name="description" content="Click a single banana bunch and watch a smooth, gravity-powered tree of banana forms and 16 delicious banana food creations bloom on a pastel canvas.">
    <meta property="og:title" content="Banana Bloom — Interactive Banana Creation Tree">
    <meta property="og:description" content="Tap, drag, fling, and morph bananas into 16 delicious creations in an interactive pastel gravity playground.">
    <meta property="og:type" content="website">
    <meta name="theme-color" content="#ffd6e8">

    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23ffd6e8'/%3E%3Ctext x='50%25' y='54%25' font-size='36' text-anchor='middle' dominant-baseline='middle'%3E%F0%9F%8D%8C%3C/text%3E%3C/svg%3E">
    <link rel="preload" as="image" href="assets/optimized/banana-bunch.webp" type="image/webp">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <!-- Soft Strawberry Milk & Buttercream Aurora Backdrop -->
    <div class="aurora-bg" aria-hidden="true">
        <div class="aurora-blob blob-pink"></div>
        <div class="aurora-blob blob-cream"></div>
        <div class="aurora-blob blob-peach"></div>
        <div class="aurora-blob blob-rose"></div>
        <div class="ambient-sparkles"></div>
    </div>

    <!-- Particle & Confetti Canvas -->
    <canvas id="fx-canvas" aria-hidden="true"></canvas>

    <!-- Live Elastic SVG Tree Connectors -->
    <svg id="tree-edges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
            <linearGradient id="ribbon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#ff8fb8" stop-opacity="0.72" />
                <stop offset="50%" stop-color="#f7b267" stop-opacity="0.65" />
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0.85" />
            </linearGradient>
            <filter id="ribbon-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                </feMerge>
            </filter>
        </defs>
        <g id="edge-layer"></g>
    </svg>

    <!-- Minimal Floating Top HUD -->
    <header class="hud-top">
        <div class="brand-pill glass-pill" id="brand-pill">
            <span class="brand-dot" aria-hidden="true">🍌</span>
            <span class="brand-title">Banana Bloom</span>
        </div>

        <button type="button" class="tracker-pill glass-pill" id="tracker-btn" aria-haspopup="dialog" aria-expanded="false">
            <span class="tracker-icon" aria-hidden="true">✨</span>
            <span id="tracker-text">0 / <?= $totalProducts ?> Foods Discovered</span>
        </button>
    </header>

    <!-- Interactive 100vw x 100vh Physics Stage -->
    <main id="physics-stage" aria-label="Interactive Banana Physics Tree">
        <div id="tap-hint" class="tap-hint glass-pill" aria-hidden="true">
            Tap the banana ✨
        </div>
    </main>

    <!-- Floating Bottom Controls (shown after first bloom) -->
    <nav class="hud-bottom is-hidden" id="hud-bottom" aria-label="Physics & Tree Controls">
        <button type="button" class="ctrl-btn" id="btn-shake" title="Shake the tree!">
            <span aria-hidden="true">🍌</span>
            <span>Shake</span>
        </button>
        <button type="button" class="ctrl-btn" id="btn-gravity" aria-pressed="false" title="Toggle Gravity / Zero-G">
            <span id="gravity-icon" aria-hidden="true">🪽</span>
            <span id="gravity-label">Zero-G</span>
        </button>
        <button type="button" class="ctrl-btn" id="btn-sound" aria-pressed="true" title="Toggle soft sound chimes">
            <span id="sound-icon" aria-hidden="true">🔔</span>
            <span id="sound-label">Sound</span>
        </button>
        <button type="button" class="ctrl-btn ctrl-reset" id="btn-reset" title="Reset to single banana">
            <span aria-hidden="true">↺</span>
            <span>Reset</span>
        </button>
    </nav>

    <!-- Floating Non-Blocking Product Detail Card -->
    <aside class="info-card glass-panel is-hidden" id="info-card" role="dialog" aria-labelledby="info-title" aria-hidden="true">
        <button type="button" class="icon-close" id="info-close" aria-label="Close details">✕</button>
        <div class="info-visual">
            <picture>
                <source id="info-webp" srcset="" type="image/webp">
                <img id="info-img" src="" alt="" decoding="async">
            </picture>
        </div>
        <div class="info-body">
            <span class="info-badge" id="info-category"></span>
            <h2 id="info-title"></h2>
            <p class="info-tagline" id="info-tagline"></p>
            <p class="info-desc" id="info-desc"></p>
            <p class="info-prep" id="info-prep"></p>
            <div class="info-actions">
                <button type="button" class="btn-primary-pill" id="btn-morph-next">
                    Morph to Next ✨
                </button>
            </div>
        </div>
    </aside>

    <!-- Collection Drawer (16 Banana Creations) -->
    <div class="drawer-backdrop is-hidden" id="collection-backdrop" aria-hidden="true">
        <section class="collection-drawer glass-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
            <div class="drawer-header">
                <div>
                    <h2 id="drawer-title">Banana Creation Pantry</h2>
                    <p class="drawer-sub" id="drawer-sub">Click or morph nodes in the tree to unlock all <?= $totalProducts ?> treats.</p>
                </div>
                <button type="button" class="icon-close" id="drawer-close" aria-label="Close pantry">✕</button>
            </div>
            <div class="collection-grid" id="collection-grid"></div>
        </section>
    </div>

    <!-- 16/16 Celebration Toast -->
    <div class="celebration-toast glass-pill is-hidden" id="celebration-toast" role="status" aria-live="polite">
        🎉 All <?= $totalProducts ?> Banana Creations Discovered! Keep flinging &amp; playing ✨
    </div>

    <script>
        window.BANANA_DATA = <?= json_encode($catalog, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
    </script>
    <script src="js/physics.js" defer></script>
    <script src="js/app.js" defer></script>
</body>
</html>
