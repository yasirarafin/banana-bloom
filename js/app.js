/**
 * Banana Bloom — Main Interactive Tree, Smart-Randomizer, FX Particles & Web Audio
 */
(function () {
    'use strict';

    const DATA = window.BANANA_DATA || { forms: [], products: [] };
    const THEMES = window.BANANA_THEMES || [];
    const THEME_MAP = new Map(THEMES.map((t) => [t.id, t]));
    const FORMS = DATA.forms || [];
    const PRODUCTS = DATA.products || [];
    const ALL_ITEMS = new Map([...FORMS, ...PRODUCTS].map((item) => [item.id, item]));
    const APP_MODE = document.body.dataset.mode === 'stack' ? 'stack' : 'tree';
    const IS_STACK = APP_MODE === 'stack';
    const DISCOVERY_STORAGE_KEY = 'banana_bloom_discovered_v1';
    const THEME_STORAGE_KEY = 'banana_bloom_theme_v1';
    const SCHEME_STORAGE_KEY = 'banana_bloom_scheme_v1';

    function getMaxActiveNodes() {
        const isMobile = window.innerWidth <= 640;
        return isMobile ? 18 : 26;
    }

    function getStackCapacity() {
        const r = physics.getNodeRadius(false, false);
        const effDiam = r * 2 - 4;
        const usableW = Math.max(240, window.innerWidth - 32);
        const usableH = Math.max(260, window.innerHeight - (window.innerWidth <= 640 ? 185 : 225));
        const fit = Math.floor((usableW * usableH) / (effDiam * effDiam * 0.96));
        return Math.max(30, Math.min(90, fit));
    }

    // =========================================================================
    // Soft Synthesized Web Audio Engine (Zero audio file downloads)
    // =========================================================================
    class SoundEngine {
        constructor() {
            this.enabled = true;
            this.ctx = null;
            this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C major pentatonic
            this.noteIndex = 0;
        }

        _ensureContext() {
            if (!this.enabled) return null;
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return null;
                this.ctx = new AudioCtx();
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        }

        playBloom() {
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const freqs = [this.scale[this.noteIndex % this.scale.length], this.scale[(this.noteIndex + 2) % this.scale.length]];
            this.noteIndex = (this.noteIndex + 1) % this.scale.length;

            freqs.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.055);
                osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + idx * 0.055 + 0.16);

                gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
                gain.gain.linearRampToValueAtTime(0.075, now + idx * 0.055 + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.24);

                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.055);
                osc.stop(now + idx * 0.055 + 0.26);
            });
        }

        playMorph() {
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.24);
        }

        playBounce(intensity) {
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            const f = 280 + Math.random() * 140;
            osc.frequency.setValueAtTime(f, now);
            osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.08);

            const vol = Math.min(0.04, 0.014 + intensity * 0.025);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.1);
        }

        playGearTick(charge) {
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc.type = 'sawtooth';
            const startFreq = 220 + charge * 440;
            osc.frequency.setValueAtTime(startFreq, now);
            osc.frequency.exponentialRampToValueAtTime(Math.max(85, startFreq * 0.45), now + 0.028);

            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(950 + charge * 1800, now);
            filter.Q.setValueAtTime(3.2, now);

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.06 + charge * 0.04, now + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.035);
        }

        playBlast(charge) {
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const pop = ctx.createOscillator();
            const popGain = ctx.createGain();
            pop.type = 'sine';
            pop.frequency.setValueAtTime(160 + charge * 80, now);
            pop.frequency.exponentialRampToValueAtTime(520 + charge * 260, now + 0.12);

            popGain.gain.setValueAtTime(0.0001, now);
            popGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
            popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

            pop.connect(popGain);
            popGain.connect(ctx.destination);
            pop.start(now);
            pop.stop(now + 0.18);

            this.playBloom();
        }

        playCelebration() {
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + i * 0.07);

                gain.gain.setValueAtTime(0.0001, now + i * 0.07);
                gain.gain.linearRampToValueAtTime(0.09, now + i * 0.07 + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.38);

                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + i * 0.07);
                osc.stop(now + i * 0.07 + 0.4);
            });
        }
    }

    // =========================================================================
    // Pastel Sparkle & Confetti Particle Canvas
    // =========================================================================
    class ParticleFX {
        constructor(canvas) {
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.particles = [];
            this.palette = ['#ff8fb8', '#ffd86b', '#ffb899', '#ffffff', '#f5a8ff'];
            this.running = false;
            this.resize();
            window.addEventListener('resize', () => this.resize(), { passive: true });
        }

        resize() {
            const maxDpr = window.innerWidth <= 640 ? 1.5 : 2;
            const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
            this.canvas.width = window.innerWidth * dpr;
            this.canvas.height = window.innerHeight * dpr;
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        burst(x, y, count = 16, speed = 4.6) {
            if (document.hidden) return;
            const safeCount = window.innerWidth <= 640 ? Math.min(count, 9) : count;
            for (let i = 0; i < safeCount; i++) {
                const angle = (Math.PI * 2 * i) / safeCount + (Math.random() - 0.5) * 0.5;
                const mag = (0.35 + Math.random() * 0.85) * speed;
                this.particles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * mag,
                    vy: Math.sin(angle) * mag - 1.1,
                    size: 3 + Math.random() * 4.5,
                    color: this.palette[Math.floor(Math.random() * this.palette.length)],
                    life: 1,
                    decay: 0.02 + Math.random() * 0.018,
                    star: Math.random() > 0.45,
                    rot: Math.random() * Math.PI,
                    vRot: (Math.random() - 0.5) * 0.2,
                });
            }
            this._ensureLoop();
        }

        confettiShower() {
            const w = window.innerWidth;
            for (let i = 0; i < 95; i++) {
                this.particles.push({
                    x: Math.random() * w,
                    y: -20 - Math.random() * 140,
                    vx: (Math.random() - 0.5) * 4.2,
                    vy: 2.2 + Math.random() * 3.8,
                    size: 4.5 + Math.random() * 5,
                    color: this.palette[Math.floor(Math.random() * this.palette.length)],
                    life: 1,
                    decay: 0.005 + Math.random() * 0.004,
                    star: Math.random() > 0.35,
                    rot: Math.random() * Math.PI,
                    vRot: (Math.random() - 0.5) * 0.16,
                });
            }
            this._ensureLoop();
        }

        _ensureLoop() {
            if (this.running) return;
            this.running = true;
            requestAnimationFrame(() => this._tick());
        }

        _tick() {
            if (document.hidden) {
                this.running = false;
                return;
            }
            const ctx = this.ctx;
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.08;
                p.vx *= 0.99;
                p.rot += p.vRot;
                p.life -= p.decay;

                if (p.life <= 0 || p.y > window.innerHeight + 40) {
                    this.particles.splice(i, 1);
                    continue;
                }

                ctx.save();
                ctx.globalAlpha = Math.max(0, p.life);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;

                if (p.star) {
                    ctx.beginPath();
                    const r = p.size;
                    for (let s = 0; s < 4; s++) {
                        const a = (s * Math.PI) / 2;
                        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                        ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.36), Math.sin(a + Math.PI / 4) * (r * 0.36));
                    }
                    ctx.closePath();
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            if (this.particles.length > 0) {
                requestAnimationFrame(() => this._tick());
            } else {
                this.running = false;
            }
        }
    }

    // =========================================================================
    // Application State & Shuffle-Bag Smart Randomizer
    // =========================================================================
    const stageEl = document.getElementById('physics-stage');
    const edgeLayerEl = document.getElementById('edge-layer');
    const tapHintEl = document.getElementById('tap-hint');
    const hudBottomEl = document.getElementById('hud-bottom');
    const trackerBtn = document.getElementById('tracker-btn');
    const trackerCountEl = document.getElementById('tracker-count');
    const trackerText = document.getElementById('tracker-text');

    const btnDropTwo = document.getElementById('btn-drop-two');
    const btnShake = document.getElementById('btn-shake');
    const btnGravity = document.getElementById('btn-gravity');
    const gravityLabel = document.getElementById('gravity-label');
    const gravityIcon = document.getElementById('gravity-icon');
    const btnSound = document.getElementById('btn-sound');
    const soundIcon = document.getElementById('sound-icon');
    const btnReset = document.getElementById('btn-reset');

    const infoCardEl = document.getElementById('info-card');
    const infoCloseBtn = document.getElementById('info-close');
    const infoImgEl = document.getElementById('info-img');
    const infoCategoryEl = document.getElementById('info-category');
    const infoTitleEl = document.getElementById('info-title');
    const infoTaglineEl = document.getElementById('info-tagline');
    const infoDescEl = document.getElementById('info-desc');
    const infoPrepEl = document.getElementById('info-prep');
    const btnMorphNext = document.getElementById('btn-morph-next');

    const drawerBackdropEl = document.getElementById('collection-backdrop');
    const drawerCloseBtn = document.getElementById('drawer-close');
    const collectionGridEl = document.getElementById('collection-grid');
    const drawerSubEl = document.getElementById('drawer-sub');
    const celebrationToastEl = document.getElementById('celebration-toast');

    const btnSchemeToggle = document.getElementById('btn-scheme-toggle');
    const schemeIconEl = document.getElementById('scheme-icon');
    const btnThemePicker = document.getElementById('btn-theme-picker');
    const themePopoverEl = document.getElementById('theme-popover');
    const themePopoverCloseBtn = document.getElementById('theme-popover-close');
    const btnSchemeLight = document.getElementById('btn-scheme-light');
    const btnSchemeDark = document.getElementById('btn-scheme-dark');
    const themeGridEl = document.getElementById('theme-grid');
    const metaThemeColorEl = document.getElementById('meta-theme-color');

    const sound = new SoundEngine();
    const fx = new ParticleFX(document.getElementById('fx-canvas'));

    let nodeSeq = 0;
    let hasBloomed = false;
    let activeInfoNodeId = null;

    // Metadata mirror for each live physics node
    const treeMeta = new Map(); // nodeId -> { id, itemId, parentId, childrenIds: [], depth, createdOrder }
    const discoveredProductIds = new Set();
    try {
        const saved = JSON.parse(sessionStorage.getItem(DISCOVERY_STORAGE_KEY) || '[]');
        if (Array.isArray(saved)) {
            saved.forEach((id) => {
                if (ALL_ITEMS.has(id)) discoveredProductIds.add(id);
            });
        }
    } catch (_) {
        // Ignore storage errors
    }
    let celebratedAll = discoveredProductIds.size >= PRODUCTS.length;
    let productBag = [];
    let formBag = [];

    function shuffleArray(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function nextProductFromBag(excludeId) {
        if (productBag.length === 0) {
            productBag = shuffleArray(PRODUCTS);
        }
        let idx = productBag.findIndex((p) => p.id !== excludeId);
        if (idx === -1) idx = 0;
        const [picked] = productBag.splice(idx, 1);
        return picked;
    }

    function nextFormFromBag(excludeId) {
        const spawnableForms = FORMS.filter((f) => f.id !== 'banana-bunch');
        if (formBag.length === 0) {
            formBag = shuffleArray(spawnableForms);
        }
        let idx = formBag.findIndex((f) => f.id !== excludeId);
        if (idx === -1) idx = 0;
        const [picked] = formBag.splice(idx, 1);
        return picked;
    }

    /**
     * Smart-random pair selection:
     * - Depth 0 (root bunch): 1 random banana form + 1 random food OR 2 distinct forms/foods
     * - Early depth (1): balanced mix of forms and food products
     * - Deeper levels (2+): heavily favors food products from the shuffle-bag
     */
    function pickTwoRandomItems(parentItem, depth) {
        if (depth === 0) {
            // Very first click: showcase 1 random banana form + 1 random food OR 2 random items
            const first = nextFormFromBag(parentItem.id);
            const second = Math.random() < 0.72
                ? nextProductFromBag(parentItem.id)
                : nextFormFromBag(first.id);
            return Math.random() < 0.5 ? [first, second] : [second, first];
        }

        const formChance = depth === 1 ? 0.34 : 0.16;
        const pickOne = (avoidId) => {
            if (Math.random() < formChance) {
                return nextFormFromBag(avoidId);
            }
            return nextProductFromBag(avoidId);
        };

        const itemA = pickOne(parentItem.id);
        const itemB = pickOne(itemA.id);
        return [itemA, itemB];
    }

    function buildNodeElement(item, isRoot, solo) {
        const el = document.createElement('div');
        el.className = 'banana-node';
        if (isRoot) el.classList.add('is-root');
        if (solo) {
            el.classList.add('is-root-solo');
        } else {
            el.classList.add('is-medallion', 'is-popping');
        }
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', `${item.name} — click to branch, double-click to morph`);

        const webpSrc = solo ? item.webp : (item.webpSm || item.webp);

        el.innerHTML = `
            <div class="node-visual">
                <img src="${webpSrc}" alt="${item.name}" draggable="false" decoding="async">
            </div>
            <span class="node-label">${item.name}</span>
            <button type="button" class="node-info-btn" title="View ${item.name} details" aria-label="Details for ${item.name}">i</button>
        `;

        const infoBtn = el.querySelector('.node-info-btn');
        infoBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openInfoCard(el.dataset.nodeId);
        });

        setTimeout(() => el.classList.remove('is-popping'), 520);
        return el;
    }

    function updateNodeVisual(nodeId, newItem) {
        const meta = treeMeta.get(nodeId);
        const physNode = physics.nodes.get(nodeId);
        if (!meta || !physNode) return;

        meta.itemId = newItem.id;
        physNode.mass = newItem.mass || 1.0;

        const el = physNode.el;
        const img = el.querySelector('img');
        const label = el.querySelector('.node-label');
        const infoBtn = el.querySelector('.node-info-btn');

        if (img) {
            img.src = newItem.webpSm || newItem.webp;
            img.alt = newItem.name;
        }
        if (label) label.textContent = newItem.name;
        if (infoBtn) {
            infoBtn.title = `View ${newItem.name} details`;
            infoBtn.setAttribute('aria-label', `Details for ${newItem.name}`);
        }
        el.setAttribute('aria-label', `${newItem.name} — click to branch or morph`);

        el.classList.remove('is-morphing');
        void el.offsetWidth;
        el.classList.add('is-morphing');
        setTimeout(() => el.classList.remove('is-morphing'), 500);

        registerDiscovery(newItem);

        if (activeInfoNodeId === nodeId) {
            populateInfoCard(newItem, nodeId);
        }
    }

    function registerDiscovery(item) {
        if (!item || item.kind !== 'product') return;
        const before = discoveredProductIds.size;
        discoveredProductIds.add(item.id);
        if (discoveredProductIds.size !== before) {
            try {
                sessionStorage.setItem(DISCOVERY_STORAGE_KEY, JSON.stringify(Array.from(discoveredProductIds)));
            } catch (_) {
                // Ignore storage errors
            }
            updateTrackerUI();
            if (discoveredProductIds.size === PRODUCTS.length && !celebratedAll) {
                celebratedAll = true;
                triggerAllDiscoveredCelebration();
            }
        }
    }

    function updateTrackerUI() {
        const count = discoveredProductIds.size;
        const total = PRODUCTS.length;
        if (trackerCountEl) {
            trackerCountEl.textContent = `${count} / ${total}`;
        } else if (trackerText) {
            trackerText.textContent = `${count} / ${total} Foods Discovered`;
        }
        drawerSubEl.textContent = count === total
            ? 'Every single banana creation has been unlocked! ✨'
            : `Click or morph nodes to unlock all ${total} treats (${count} found).`;
        renderCollectionGrid();
    }

    let toastTimer = 0;

    function showToast(message, durationMs = 4200) {
        if (!celebrationToastEl) return;
        celebrationToastEl.textContent = message;
        celebrationToastEl.classList.remove('is-hidden');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            celebrationToastEl.classList.add('is-hidden');
        }, durationMs);
    }

    function triggerAllDiscoveredCelebration() {
        sound.playCelebration();
        fx.confettiShower();
        showToast(`🎉 All ${PRODUCTS.length} Banana Creations Discovered! Keep flinging & playing ✨`, 5400);
    }

    function updateStackFullState(isFull) {
        if (!IS_STACK || !btnDropTwo) return;
        btnDropTwo.disabled = isFull;
        const labelSpan = btnDropTwo.querySelector('span:last-child');
        if (labelSpan) {
            labelSpan.textContent = isFull ? 'Full ✨' : 'Drop 2';
        }
    }

    function enforceNodeCap() {
        if (IS_STACK) return;
        const maxNodes = getMaxActiveNodes();
        while (treeMeta.size > maxNodes) {
            // Find oldest eligible leaf node in Tree Mode
            let candidate = null;
            for (const meta of treeMeta.values()) {
                if (meta.nodeId === physics.rootId) continue;
                if (meta.nodeId === activeInfoNodeId) continue;
                if (meta.childrenIds.length === 0) {
                    candidate = meta;
                    break;
                }
            }
            if (!candidate) break;

            if (candidate.parentId && treeMeta.has(candidate.parentId)) {
                const parentMeta = treeMeta.get(candidate.parentId);
                parentMeta.childrenIds = parentMeta.childrenIds.filter((id) => id !== candidate.nodeId);
                if (parentMeta.childrenIds.length === 0) {
                    const pPhys = physics.nodes.get(parentMeta.nodeId);
                    if (pPhys) pPhys.el.classList.remove('is-expanded');
                }
            }
            physics.removeNode(candidate.nodeId);
            treeMeta.delete(candidate.nodeId);
        }
    }

    function collapseChildren(nodeId) {
        const meta = treeMeta.get(nodeId);
        if (!meta || meta.childrenIds.length === 0) return;

        const queue = [...meta.childrenIds];
        meta.childrenIds = [];
        const phys = physics.nodes.get(nodeId);
        if (phys) phys.el.classList.remove('is-expanded');

        while (queue.length > 0) {
            const cid = queue.shift();
            const cMeta = treeMeta.get(cid);
            if (cMeta) {
                queue.push(...cMeta.childrenIds);
                treeMeta.delete(cid);
            }
            if (activeInfoNodeId === cid) closeInfoCard();
            physics.removeNode(cid);
        }
    }

    function spawnTwoChildren(parentNodeId, charge = 0) {
        const parentMeta = treeMeta.get(parentNodeId);
        const parentPhys = physics.nodes.get(parentNodeId);
        if (!parentMeta || !parentPhys) return;

        if (IS_STACK) {
            const cap = getStackCapacity();
            if (treeMeta.size >= cap) {
                updateStackFullState(true);
                showToast('Screen is full! Hit Reset to clear & play again ✨', 3600);
                fx.burst(parentPhys.x, parentPhys.y, 8, 2.8);
                sound.playBounce(0.75);
                return;
            }
        }

        const parentItem = ALL_ITEMS.get(parentMeta.itemId);
        const [itemLeft, itemRight] = pickTwoRandomItems(parentItem, parentMeta.depth);

        parentPhys.el.classList.add('is-expanded');

        const spawnPair = [
            { item: itemLeft, side: -1 },
            { item: itemRight, side: 1 },
        ];

        const cap = IS_STACK ? getStackCapacity() : Infinity;
        const vxBoost = 1 + charge * 0.95;
        const vyBoost = 1 + charge * 0.65;

        spawnPair.forEach(({ item, side }) => {
            if (IS_STACK && treeMeta.size >= cap) return;

            nodeSeq += 1;
            const childId = `node-${nodeSeq}`;
            const el = buildNodeElement(item, false, false);
            el.dataset.nodeId = childId;
            stageEl.appendChild(el);

            let launchVx = side * (4.2 + Math.random() * 2.8) * vxBoost;
            let launchVy = -(4.8 + Math.random() * 2.6) * vyBoost;

            if (IS_STACK) {
                if (parentPhys.isRoot) {
                    launchVx = side * (3.6 + Math.random() * 2.8) * vxBoost;
                    launchVy = -(2.8 + Math.random() * 2.2) * vyBoost;
                } else {
                    launchVx = side * (2.6 + Math.random() * 2.4) * vxBoost;
                    launchVy = -(6.8 + Math.random() * 2.8) * vyBoost;
                }
            }

            physics.addNode({
                id: childId,
                x: parentPhys.x + side * 14,
                y: parentPhys.y + 10,
                vx: launchVx,
                vy: launchVy,
                mass: item.mass || 1.0,
                isRoot: false,
                solo: false,
                parentId: parentNodeId,
                sideBias: side,
                depth: parentMeta.depth + 1,
                el,
            });

            treeMeta.set(childId, {
                nodeId: childId,
                itemId: item.id,
                parentId: parentNodeId,
                childrenIds: [],
                depth: parentMeta.depth + 1,
            });
            parentMeta.childrenIds.push(childId);
            registerDiscovery(item);
        });

        enforceNodeCap();
        fx.burst(parentPhys.x, parentPhys.y, 18 + Math.round(charge * 22), 5.2 + charge * 3.2);
        if (charge > 0.08) {
            sound.playBlast(charge);
        } else {
            sound.playBloom();
        }

        if (IS_STACK && treeMeta.size >= cap) {
            updateStackFullState(true);
            showToast('Screen is packed full! Hit Reset to start fresh ✨', 4200);
        }
    }

    function morphNodeToNext(nodeId) {
        const meta = treeMeta.get(nodeId);
        const physNode = physics.nodes.get(nodeId);
        if (!meta || !physNode || physNode.isRoot) return;

        const nextFood = nextProductFromBag(meta.itemId);
        updateNodeVisual(nodeId, nextFood);
        fx.burst(physNode.x, physNode.y, 14, 4.4);
        sound.playMorph();

        // Give it a cute upward hop
        if (!physNode.pinned) {
            physNode.oldY = physNode.y + 4.5;
        }
    }

    function handleNodeClick(nodeId, charge = 0) {
        const meta = treeMeta.get(nodeId);
        const physNode = physics.nodes.get(nodeId);
        if (!meta || !physNode) return;

        // Stage 1 -> Stage 2 transition on very first click
        if (!hasBloomed && physNode.isRoot) {
            hasBloomed = true;
            document.body.classList.add('has-bloomed');
            tapHintEl.classList.add('is-gone');
            hudBottomEl.classList.remove('is-hidden');

            physNode.el.classList.remove('is-root-solo');
            physNode.el.classList.add('is-medallion', 'is-popping');
            if (physNode.imgEl) physNode.imgEl.style.transform = '';
            physics.setRootBloomed();
            setTimeout(() => physNode.el.classList.remove('is-popping'), 520);

            spawnTwoChildren(nodeId, charge);
            return;
        }

        // In Stack Mode, clicking any node (top bunch or stacked item) drops 2 more items
        if (IS_STACK) {
            spawnTwoChildren(nodeId, charge);
            return;
        }

        const item = ALL_ITEMS.get(meta.itemId);

        // If node is already expanded in Tree Mode:
        if (meta.childrenIds.length > 0) {
            if (charge > 0.12 || (item && item.kind === 'product')) {
                // Holding/charging or clicking an expanded food product morphs it
                morphNodeToNext(nodeId);
            } else {
                // Quick-clicking an expanded banana form collapses its branch gently
                collapseChildren(nodeId);
                sound.playBounce(0.5);
            }
            return;
        }

        // Otherwise spawn 2 random children!
        spawnTwoChildren(nodeId, charge);
    }

    function handleNodeDoubleClick(nodeId) {
        morphNodeToNext(nodeId);
    }

    function populateInfoCard(item, nodeId) {
        infoImgEl.src = item.webp;
        infoImgEl.alt = item.name;
        infoCategoryEl.textContent = item.category;
        infoTitleEl.textContent = item.name;
        infoTaglineEl.textContent = item.tagline;
        infoDescEl.textContent = item.description;
        infoPrepEl.textContent = item.prepNote;

        const isRoot = nodeId && physics.rootId === nodeId;
        btnMorphNext.style.display = nodeId && !isRoot ? 'inline-flex' : 'none';
    }

    function openInfoCard(nodeId) {
        const meta = treeMeta.get(nodeId);
        if (!meta) return;
        const item = ALL_ITEMS.get(meta.itemId);
        if (!item) return;

        activeInfoNodeId = nodeId;
        populateInfoCard(item, nodeId);
        infoCardEl.classList.remove('is-hidden');
        infoCardEl.setAttribute('aria-hidden', 'false');
    }

    function openInfoCardForProduct(item) {
        activeInfoNodeId = null;
        populateInfoCard(item, null);
        infoCardEl.classList.remove('is-hidden');
        infoCardEl.setAttribute('aria-hidden', 'false');
    }

    function closeInfoCard() {
        activeInfoNodeId = null;
        infoCardEl.classList.add('is-hidden');
        infoCardEl.setAttribute('aria-hidden', 'true');
    }

    function renderCollectionGrid() {
        collectionGridEl.innerHTML = '';
        PRODUCTS.forEach((product) => {
            const unlocked = discoveredProductIds.has(product.id);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `pantry-slot ${unlocked ? '' : 'is-locked'}`;
            btn.disabled = !unlocked;
            btn.innerHTML = `
                <img src="${product.webpSm || product.webp}" alt="${unlocked ? product.name : 'Undiscovered banana treat'}" loading="lazy" decoding="async">
                <span class="pantry-slot-name">${unlocked ? product.name : '???'}</span>
            `;
            if (unlocked) {
                btn.addEventListener('click', () => {
                    closeDrawer();
                    openInfoCardForProduct(product);
                });
            }
            collectionGridEl.appendChild(btn);
        });
    }

    function openDrawer() {
        renderCollectionGrid();
        drawerBackdropEl.classList.remove('is-hidden');
        drawerBackdropEl.setAttribute('aria-hidden', 'false');
        trackerBtn.setAttribute('aria-expanded', 'true');
    }

    function closeDrawer() {
        drawerBackdropEl.classList.add('is-hidden');
        drawerBackdropEl.setAttribute('aria-hidden', 'true');
        trackerBtn.setAttribute('aria-expanded', 'false');
    }

    function initRootNode() {
        const rootItem = ALL_ITEMS.get('banana-bunch') || FORMS[0];
        if (!rootItem) return;

        nodeSeq = 1;
        const rootId = 'node-1';
        const el = buildNodeElement(rootItem, true, true);
        el.dataset.nodeId = rootId;
        stageEl.appendChild(el);

        const anchor = physics.getRootAnchor(true);
        physics.addNode({
            id: rootId,
            x: anchor.x,
            y: anchor.y,
            anchorX: anchor.x,
            anchorY: anchor.y,
            mass: rootItem.mass || 1.45,
            isRoot: true,
            solo: true,
            parentId: null,
            depth: 0,
            el,
        });

        treeMeta.set(rootId, {
            nodeId: rootId,
            itemId: rootItem.id,
            parentId: null,
            childrenIds: [],
            depth: 0,
        });
    }

    function resetExperience() {
        closeInfoCard();
        closeDrawer();
        physics.clearChildren();

        const rootId = physics.rootId;
        const rootMeta = treeMeta.get(rootId);
        treeMeta.clear();

        if (rootMeta) {
            rootMeta.childrenIds = [];
            treeMeta.set(rootId, rootMeta);
        }

        const rootPhys = physics.nodes.get(rootId);
        if (rootPhys) {
            rootPhys.el.classList.remove('is-medallion', 'is-expanded');
            rootPhys.el.classList.add('is-root-solo');
        }
        physics.resetRootSolo();

        hasBloomed = false;
        document.body.classList.remove('has-bloomed');
        tapHintEl.classList.remove('is-gone');
        hudBottomEl.classList.add('is-hidden');
        updateStackFullState(false);
        if (celebrationToastEl) celebrationToastEl.classList.add('is-hidden');

        if (physics.zeroG) {
            physics.setZeroG(false);
            btnGravity.setAttribute('aria-pressed', 'false');
            gravityLabel.textContent = 'Zero-G';
            gravityIcon.textContent = '🪽';
        }
    }

    function preloadRemainingAssets() {
        const startPreload = () => {
            const items = Array.from(ALL_ITEMS.values()).filter((item) => item.id !== 'banana-bunch');
            let idx = 0;

            const loadNextBatch = () => {
                const end = Math.min(idx + 5, items.length);
                for (; idx < end; idx++) {
                    const item = items[idx];
                    const img = new Image();
                    img.decoding = 'async';
                    img.src = item.webpSm || item.webp;
                }
                if (idx < items.length) {
                    setTimeout(loadNextBatch, 120);
                }
            };
            loadNextBatch();
        };
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(startPreload, { timeout: 1200 });
        } else {
            setTimeout(startPreload, 350);
        }
    }

    // Initialize Physics Engine
    const physics = new BananaPhysics({
        stageEl,
        edgeLayerEl,
        mode: APP_MODE,
        onSparkle: (x, y, count) => fx.burst(x, y, count, 2.2),
        onBounce: (intensity) => sound.playBounce(intensity),
        onChargeTick: (charge, node) => {
            sound.playGearTick(charge);
            if (charge > 0.25) {
                fx.burst(node.x, node.y, 2, 2.4 + charge * 2);
            }
        },
        onNodeClick: handleNodeClick,
        onNodeDoubleClick: handleNodeDoubleClick,
        onNodeContext: openInfoCard,
    });

    // Wire HUD Controls
    if (btnDropTwo) {
        btnDropTwo.addEventListener('click', () => {
            if (physics.rootId) {
                spawnTwoChildren(physics.rootId);
            }
        });
    }

    btnShake.addEventListener('click', () => {
        physics.shake();
        fx.burst(window.innerWidth * 0.5, window.innerHeight * 0.3, 12, 4.2);
    });

    btnGravity.addEventListener('click', () => {
        const nextZeroG = !physics.zeroG;
        physics.setZeroG(nextZeroG);
        btnGravity.setAttribute('aria-pressed', String(nextZeroG));
        gravityLabel.textContent = nextZeroG ? 'Gravity' : 'Zero-G';
        gravityIcon.textContent = nextZeroG ? '🍎' : '🪽';
        sound.playMorph();
    });

    btnSound.addEventListener('click', () => {
        sound.enabled = !sound.enabled;
        btnSound.setAttribute('aria-pressed', String(sound.enabled));
        soundIcon.textContent = sound.enabled ? '🔔' : '🔕';
        if (sound.enabled) sound.playBloom();
    });

    btnReset.addEventListener('click', () => {
        resetExperience();
        sound.playBounce(0.6);
    });

    btnMorphNext.addEventListener('click', () => {
        if (activeInfoNodeId) {
            morphNodeToNext(activeInfoNodeId);
        }
    });

    function applyThemeState(themeId, scheme) {
        const validTheme = THEME_MAP.has(themeId) ? themeId : 'strawberry-milkshake';
        const validScheme = scheme === 'dark' ? 'dark' : 'light';

        document.documentElement.dataset.theme = validTheme;
        document.documentElement.dataset.scheme = validScheme;

        const themeObj = THEME_MAP.get(validTheme);
        if (themeObj && metaThemeColorEl) {
            metaThemeColorEl.setAttribute('content', validScheme === 'dark' ? themeObj.darkMeta : themeObj.lightMeta);
        }

        if (schemeIconEl) {
            schemeIconEl.textContent = validScheme === 'dark' ? '🌙' : '☀️';
        }
        if (btnSchemeLight) btnSchemeLight.classList.toggle('is-active', validScheme === 'light');
        if (btnSchemeDark) btnSchemeDark.classList.toggle('is-active', validScheme === 'dark');

        if (themeGridEl) {
            themeGridEl.querySelectorAll('.theme-swatch-card').forEach((card) => {
                card.classList.toggle('is-selected', card.dataset.themeId === validTheme);
            });
        }

        try {
            localStorage.setItem(THEME_STORAGE_KEY, validTheme);
            localStorage.setItem(SCHEME_STORAGE_KEY, validScheme);
        } catch (_) {
            // Ignore storage errors
        }
    }

    function openThemePopover() {
        if (!themePopoverEl) return;
        themePopoverEl.classList.remove('is-hidden');
        themePopoverEl.setAttribute('aria-hidden', 'false');
        if (btnThemePicker) btnThemePicker.setAttribute('aria-expanded', 'true');
    }

    function closeThemePopover() {
        if (!themePopoverEl) return;
        themePopoverEl.classList.add('is-hidden');
        themePopoverEl.setAttribute('aria-hidden', 'true');
        if (btnThemePicker) btnThemePicker.setAttribute('aria-expanded', 'false');
    }

    if (btnSchemeToggle) {
        btnSchemeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.dataset.theme || 'strawberry-milkshake';
            const nextScheme = document.documentElement.dataset.scheme === 'dark' ? 'light' : 'dark';
            applyThemeState(currentTheme, nextScheme);
            sound.playMorph();
        });
    }

    if (btnThemePicker) {
        btnThemePicker.addEventListener('click', (e) => {
            e.stopPropagation();
            const isHidden = themePopoverEl.classList.contains('is-hidden');
            if (isHidden) {
                openThemePopover();
            } else {
                closeThemePopover();
            }
        });
    }

    if (themePopoverCloseBtn) {
        themePopoverCloseBtn.addEventListener('click', closeThemePopover);
    }

    if (btnSchemeLight) {
        btnSchemeLight.addEventListener('click', () => {
            applyThemeState(document.documentElement.dataset.theme, 'light');
            sound.playBloom();
        });
    }

    if (btnSchemeDark) {
        btnSchemeDark.addEventListener('click', () => {
            applyThemeState(document.documentElement.dataset.theme, 'dark');
            sound.playBloom();
        });
    }

    if (themeGridEl) {
        themeGridEl.addEventListener('click', (e) => {
            const card = e.target.closest('.theme-swatch-card');
            if (!card) return;
            const currentScheme = document.documentElement.dataset.scheme || 'light';
            applyThemeState(card.dataset.themeId, currentScheme);
            sound.playBloom();
        });
    }

    document.addEventListener('click', (e) => {
        if (!themePopoverEl || themePopoverEl.classList.contains('is-hidden')) return;
        if (!themePopoverEl.contains(e.target) && !e.target.closest('.theme-controls')) {
            closeThemePopover();
        }
    });

    infoCloseBtn.addEventListener('click', closeInfoCard);
    trackerBtn.addEventListener('click', openDrawer);
    drawerCloseBtn.addEventListener('click', closeDrawer);
    drawerBackdropEl.addEventListener('click', (e) => {
        if (e.target === drawerBackdropEl) closeDrawer();
    });

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeInfoCard();
            closeDrawer();
            closeThemePopover();
        }
    });

    // Boot
    applyThemeState(
        document.documentElement.dataset.theme || 'strawberry-milkshake',
        document.documentElement.dataset.scheme || 'light'
    );
    initRootNode();
    updateTrackerUI();
    physics.start();
    preloadRemainingAssets();
})();
