const SVG_NS = 'http://www.w3.org/2000/svg';

export class GraphCanvas {
    constructor(viewportId, worldCanvasId) {
        this.viewport = document.getElementById(viewportId);
        this.worldCanvas = document.getElementById(worldCanvasId);

        this.panX = 0;
        this.panY = 0;
        this.isPanning = false;
        this.panStartX = 0;
        this.panStartY = 0;
        this.topZIndex = 10;

        this.lastMouseClientX = window.innerWidth / 2;
        this.lastMouseClientY = window.innerHeight / 2;

        this.wires = [];
        this.selectedWireId = null;
        this.dragWire = null;
        this.wireIdCounter = 0;

        this.initWireLayer();
        this.initPanEvents();
        this.initWireEvents();
    }

    initWireLayer() {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.classList.add('wire-layer');
        svg.style.cssText = `
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            overflow: visible;
            pointer-events: none;
            z-index: 99999;
        `;

        const defs = document.createElementNS(SVG_NS, 'defs');
        defs.innerHTML = `
            <style>
                @keyframes wireFlow {
                    to { stroke-dashoffset: -28; }
                }
                .wire-path-flow {
                    stroke-dasharray: 10 4;
                    animation: wireFlow 0.75s linear infinite;
                }
                .wire-path-selected {
                    stroke: #facc15 !important;
                    filter: drop-shadow(0 0 6px rgba(250, 204, 21, 0.75));
                }
            </style>
        `;

        this.previewPath = document.createElementNS(SVG_NS, 'path');
        this.previewPath.setAttribute('fill', 'none');
        this.previewPath.setAttribute('stroke', '#38bdf8');
        this.previewPath.setAttribute('stroke-width', '2.5');
        this.previewPath.setAttribute('stroke-dasharray', '6 6');
        this.previewPath.style.display = 'none';

        svg.appendChild(defs);
        svg.appendChild(this.previewPath);
        this.worldCanvas.appendChild(svg);
        this.svg = svg;
    }

    keepWireLayerOnTop() {
        if (this.svg && this.worldCanvas.lastElementChild !== this.svg) {
            this.worldCanvas.appendChild(this.svg);
        }
    }

    initPanEvents() {
        this.viewport.addEventListener('mousemove', (e) => {
            this.lastMouseClientX = e.clientX;
            this.lastMouseClientY = e.clientY;

            if (this.dragWire) {
                const end = this.clientToWorld(e.clientX, e.clientY);
                const d = this.dragWire.fromPin.dataset.pin === 'in'
                    ? this.makeBezier(end, this.dragWire.start)
                    : this.makeBezier(this.dragWire.start, end);
                this.previewPath.setAttribute('d', d);
                return;
            }

            if (!this.isPanning) return;
            this.panX = e.clientX - this.panStartX;
            this.panY = e.clientY - this.panStartY;
            this.updateTransform();
        });

        this.viewport.addEventListener('mousedown', (e) => {
            if (e.target !== this.viewport && e.target !== this.worldCanvas) return;
            this.clearSelectedWire();
            this.isPanning = true;
            this.panStartX = e.clientX - this.panX;
            this.panStartY = e.clientY - this.panY;
        });

        window.addEventListener('mouseup', (e) => {
            this.isPanning = false;

            if (!this.dragWire) return;
            const targetPin = e.target.closest?.('.wire-pin');
            if (targetPin && this.dragWire.fromPin !== targetPin) {
                this.createWire(this.dragWire.fromPin, targetPin);
            }
            this.previewPath.style.display = 'none';
            this.dragWire = null;
        });
    }

    initWireEvents() {
        this.worldCanvas.addEventListener('mousedown', (e) => {
            const pin = e.target.closest?.('.wire-pin');
            if (!pin) return;
            e.stopPropagation();
            this.clearSelectedWire();
            const start = this.getPinWorldCenter(pin);
            this.dragWire = { fromPin: pin, start };
            this.previewPath.style.display = '';
            this.previewPath.setAttribute('d', this.makeBezier(start, start));
        });

        window.addEventListener('keydown', (e) => {
            if (e.code !== 'Space' || !this.selectedWireId) return;
            const tag = document.activeElement?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            e.preventDefault();
            e.stopImmediatePropagation();
            this.removeWire(this.selectedWireId);
            this.selectedWireId = null;
        }, true);
    }

