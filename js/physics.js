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
            this.onSparkle = options.onSparkle || function () {};
            this.onBounce = options.onBounce || function () {};
            this.onNodeClick = options.onNodeClick || function () {};
            this.onNodeDoubleClick = options.onNodeDoubleClick || function () {};
            this.onNodeContext = options.onNodeContext || function () {};

            this.nodes = new Map();
            this.edges = new Map(); // key: `${parentId}->${childId}`
            this.rootId = null;

            this.zeroG = false;
            this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            this.running = false;
            this.lastTime = 0;

            this.vw = window.innerWidth;
            this.vh = window.innerHeight;

            this.dragState = null;
            this.lastClickInfo = { id: null, time: 0 };
            this.lastBounceSound = 0;

            this._boundTick = this._tick.bind(this);
            this._onResize = this._handleResize.bind(this);
            this._onPointerMove = this._handlePointerMove.bind(this);
            this._onPointerUp = this._handlePointerUp.bind(this);

            window.addEventListener('resize', this._onResize, { passive: true });
            window.addEventListener('pointermove', this._onPointerMove, { passive: false });
            window.addEventListener('pointerup', this._onPointerUp);
            window.addEventListener('pointercancel', this._onPointerUp);
        }

        start() {
            if (this.running) return;
            this.running = true;
            this.lastTime = performance.now();
            requestAnimationFrame(this._boundTick);
        }

        setZeroG(enabled) {
            this.zeroG = Boolean(enabled);
            if (this.zeroG) {
                for (const node of this.nodes.values()) {
                    if (!node.pinned) {
                        node.oldY += (Math.random() * 1.4 + 0.6);
                    }
                }
            }
        }

        getNodeRadius(isRoot, solo) {
            const w = this.vw;
            if (solo && isRoot) {
                return Math.min(98, Math.max(64, w * 0.095));
            }
            const base = w <= 640 ? 38 : Math.min(57, Math.max(41, w * 0.055));
            return isRoot ? base * 1.16 : base;
        }

        getRootAnchor(solo) {
            if (solo) {
                return { x: this.vw * 0.5, y: this.vh * 0.48 };
            }
            const topY = Math.max(88, Math.min(138, this.vh * 0.16));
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
                createdAt: performance.now(),
            };

            if (isRoot) {
                this.rootId = node.id;
            }

            this.nodes.set(node.id, node);
            this._attachNodeEvents(node);
            this._applyTransform(node);

            if (node.parentId && this.nodes.has(node.parentId)) {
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
        }

        clearChildren() {
            for (const id of Array.from(this.nodes.keys())) {
                if (id !== this.rootId) {
                    this.removeNode(id);
                }
            }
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

            this.edges.set(key, { parentId, childId, pathEl });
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

            if (this.dragState.moved > 5) {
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

            node.el.classList.remove('is-dragging');
            try {
                node.el.releasePointerCapture(e.pointerId);
            } catch (_) {
                // Ignore if already released
            }

            const elapsed = performance.now() - drag.downTime;
            if (drag.moved < 8 && elapsed < 360) {
                const now = performance.now();
                const isDouble = this.lastClickInfo.id === node.id && (now - this.lastClickInfo.time) < 310;
                this.lastClickInfo = { id: node.id, time: now };

                if (isDouble && !node.isRoot) {
                    this.onNodeDoubleClick(node.id);
                } else {
                    this.onNodeClick(node.id);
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

            for (const node of this.nodes.values()) {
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
            if (!this.running) return;
            const rawDt = (now - this.lastTime) / 1000;
            this.lastTime = now;
            const dt = Math.max(0.008, Math.min(0.024, rawDt));
            const dtRatio = dt / 0.016667;

            this._integrate(dtRatio, now);
            this._solveConstraints();
            this._renderFrame();

            requestAnimationFrame(this._boundTick);
        }

        _integrate(dtRatio, now) {
            const damping = this.zeroG ? 0.986 : 0.982;
            const gravity = this.reducedMotion ? 0.16 : (this.zeroG ? 0.02 : 0.34);

            for (const node of this.nodes.values()) {
                const isBeingDragged = this.dragState && this.dragState.nodeId === node.id && this.dragState.moved > 5;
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

                // Subtle zero-G organic bobbing or side-branch opening breeze
                let fx = node.sideBias * 0.045;
                let fy = gravity * node.mass;

                if (this.zeroG && !this.reducedMotion) {
                    const phase = now * 0.0018 + node.createdAt * 0.01;
                    fx += Math.cos(phase) * 0.035;
                    fy += Math.sin(phase * 1.2) * 0.045;
                }

                node.x += vx + fx * dtRatio * dtRatio;
                node.y += vy + fy * dtRatio * dtRatio;
            }
        }

        _solveConstraints() {
            const iterations = 4;
            const padSide = 16;
            const padTop = 74;
            const padBottom = 86;

            for (let iter = 0; iter < iterations; iter++) {
                // 1. Parent-child elastic spring tethers
                for (const node of this.nodes.values()) {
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

                // 2. Soft node-to-node collision repulsion
                const list = Array.from(this.nodes.values());
                for (let i = 0; i < list.length; i++) {
                    const a = list[i];
                    for (let j = i + 1; j < list.length; j++) {
                        const b = list[j];
                        const dx = b.x - a.x;
                        const dy = b.y - a.y;
                        const dist = Math.hypot(dx, dy) || 0.001;
                        const minDist = a.radius + b.radius + 14;

                        if (dist < minDist) {
                            const overlap = (minDist - dist) / dist;
                            const totalMass = a.mass + b.mass;
                            const weightA = b.mass / totalMass;
                            const weightB = a.mass / totalMass;
                            const softness = 0.42;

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
                for (const node of list) {
                    if (node.pinned) continue;
                    const minX = padSide + node.radius;
                    const maxX = this.vw - padSide - node.radius;
                    const minY = padTop + node.radius;
                    const maxY = this.vh - padBottom - node.radius;

                    if (node.x < minX) {
                        const vx = node.x - node.oldX;
                        node.x = minX;
                        node.oldX = node.x + vx * 0.45;
                    } else if (node.x > maxX) {
                        const vx = node.x - node.oldX;
                        node.x = maxX;
                        node.oldX = node.x + vx * 0.45;
                    }

                    if (node.y < minY) {
                        const vy = node.y - node.oldY;
                        node.y = minY;
                        node.oldY = node.y + vy * 0.45;
                    } else if (node.y > maxY) {
                        const vy = node.y - node.oldY;
                        node.y = maxY;
                        node.oldY = node.y + vy * 0.45;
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
            const halfSize = node.solo ? node.radius : node.radius;
            const vx = node.x - node.oldX;
            const targetTilt = node.pinned || this.reducedMotion ? 0 : Math.max(-12, Math.min(12, vx * 1.4));
            node.tiltAngle += (targetTilt - node.tiltAngle) * 0.18;

            const tx = node.x - halfSize;
            const ty = node.y - halfSize;
            node.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${node.tiltAngle.toFixed(2)}deg)`;
        }

        _renderFrame() {
            for (const node of this.nodes.values()) {
                this._applyTransform(node);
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
                const c1x = px;
                const c1y = py + dy;
                const c2x = cx;
                const c2y = cy - dy * 0.85;

                const d = `M ${px.toFixed(1)} ${py.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${cx.toFixed(1)} ${cy.toFixed(1)}`;
                edge.pathEl.setAttribute('d', d);
            }
        }
    }

    global.BananaPhysics = BananaPhysics;
})(window);
