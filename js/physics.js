/**
 * Banana Bloom — Lightweight 2D Verlet & Spring-Gravity Tree Physics Engine
 * Zero external dependencies, GPU-transformed DOM nodes + live SVG Bezier ribbons.
 */
(function (global) {
    'use strict';

    class BananaPhysics {
        constructor(options) {
            this.stageEl = options.stageEl;
            this.edgeLayerEl = options.edgeLayerEl;
            this.mode = options.mode === 'stack' ? 'stack' : 'tree';
            this.onSparkle = options.onSparkle || function () {};
            this.onBounce = options.onBounce || function () {};
            this.onChargeTick = options.onChargeTick || function () {};
            this.onNodeClick = options.onNodeClick || function () {};
            this.onNodeDoubleClick = options.onNodeDoubleClick || function () {};
            this.onNodeContext = options.onNodeContext || function () {};

            this.nodes = new Map();
            this._nodeList = [];
            this.edges = new Map(); // key: `${parentId}->${childId}`
            this.rootId = null;

            this.zeroG = false;
            this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            this.running = false;
            this.paused = false;
            this.rafId = 0;
            this.lastTime = 0;

            this.vw = window.innerWidth;
            this.vh = window.innerHeight;
            this.shelfPadBottom = this._computeFloorPad();

            this.dragState = null;
            this.lastClickInfo = { id: null, time: 0 };
            this.lastBounceSound = 0;

            this._boundTick = this._tick.bind(this);
            this._onResize = this._handleResize.bind(this);
            this._onPointerMove = this._handlePointerMove.bind(this);
            this._onPointerUp = this._handlePointerUp.bind(this);
            this._onVisibility = this._handleVisibility.bind(this);

            window.addEventListener('resize', this._onResize, { passive: true });
            window.addEventListener('pointermove', this._onPointerMove, { passive: false });
            window.addEventListener('pointerup', this._onPointerUp);
            window.addEventListener('pointercancel', this._onPointerUp);
            document.addEventListener('visibilitychange', this._onVisibility);
        }

        _computeFloorPad() {
            if (this.mode !== 'stack') return this.vw <= 640 ? 74 : 86;
            const shelfEl = document.querySelector('.ground-shelf');
            if (shelfEl) {
                const rect = shelfEl.getBoundingClientRect();
                if (rect.top > 100 && rect.top <= this.vh) {
                    return Math.max(64, this.vh - rect.top + 2);
                }
            }
            return this.vw <= 640 ? 78 : 94;
        }

        _handleVisibility() {
            if (!this.running) return;
            if (document.hidden) {
                this.paused = true;
                if (this.rafId) {
                    cancelAnimationFrame(this.rafId);
                    this.rafId = 0;
                }
            } else if (this.paused) {
                this.paused = false;
                this.lastTime = performance.now();
                this.rafId = requestAnimationFrame(this._boundTick);
            }
        }

        start() {
            if (this.running) return;
            this.running = true;
            this.lastTime = performance.now();
            this.rafId = requestAnimationFrame(this._boundTick);
        }

        setZeroG(enabled) {
            this.zeroG = Boolean(enabled);
            if (this.zeroG) {
                for (const node of this.nodes.values()) {
                    if (!node.pinned) {
                        // Lift resting or hanging items into weightless mid-air drift
                        const liftY = 3.4 + Math.random() * 4.2;
                        const driftX = (Math.random() - 0.5) * 3.2;
                        node.oldY = node.y + liftY;
                        node.oldX = node.x - driftX;
                    }
                }
            }
        }

        getNodeRadius(isRoot, solo) {
            const w = this.vw;
            if (solo && isRoot) {
                return Math.min(98, Math.max(62, w * 0.095));
            }
            const base = w <= 640 ? 36 : Math.min(57, Math.max(41, w * 0.055));
            return isRoot ? base * 1.16 : base;
        }

        getRootAnchor(solo) {
            if (solo) {
                return { x: this.vw * 0.5, y: this.vh * 0.48 };
            }
            const minTop = this.vw <= 640 ? 78 : 88;
            const topY = Math.max(minTop, Math.min(134, this.vh * 0.15));
            return { x: this.vw * 0.5, y: topY };
        }

        addNode(nodeConfig) {
            const isRoot = Boolean(nodeConfig.isRoot);
            const solo = Boolean(nodeConfig.solo);
            const radius = this.getNodeRadius(isRoot, solo);

            const node = {
                id: nodeConfig.id,
                x: nodeConfig.x,
                y: nodeConfig.y,
                oldX: nodeConfig.x - (nodeConfig.vx || 0),
                oldY: nodeConfig.y - (nodeConfig.vy || 0),
                anchorX: nodeConfig.anchorX ?? nodeConfig.x,
                anchorY: nodeConfig.anchorY ?? nodeConfig.y,
                radius: radius,
                mass: nodeConfig.mass || 1.0,
                pinned: isRoot,
                isRoot: isRoot,
                solo: solo,
                parentId: nodeConfig.parentId || null,
                restLen: nodeConfig.restLen || this._computeRestLength(nodeConfig.depth || 1),
                sideBias: nodeConfig.sideBias || 0, // -1 left, +1 right
                depth: nodeConfig.depth || 0,
                el: nodeConfig.el,
                visualEl: nodeConfig.el.querySelector('.node-visual'),
                imgEl: nodeConfig.el.querySelector('img'),
                tiltAngle: 0,
                floatPhase: Math.random() * Math.PI * 2,
                createdAt: performance.now(),
                lastTx: NaN,
                lastTy: NaN,
                lastTilt: NaN,
            };

            if (isRoot) {
                this.rootId = node.id;
            }

            this.nodes.set(node.id, node);
            this._nodeList = Array.from(this.nodes.values());
            this._attachNodeEvents(node);
            this._applyTransform(node);

            if (this.mode === 'tree' && node.parentId && this.nodes.has(node.parentId)) {
                this._createEdge(node.parentId, node.id);
            }

            return node;
        }

        _computeRestLength(depth) {
            const minDim = Math.min(this.vw, this.vh);
            const base = this.vw <= 640 ? 105 : Math.max(122, Math.min(168, minDim * 0.21));
            return Math.max(88, base - Math.min(depth, 4) * 10);
        }

        setRootBloomed() {
            if (!this.rootId || !this.nodes.has(this.rootId)) return;
            const root = this.nodes.get(this.rootId);
            root.solo = false;
            root.radius = this.getNodeRadius(true, false);
            const anchor = this.getRootAnchor(false);
            root.anchorX = anchor.x;
            root.anchorY = anchor.y;
        }

        resetRootSolo() {
            if (!this.rootId || !this.nodes.has(this.rootId)) return;
            const root = this.nodes.get(this.rootId);
            root.solo = true;
            root.radius = this.getNodeRadius(true, true);
            const anchor = this.getRootAnchor(true);
            root.anchorX = anchor.x;
            root.anchorY = anchor.y;
            root.x = anchor.x;
            root.y = anchor.y;
            root.oldX = anchor.x;
            root.oldY = anchor.y;
            this._applyTransform(root);
        }

        removeNode(nodeId) {
            const node = this.nodes.get(nodeId);
            if (!node) return;

            for (const [key, edge] of this.edges.entries()) {
                if (edge.parentId === nodeId || edge.childId === nodeId) {
                    edge.pathEl.remove();
                    this.edges.delete(key);
                }
            }

            node.el.remove();
            this.nodes.delete(nodeId);
            this._nodeList = Array.from(this.nodes.values());
        }

        clearChildren() {
            for (const id of Array.from(this.nodes.keys())) {
                if (id !== this.rootId) {
                    this.removeNode(id);
                }
            }
            this._nodeList = Array.from(this.nodes.values());
        }

        shake() {
            let count = 0;
            for (const node of this.nodes.values()) {
                if (node.pinned) continue;
                const kickX = (Math.random() - 0.5) * 18;
                const kickY = -(7 + Math.random() * 9);
                node.oldX = node.x - kickX;
                node.oldY = node.y - kickY;
                count++;
            }
            if (count > 0) {
                this.onBounce(0.9);
            }
        }

        _createEdge(parentId, childId) {
            const key = `${parentId}->${childId}`;
            if (this.edges.has(key)) return;

            const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            pathEl.setAttribute('class', 'tree-edge is-entering');
            this.edgeLayerEl.appendChild(pathEl);

            setTimeout(() => {
                pathEl.classList.remove('is-entering');
            }, 600);

            this.edges.set(key, { parentId, childId, pathEl, lastD: '' });
        }

        _attachNodeEvents(node) {
            const el = node.el;

            el.addEventListener('pointerdown', (e) => {
                if (e.target.closest('.node-info-btn')) return;
                if (e.button === 2) return; // right-click reserved for info

                e.preventDefault();
                el.setPointerCapture(e.pointerId);
                el.classList.add('is-dragging');

                this.dragState = {
                    nodeId: node.id,
                    pointerId: e.pointerId,
                    startX: e.clientX,
                    startY: e.clientY,
                    offsetX: node.x - e.clientX,
                    offsetY: node.y - e.clientY,
                    prevX: e.clientX,
                    prevY: e.clientY,
                    vx: 0,
                    vy: 0,
                    moved: 0,
                    downTime: performance.now(),
                    lastSparkle: 0,
                    charging: false,
                    charge: 0,
                    lastGearTick: 0,
                };
            });

            // Solo root subtle 3D mouse-follow tilt
            el.addEventListener('pointermove', (e) => {
                if (!node.solo || this.reducedMotion || this.dragState) return;
                const rect = el.getBoundingClientRect();
                const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
                const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
                if (node.imgEl) {
                    node.imgEl.style.transform = `perspective(650px) rotateY(${nx * 14}deg) rotateX(${-ny * 12}deg) scale(1.06)`;
                }
            });

            el.addEventListener('pointerleave', () => {
                if (node.solo && node.imgEl) {
                    node.imgEl.style.transform = '';
                }
            });

            el.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                this.onNodeContext(node.id);
            });

            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.onNodeClick(node.id);
                } else if (e.key === 'i' || e.key === 'I') {
                    e.preventDefault();
                    this.onNodeContext(node.id);
                }
            });
        }

        _handlePointerMove(e) {
            if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
            const node = this.nodes.get(this.dragState.nodeId);
            if (!node) return;

            const dx = e.clientX - this.dragState.prevX;
            const dy = e.clientY - this.dragState.prevY;
            this.dragState.moved += Math.hypot(dx, dy);

            if (this.dragState.moved >= 10) {
                if (this.dragState.charging) {
                    this.dragState.charging = false;
                    this.dragState.charge = 0;
                    node.el.classList.remove('is-charging');
                    if (node.visualEl) node.visualEl.style.transform = '';
                }

                const targetX = e.clientX + this.dragState.offsetX;
                const targetY = e.clientY + this.dragState.offsetY;

                this.dragState.vx = this.dragState.vx * 0.45 + (targetX - node.x) * 0.55;
                this.dragState.vy = this.dragState.vy * 0.45 + (targetY - node.y) * 0.55;

                node.x = targetX;
                node.y = targetY;
                node.oldX = targetX;
                node.oldY = targetY;

                const now = performance.now();
                if (now - this.dragState.lastSparkle > 34) {
                    this.dragState.lastSparkle = now;
                    this.onSparkle(node.x, node.y, 2);
                }
            }

            this.dragState.prevX = e.clientX;
            this.dragState.prevY = e.clientY;
        }

        _handlePointerUp(e) {
            if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
            const drag = this.dragState;
            this.dragState = null;

            const node = this.nodes.get(drag.nodeId);
            if (!node) return;

            node.el.classList.remove('is-dragging', 'is-charging');
            if (node.visualEl) node.visualEl.style.transform = '';
            try {
                node.el.releasePointerCapture(e.pointerId);
            } catch (_) {
                // Ignore if already released
            }

            const elapsed = performance.now() - drag.downTime;
            if (drag.moved < 10 && drag.charging) {
                this.onNodeClick(node.id, drag.charge || 0.15);
                return;
            }
            if (drag.moved < 10 && elapsed < 360) {
                const now = performance.now();
                const isDouble = this.lastClickInfo.id === node.id && (now - this.lastClickInfo.time) < 310;
                this.lastClickInfo = { id: node.id, time: now };

                if (isDouble && !node.isRoot) {
                    this.onNodeDoubleClick(node.id);
                } else {
                    this.onNodeClick(node.id, 0);
                }
                return;
            }

            // Inject fling momentum on release (clamped for control)
            if (!node.pinned) {
                const maxSpeed = 24;
                const flingX = Math.max(-maxSpeed, Math.min(maxSpeed, drag.vx));
                const flingY = Math.max(-maxSpeed, Math.min(maxSpeed, drag.vy));
                node.oldX = node.x - flingX;
                node.oldY = node.y - flingY;
            } else {
                // Root gently rebounds toward anchor after drag
                node.oldX = node.x;
                node.oldY = node.y;
            }
        }

        _handleResize() {
            this.vw = window.innerWidth;
            this.vh = window.innerHeight;
            this.shelfPadBottom = this._computeFloorPad();

            for (const node of this._nodeList) {
                node.radius = this.getNodeRadius(node.isRoot, node.solo);
                if (node.isRoot) {
                    const anchor = this.getRootAnchor(node.solo);
                    node.anchorX = anchor.x;
                    node.anchorY = anchor.y;
                } else {
                    node.restLen = this._computeRestLength(node.depth);
                }
            }
        }

        _tick(now) {
            if (!this.running || this.paused) return;
            const rawDt = (now - this.lastTime) / 1000;
            this.lastTime = now;
            const dt = Math.max(0.008, Math.min(0.024, rawDt));
            const dtRatio = dt / 0.016667;

            this._updateCharge(now);
            this._integrate(dtRatio, now);
            this._solveConstraints();
            this._renderFrame();

            this.rafId = requestAnimationFrame(this._boundTick);
        }

        _updateCharge(now) {
            const drag = this.dragState;
            if (!drag || drag.moved >= 10) return;

            const elapsed = now - drag.downTime;
            if (elapsed <= 140) return;

            const node = this.nodes.get(drag.nodeId);
            if (!node) return;

            if (!drag.charging) {
                drag.charging = true;
                node.el.classList.add('is-charging');
            }

            const charge = Math.min(1, (elapsed - 140) / 1100);
            drag.charge = charge;

            const scale = 1 + charge * 0.85;
            const tremble = this.reducedMotion ? 0 : charge * 3.2;
            const sx = Math.sin(now * 0.065) * tremble;
            const sy = Math.cos(now * 0.085) * tremble * 0.8;
            if (node.visualEl) {
                node.visualEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
            }

            const tickInterval = 115 - charge * 72;
            if (now - drag.lastGearTick >= tickInterval) {
                drag.lastGearTick = now;
                this.onChargeTick(charge, node);
            }
        }

        _integrate(dtRatio, now) {
            const isStack = this.mode === 'stack';
            const damping = this.zeroG ? 0.991 : (isStack ? 0.985 : 0.982);
            const gravity = this.zeroG
                ? 0
                : (this.reducedMotion ? 0.18 : (isStack ? 0.48 : 0.34));

            for (const node of this.nodes.values()) {
                const isBeingDragged = this.dragState && this.dragState.nodeId === node.id && this.dragState.moved >= 10;
                if (isBeingDragged) continue;

                if (node.pinned) {
                    // Smooth spring glide to anchor (makes Stage 1 -> Stage 2 rise silky smooth)
                    node.x += (node.anchorX - node.x) * 0.14 * dtRatio;
                    node.y += (node.anchorY - node.y) * 0.14 * dtRatio;
                    node.oldX = node.x;
                    node.oldY = node.y;
                    continue;
                }

                const vx = (node.x - node.oldX) * damping;
                const vy = (node.y - node.oldY) * damping;

                node.oldX = node.x;
                node.oldY = node.y;

                // Subtle zero-G organic currents or tree side-branch opening breeze
                let fx = isStack ? 0 : node.sideBias * 0.045;
                let fy = gravity * node.mass;

                if (this.zeroG) {
                    const phase = now * 0.0015 + node.floatPhase;
                    const waveScale = this.reducedMotion ? 0.35 : 1;
                    fx += Math.cos(phase) * 0.042 * waveScale;
                    fy += Math.sin(phase * 1.25) * 0.042 * waveScale;

                    // Gentle mid-screen suspension so zero-G items float around rather than clinging to floor/ceiling
                    if (node.y > this.vh * 0.68) fy -= 0.032;
                    else if (node.y < this.vh * 0.24) fy += 0.022;
                }

                node.x += vx + fx * dtRatio * dtRatio;
                node.y += vy + fy * dtRatio * dtRatio;
            }
        }

        _solveConstraints() {
            const isStack = this.mode === 'stack';
            const iterations = isStack ? 5 : 4;
            const padSide = this.vw <= 640 ? 10 : 16;
            const padTop = this.vw <= 640 ? 62 : 74;
            const padBottom = this.shelfPadBottom;
            const list = this._nodeList;

            for (let iter = 0; iter < iterations; iter++) {
                // 1. Parent-child elastic spring tethers (Tree mode only)
                if (!isStack) {
                    for (let i = 0; i < list.length; i++) {
                        const node = list[i];
                        if (!node.parentId) continue;
                        const parent = this.nodes.get(node.parentId);
                        if (!parent) continue;

                        const dx = node.x - parent.x;
                        const dy = node.y - parent.y;
                        const dist = Math.hypot(dx, dy) || 0.001;

                        // Elastic string: pulls when stretched beyond restLen, gentle minimum spacing when too close
                        if (dist > node.restLen) {
                            const diff = (dist - node.restLen) / dist;
                            const stiffness = 0.22;
                            const pullX = dx * diff * stiffness;
                            const pullY = dy * diff * stiffness;

                            if (parent.pinned) {
                                node.x -= pullX;
                                node.y -= pullY;
                            } else {
                                node.x -= pullX * 0.72;
                                node.y -= pullY * 0.72;
                                parent.x += pullX * 0.28;
                                parent.y += pullY * 0.28;
                            }
                        } else if (dist < node.radius + parent.radius + 14) {
                            const minDist = node.radius + parent.radius + 14;
                            const push = (minDist - dist) / dist * 0.16;
                            node.x += dx * push;
                            node.y += dy * push;
                        }
                    }
                }

                // 2. Soft node-to-node collision repulsion
                const spacingPad = isStack ? -4 : 10;
                const softness = isStack ? 0.56 : 0.42;

                for (let i = 0; i < list.length; i++) {
                    const a = list[i];
                    for (let j = i + 1; j < list.length; j++) {
                        const b = list[j];
                        const minDist = a.radius + b.radius + spacingPad;
                        const dx = b.x - a.x;
                        if (Math.abs(dx) >= minDist) continue;
                        const dy = b.y - a.y;
                        if (Math.abs(dy) >= minDist) continue;
                        const dist = Math.hypot(dx, dy) || 0.001;

                        if (dist < minDist) {
                            const overlap = (minDist - dist) / dist;
                            const totalMass = a.mass + b.mass;
                            const weightA = b.mass / totalMass;
                            const weightB = a.mass / totalMass;

                            const moveX = dx * overlap * softness;
                            const moveY = dy * overlap * softness;

                            if (!a.pinned) {
                                a.x -= moveX * weightA;
                                a.y -= moveY * weightA;
                            }
                            if (!b.pinned) {
                                b.x += moveX * weightB;
                                b.y += moveY * weightB;
                            }
                        }
                    }
                }

                // 3. Viewport boundary walls & soft bounce
                const bounceRestitution = this.zeroG ? 0.85 : (isStack ? 0.36 : 0.45);
                for (const node of list) {
                    if (node.pinned) continue;
                    const minX = padSide + node.radius;
                    const maxX = this.vw - padSide - node.radius;
                    const minY = padTop + node.radius;
                    const maxY = this.vh - padBottom - node.radius;

                    if (node.x < minX) {
                        const vx = node.x - node.oldX;
                        node.x = minX;
                        node.oldX = node.x + vx * bounceRestitution;
                    } else if (node.x > maxX) {
                        const vx = node.x - node.oldX;
                        node.x = maxX;
                        node.oldX = node.x + vx * bounceRestitution;
                    }

                    if (node.y < minY) {
                        const vy = node.y - node.oldY;
                        node.y = minY;
                        node.oldY = node.y + vy * bounceRestitution;
                    } else if (node.y > maxY) {
                        const vy = node.y - node.oldY;
                        node.y = maxY;
                        node.oldY = node.y + vy * bounceRestitution;
                        if (isStack && !this.zeroG) {
                            const vxFloor = (node.x - node.oldX) * 0.86;
                            node.oldX = node.x - vxFloor;
                        }
                        if (iter === iterations - 1 && Math.abs(vy) > 4.2) {
                            this._triggerBounceSound(Math.min(1, Math.abs(vy) / 14));
                        }
                    }
                }
            }
        }

        _triggerBounceSound(intensity) {
            const now = performance.now();
            if (now - this.lastBounceSound > 130) {
                this.lastBounceSound = now;
                this.onBounce(intensity);
            }
        }

        _applyTransform(node) {
            const halfSize = node.radius;
            const vx = node.x - node.oldX;
            const targetTilt = node.pinned || this.reducedMotion ? 0 : Math.max(-12, Math.min(12, vx * 1.4));
            node.tiltAngle += (targetTilt - node.tiltAngle) * 0.18;

            const tx = node.x - halfSize;
            const ty = node.y - halfSize;
            const tilt = Math.abs(node.tiltAngle) < 0.08 ? 0 : node.tiltAngle;

            if (
                Math.abs(tx - node.lastTx) < 0.12 &&
                Math.abs(ty - node.lastTy) < 0.12 &&
                Math.abs(tilt - node.lastTilt) < 0.15
            ) {
                return;
            }

            node.lastTx = tx;
            node.lastTy = ty;
            node.lastTilt = tilt;

            node.el.style.transform = tilt === 0
                ? `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`
                : `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
        }

        _renderFrame() {
            const list = this._nodeList;
            for (let i = 0; i < list.length; i++) {
                this._applyTransform(list[i]);
            }

            for (const edge of this.edges.values()) {
                const parent = this.nodes.get(edge.parentId);
                const child = this.nodes.get(edge.childId);
                if (!parent || !child) continue;

                const px = parent.x;
                const py = parent.y;
                const cx = child.x;
                const cy = child.y;

                const dy = Math.max(40, Math.abs(cy - py) * 0.58);
                const c1y = py + dy;
                const c2y = cy - dy * 0.85;

                const d = `M${px.toFixed(1)} ${py.toFixed(1)}C${px.toFixed(1)} ${c1y.toFixed(1)},${cx.toFixed(1)} ${c2y.toFixed(1)},${cx.toFixed(1)} ${cy.toFixed(1)}`;
                if (d !== edge.lastD) {
                    edge.lastD = d;
                    edge.pathEl.setAttribute('d', d);
                }
            }
        }
    }

    global.BananaPhysics = BananaPhysics;
})(window);