    clientToWorld(clientX, clientY) {
        const rect = this.worldCanvas.getBoundingClientRect();
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    }

    getPinWorldCenter(pinEl) {
        const pinRect = pinEl.getBoundingClientRect();
        const worldRect = this.worldCanvas.getBoundingClientRect();
        return {
            x: pinRect.left + pinRect.width / 2 - worldRect.left,
            y: pinRect.top + pinRect.height / 2 - worldRect.top
        };
    }

    makeBezier(a, b) {
        const dx = Math.max(60, Math.abs(b.x - a.x) * 0.5);
        return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
    }

    syncNodeConnectionMetadata(outPin, inPin, isConnecting) {
        const outNode = outPin.closest('.bp-node');
        const inNode = inPin.closest('.bp-node');
        const sourceId = isConnecting ? (outNode?.dataset.nodeId || '') : '';

        if (isConnecting && sourceId) {
            inPin.dataset.connectedFromId = sourceId;
            if (inNode) inNode.dataset.sourceNodeId = sourceId;
        } else {
            delete inPin.dataset.connectedFromId;
            if (inNode) {
                const remainingInPin = inNode.querySelector('.wire-pin[data-pin="in"][data-connected-from-id]');
                if (remainingInPin) {
                    inNode.dataset.sourceNodeId = remainingInPin.dataset.connectedFromId;
                } else {
                    delete inNode.dataset.sourceNodeId;
                }
            }
        }

        if (inNode) {
            inNode.dispatchEvent(new CustomEvent('wire-connection-change', {
                detail: {
                    sourceNodeId: sourceId || null,
                    inPin,
                    outPin
                }
            }));
        }
    }

    createWire(pinA, pinB) {
        if (!pinA || !pinB || pinA === pinB) return null;

        const dirA = pinA.dataset.pin;
        const dirB = pinB.dataset.pin;

        // Only allow connecting an output pin and an input pin (in either drag direction)
        let outPin = null;
        let inPin = null;
        if (dirA === 'out' && dirB === 'in') {
            outPin = pinA;
            inPin = pinB;
        } else if (dirA === 'in' && dirB === 'out') {
            outPin = pinB;
            inPin = pinA;
        } else {
            return null;
        }

        // Prevent self-loop on the same node
        if (outPin.closest('.bp-node') === inPin.closest('.bp-node')) return null;

        // Input pin can hold ONLY ONE wire: remove any existing wire attached to this input pin
        const existingOnInput = this.wires.find(w => w.inPin === inPin);
        if (existingOnInput) {
            if (existingOnInput.outPin === outPin) return existingOnInput;
            this.removeWire(existingOnInput.id);
        }

        const id = `wire_${++this.wireIdCounter}`;
        const group = document.createElementNS(SVG_NS, 'g');
        group.style.pointerEvents = 'auto';
        group.style.cursor = 'pointer';

        const hitPath = document.createElementNS(SVG_NS, 'path');
        hitPath.setAttribute('fill', 'none');
        hitPath.setAttribute('stroke', 'transparent');
        hitPath.setAttribute('stroke-width', '14');

        const basePath = document.createElementNS(SVG_NS, 'path');
        basePath.setAttribute('fill', 'none');
        basePath.setAttribute('stroke', '#38bdf844');
        basePath.setAttribute('stroke-width', '3');

        const animPath = document.createElementNS(SVG_NS, 'path');
        animPath.setAttribute('fill', 'none');
        animPath.setAttribute('stroke', '#38bdf8');
        animPath.setAttribute('stroke-width', '2.5');
        animPath.classList.add('wire-path-flow');

        const selectHandler = (e) => {
            e.stopPropagation();
            this.selectWire(id);
        };
        hitPath.addEventListener('mousedown', selectHandler);
        animPath.addEventListener('mousedown', selectHandler);

        group.append(hitPath, basePath, animPath);
        this.svg.appendChild(group);
        this.keepWireLayerOnTop();

        const wire = { id, outPin, inPin, group, hitPath, basePath, animPath };
        this.wires.push(wire);

        this.syncNodeConnectionMetadata(outPin, inPin, true);
        this.updateWires();
        return wire;
    }

