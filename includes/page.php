<?php
declare(strict_types=1);

require_once __DIR__ . '/../data/bananas.php';
require_once __DIR__ . '/../data/themes.php';
$catalog = getBananaCatalog();
$themes = getThemeCatalog();
$totalProducts = count($catalog['products']);
$activeMode = ($mode ?? 'tree') === 'stack' ? 'stack' : 'tree';
$isStack = $activeMode === 'stack';
$pageTitle = $isStack
    ? 'Banana Bloom — Gravity Ground Stack'
    : 'Banana Bloom — Interactive Banana Creation Tree';
$pageDesc = $isStack
    ? 'Click a banana bunch to drop random banana forms and 16 delicious banana food creations into an interactive pastel gravity stack.'
    : 'Click a single banana bunch and watch a smooth, gravity-powered tree of banana forms and 16 delicious banana food creations bloom on a pastel canvas.';
?>
<!DOCTYPE html>
<html lang="en" data-theme="strawberry-milkshake" data-scheme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title><?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?></title>
    <meta name="description" content="<?= htmlspecialchars($pageDesc, ENT_QUOTES, 'UTF-8') ?>">
    <meta property="og:title" content="<?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?>">
    <meta property="og:description" content="<?= htmlspecialchars($pageDesc, ENT_QUOTES, 'UTF-8') ?>">
    <meta property="og:type" content="website">
    <meta name="theme-color" content="#ffd6e0" id="meta-theme-color">

    <script>
        (function () {
            try {
                var t = localStorage.getItem('banana_bloom_theme_v1');
                var s = localStorage.getItem('banana_bloom_scheme_v1');
                if (t) document.documentElement.dataset.theme = t;
                if (s === 'light' || s === 'dark') document.documentElement.dataset.scheme = s;
            } catch (e) {}
        })();
    </script>

    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23ffd6e8'/%3E%3Ctext x='50%25' y='54%25' font-size='36' text-anchor='middle' dominant-baseline='middle'%3E%F0%9F%8D%8C%3C/text%3E%3C/svg%3E">
    <link rel="preload" as="image" href="assets/optimized/banana-bunch.webp" type="image/webp">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
    <noscript><link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet"></noscript>
    <?php
    $bundleCssPath = __DIR__ . '/../css/bundle.min.css';
    if (file_exists($bundleCssPath)):
    ?>
    <link rel="stylesheet" href="css/bundle.min.css?v=<?= filemtime($bundleCssPath) ?>">
    <?php else: ?>
    <link rel="stylesheet" href="css/style.css">
    <link rel="stylesheet" href="css/themes.css">
    <?php endif; ?>