    selectWire(id) {
        this.clearSelectedWire();
        this.selectedWireId = id;
        const wire = this.wires.find(w => w.id === id);
        if (wire) {
            wire.animPath.classList.add('wire-path-selected');
            wire.basePath.classList.add('wire-path-selected');
        }
    }

    clearSelectedWire() {
        if (!this.selectedWireId) return;
        const prev = this.wires.find(w => w.id === this.selectedWireId);
        if (prev) {
            prev.animPath.classList.remove('wire-path-selected');
            prev.basePath.classList.remove('wire-path-selected');
        }
        this.selectedWireId = null;
    }

    removeWire(id) {
        const idx = this.wires.findIndex(w => w.id === id);
        if (idx === -1) return;
        const wire = this.wires[idx];
        this.syncNodeConnectionMetadata(wire.outPin, wire.inPin, false);
        wire.group.remove();
        this.wires.splice(idx, 1);
    }

    updateWires() {
        this.wires = this.wires.filter(w => {
            if (!w.outPin.isConnected || !w.inPin.isConnected) {
                this.syncNodeConnectionMetadata(w.outPin, w.inPin, false);
                w.group.remove();
                return false;
            }
            const d = this.makeBezier(
                this.getPinWorldCenter(w.outPin),
                this.getPinWorldCenter(w.inPin)
            );
            w.hitPath.setAttribute('d', d);
            w.basePath.setAttribute('d', d);
            w.animPath.setAttribute('d', d);
            return true;
        });
    }

    updateTransform() {
        this.worldCanvas.style.transform = `translate(${this.panX}px, ${this.panY}px)`;
        this.viewport.style.backgroundPosition =
            `0 0, ${this.panX}px ${this.panY}px, ${this.panX}px ${this.panY}px, ${this.panX}px ${this.panY}px, ${this.panX}px ${this.panY}px`;
        this.updateWires();
    }

    getSpawnCoordsFromCursor() {
        return {
            x: Math.max(20, this.lastMouseClientX - this.panX - 150),
            y: Math.max(80, this.lastMouseClientY - this.panY - 40)
        };
    }

    bringToFront(nodeEl) {
        this.topZIndex++;
        if (this.topZIndex >= 99998) this.topZIndex = 99998;
        nodeEl.style.zIndex = this.topZIndex;
        this.keepWireLayerOnTop();
    }

    addNode(nodeEl, x, y) {
        nodeEl.style.left = `${x}px`;
        nodeEl.style.top = `${y}px`;
        this.worldCanvas.appendChild(nodeEl);
        this.bringToFront(nodeEl);
        this.makeDraggable(nodeEl);
        this.updateWires();
    }

    makeDraggable(nodeEl) {
        const header = nodeEl.querySelector('.bp-header');
        let isDragging = false;
        let offsetX = 0;
        let offsetY = 0;

        nodeEl.addEventListener('mousedown', () => this.bringToFront(nodeEl));

        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('.btn-remove, .wire-pin')) return;
            e.stopPropagation();
            isDragging = true;
            nodeEl.classList.add('is-dragging');
            this.bringToFront(nodeEl);

            const currentLeft = parseFloat(nodeEl.style.left) || 0;
            const currentTop = parseFloat(nodeEl.style.top) || 0;
            offsetX = e.clientX - currentLeft;
            offsetY = e.clientY - currentTop;
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            nodeEl.style.left = `${e.clientX - offsetX}px`;
            nodeEl.style.top = `${e.clientY - offsetY}px`;
            this.updateWires();
        });

        window.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                nodeEl.classList.remove('is-dragging');
            }
        });
    }
}