</head>
<body data-mode="<?= $activeMode ?>">
    <!-- Dual-Mode Gradient & Texture Backdrop Stage -->
    <div class="bg-stage" aria-hidden="true">
        <div class="bg-ambient"></div>
        <div class="bg-texture"></div>
    </div>

    <!-- Particle & Confetti Canvas -->
    <canvas id="fx-canvas" aria-hidden="true"></canvas>

    <!-- Live Elastic SVG Tree Connectors (used in Tree Mode) -->
    <svg id="tree-edges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
            <linearGradient id="ribbon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#ff8fb8" stop-opacity="0.78" />
                <stop offset="50%" stop-color="#f7b267" stop-opacity="0.72" />
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0.88" />
            </linearGradient>
        </defs>
        <g id="edge-layer"></g>
    </svg>

    <!-- Minimal Floating Top HUD -->
    <header class="hud-top">
        <div class="hud-top-left">
            <div class="brand-pill glass-pill" id="brand-pill">
                <span class="brand-dot" aria-hidden="true">🍌</span>
                <span class="brand-title">Banana Bloom</span>
            </div>

            <nav class="mode-switcher glass-pill" aria-label="Experience Mode">
                <a href="index.php" class="mode-link <?= !$isStack ? 'is-active' : '' ?>" <?= !$isStack ? 'aria-current="page"' : '' ?>>Tree</a>
                <a href="stack.php" class="mode-link <?= $isStack ? 'is-active' : '' ?>" <?= $isStack ? 'aria-current="page"' : '' ?>>Stack</a>
            </nav>
        </div>

        <div class="hud-top-right">
            <div class="theme-controls glass-pill">
                <button type="button" class="scheme-toggle-btn" id="btn-scheme-toggle" title="Switch Light / Dark mode" aria-label="Switch Light or Dark mode">
                    <span id="scheme-icon" aria-hidden="true">☀️</span>
                </button>
                <button type="button" class="theme-picker-btn" id="btn-theme-picker" aria-haspopup="dialog" aria-expanded="false" title="Choose background theme">
                    <span aria-hidden="true">🎨</span>
                    <span class="theme-picker-label">Themes</span>
                </button>
            </div>

            <button type="button" class="tracker-pill glass-pill" id="tracker-btn" aria-haspopup="dialog" aria-expanded="false">
                <span class="tracker-icon" aria-hidden="true">✨</span>
                <span id="tracker-text"><span id="tracker-count">0 / <?= $totalProducts ?></span><span class="tracker-label-full"> Foods Discovered</span></span>
            </button>
        </div>
    </header>

    <!-- Background Theme Changer Popover (12 Dual-Mode Themes) -->
    <section class="theme-popover glass-panel is-hidden" id="theme-popover" role="dialog" aria-labelledby="theme-popover-title" aria-hidden="true">
        <button type="button" class="icon-close" id="theme-popover-close" aria-label="Close themes">✕</button>
        <div class="theme-popover-header">
            <h2 class="theme-popover-title" id="theme-popover-title">Background Themes</h2>
            <div class="scheme-segmented" role="group" aria-label="Color mode">
                <button type="button" class="scheme-seg-btn" id="btn-scheme-light" data-scheme-choice="light">☀️ Light</button>
                <button type="button" class="scheme-seg-btn" id="btn-scheme-dark" data-scheme-choice="dark">🌙 Dark</button>
            </div>
        </div>
        <div class="theme-grid" id="theme-grid">
            <?php foreach ($themes as $t): ?>
            <button type="button" class="theme-swatch-card" data-theme-id="<?= htmlspecialchars($t['id'], ENT_QUOTES, 'UTF-8') ?>">
                <span class="theme-swatch-preview" aria-hidden="true">
                    <span style="background: <?= htmlspecialchars($t['lightBg'], ENT_QUOTES, 'UTF-8') ?>"></span>
                    <span style="background: <?= htmlspecialchars($t['darkBg'], ENT_QUOTES, 'UTF-8') ?>"></span>
                </span>
                <span class="theme-swatch-name"><?= htmlspecialchars($t['name'], ENT_QUOTES, 'UTF-8') ?></span>
                <span class="theme-swatch-sub"><?= htmlspecialchars($t['subtitle'], ENT_QUOTES, 'UTF-8') ?></span>
            </button>
            <?php endforeach; ?>
        </div>
    </section>

    <?php if ($isStack): ?>
    <!-- Glowing Frosted Glass Ground Shelf -->
    <div class="ground-shelf" aria-hidden="true"></div>
    <?php endif; ?>

    <!-- Interactive 100vw x 100vh Physics Stage -->
    <main id="physics-stage" aria-label="<?= $isStack ? 'Interactive Banana Ground Stack' : 'Interactive Banana Physics Tree' ?>">
        <div id="tap-hint" class="tap-hint glass-pill" aria-hidden="true">
            Tap the banana ✨
        </div>
    </main>

    <!-- Floating Bottom Controls (shown after first bloom) -->
    <nav class="hud-bottom is-hidden" id="hud-bottom" aria-label="Physics & Stage Controls">
        <?php if ($isStack): ?>
        <button type="button" class="ctrl-btn" id="btn-drop-two" title="Drop 2 more random bananas & foods">
            <span aria-hidden="true">🍌</span>
            <span>Drop 2</span>
        </button>
        <?php endif; ?>
        <button type="button" class="ctrl-btn" id="btn-shake" title="<?= $isStack ? 'Shake the pile!' : 'Shake the tree!' ?>">
            <span aria-hidden="true"><?= $isStack ? '✨' : '🍌' ?></span>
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
            <img id="info-img" src="" alt="" decoding="async">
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
                    <p class="drawer-sub" id="drawer-sub">Click or morph nodes to unlock all <?= $totalProducts ?> treats.</p>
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
        window.BANANA_THEMES = <?= json_encode($themes, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
    </script>
    <?php
    $bundleJsPath = __DIR__ . '/../js/bundle.min.js';
    if (file_exists($bundleJsPath)):
    ?>
    <script src="js/bundle.min.js?v=<?= filemtime($bundleJsPath) ?>" defer></script>
    <?php else: ?>
    <script src="js/physics.js" defer></script>
    <script src="js/app.js" defer></script>
    <?php endif; ?>
</body>
</html>
