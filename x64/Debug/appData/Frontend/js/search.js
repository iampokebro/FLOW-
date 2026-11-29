const LOCAL_SPACE_ITEM = {
    __isLocalSpace: true,
    Name: 'LocalSpace',
    Kind: 'LocalSpace',
    Type: 'Scope'
};

const SFUNC_ITEM = {
    __isSFunc: true,
    Name: 'sFunc',
    Kind: 'Call Function',
    Type: 'uintptr_t'
};

export class SearchPalette {
    constructor({ overlayId, inputId, resultsId, onSelect, onLocalSpaceCreated, onSFuncCreated }) {
        this.overlay = document.getElementById(overlayId);
        this.input = document.getElementById(inputId);
        this.resultsContainer = document.getElementById(resultsId);
        this.onSelect = onSelect;
        this.onLocalSpaceCreated = onLocalSpaceCreated;
        this.onSFuncCreated = onSFuncCreated;

        this.items = [];
        this.filtered = [];
        this.selectedIndex = 0;

        this.initLocalSpaceModal();
        this.initEvents();
    }

    setItems(items) {
        this.items = items || [];
    }

    getCombinedItems() {
        return [LOCAL_SPACE_ITEM, SFUNC_ITEM, ...this.items];
    }

    open() {
        this.closeLocalSpaceModal();
        this.overlay.classList.remove('hidden');
        this.input.value = '';
        this.selectedIndex = 0;
        this.render('');
        setTimeout(() => this.input.focus(), 10);
    }

    close() {
        this.overlay.classList.add('hidden');
    }

    isOpen() {
        return !this.overlay.classList.contains('hidden');
    }

    isLocalSpaceModalOpen() {
        return this.spaceModalOverlay && !this.spaceModalOverlay.classList.contains('hidden');
    }

    initLocalSpaceModal() {
        let modalEl = document.getElementById('localSpaceOverlay');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'localSpaceOverlay';
            modalEl.className = 'lspace-overlay hidden';
            modalEl.innerHTML = `
                <div class="lspace-modal" id="localSpaceModal">
                    <div class="lspace-header">
                        <span class="lspace-title">Create LocalSpace</span>
                        <button type="button" class="lspace-close" id="lspaceCloseBtn" title="Close">×</button>
                    </div>
                    <div class="lspace-body">
                        <label class="lspace-label" for="lspaceNameInput">Space Name</label>
                        <input type="text" id="lspaceNameInput" class="lspace-input" value="Local1" placeholder="Enter LocalSpace name...">
                        <button type="button" id="lspaceAddBtn" class="lspace-btn-add">Add</button>
                    </div>
                    <div class="lspace-footer">
                        <span class="lspace-resp-label">Response</span>
                        <div id="lspaceResponseBox" class="lspace-response-box">Ready.</div>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);
        }

        this.spaceModalOverlay = modalEl;
        this.spaceNameInput = document.getElementById('lspaceNameInput');
        this.spaceAddBtn = document.getElementById('lspaceAddBtn');
        this.spaceCloseBtn = document.getElementById('lspaceCloseBtn');
        this.spaceResponseBox = document.getElementById('lspaceResponseBox');

        this.spaceCloseBtn.addEventListener('click', () => this.closeLocalSpaceModal());

        this.spaceModalOverlay.addEventListener('mousedown', (e) => {
            if (e.target === this.spaceModalOverlay) {
                this.closeLocalSpaceModal();
            }
        });

        this.spaceNameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.submitLocalSpace();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.closeLocalSpaceModal();
            }
        });

        this.spaceAddBtn.addEventListener('click', () => this.submitLocalSpace());
    }

    openLocalSpaceModal(defaultName = 'Local1') {
        this.close();
        this.spaceModalOverlay.classList.remove('hidden');
        this.spaceNameInput.value = defaultName;
        this.spaceResponseBox.style.color = '#94a3b8';
        this.spaceResponseBox.textContent = 'Ready.';
        setTimeout(() => {
            this.spaceNameInput.focus();
            this.spaceNameInput.select();
        }, 10);
    }

    closeLocalSpaceModal() {
        if (this.spaceModalOverlay) {
            this.spaceModalOverlay.classList.add('hidden');
        }
    }

    async submitLocalSpace() {
        const rawName = this.spaceNameInput.value.trim() || 'Local1';
        const encodedName = encodeURIComponent(rawName);
        const url = `app://func?Call=lSpace&SName=${encodedName}&CMD=C`;

        this.spaceAddBtn.disabled = true;
        this.spaceResponseBox.style.color = '#fbbf24';
        this.spaceResponseBox.textContent = 'Creating...';

        try {
            const res = await fetch(url);
            const textResponse = (await res.text()).trim();
            const isSuccess = res.ok && textResponse === 'Successful';

            this.spaceResponseBox.style.color = isSuccess ? '#4ade80' : '#f87171';
            this.spaceResponseBox.textContent = textResponse || '(empty response)';

            if (isSuccess) {
                this.closeLocalSpaceModal();
                if (this.onLocalSpaceCreated) {
                    this.onLocalSpaceCreated({
                        name: rawName,
                        response: textResponse,
                        isOk: true
                    });
                }
            }
        } catch (err) {
            this.spaceResponseBox.style.color = '#f87171';
            this.spaceResponseBox.textContent = `Error: ${err.message}`;
        } finally {
            this.spaceAddBtn.disabled = false;
        }
    }

    render(query) {
        const q = query.trim().toLowerCase();
        const combined = this.getCombinedItems();

        this.filtered = combined.filter(fn => {
            const nameMatch = (fn.Name || '').toLowerCase().includes(q);
            const kindMatch = (fn.Kind || '').toLowerCase().includes(q);
            const typeMatch = (fn.Type || '').toLowerCase().includes(q);
            return nameMatch || kindMatch || typeMatch;
        });

        if (this.selectedIndex >= this.filtered.length) {
            this.selectedIndex = 0;
        }

        if (this.filtered.length === 0) {
            this.resultsContainer.innerHTML = `<div class="search-empty">No matching functions in AST</div>`;
            return;
        }

        this.resultsContainer.innerHTML = this.filtered.map((fn, idx) => {
            if (fn.__isSFunc) {
                return `
                    <div class="search-item sfunc-search-item ${idx === this.selectedIndex ? 'selected' : ''}" data-index="${idx}">
                        <div class="search-item-main">
                            <div class="search-fn-title">sFunc</div>
                        </div>
                        <span class="search-kind-badge">Call</span>
                    </div>
                `;
            }

            const paramsList = (fn.Parameter || [])
                .map(p => `${p.Type} ${p.Name}`)
                .join(', ');
            const kindLabel = fn.Kind || 'Function';
            const retType = fn.Type || 'void';

            return `
                <div class="search-item ${idx === this.selectedIndex ? 'selected' : ''}" data-index="${idx}">
                    <div class="search-item-main">
                        <div class="search-fn-title">${retType} : ${fn.Name}</div>
                        <div class="search-fn-params">(${paramsList})</div>
                    </div>
                    <span class="search-kind-badge">${kindLabel}</span>
                </div>
            `;
        }).join('');

        this.resultsContainer.querySelectorAll('.search-item').forEach(el => {
            el.addEventListener('click', () => {
                const idx = parseInt(el.dataset.index, 10);
                this.confirmSelection(this.filtered[idx]);
            });
        });
    }

    confirmSelection(fnMeta) {
        if (!fnMeta) return;

        if (fnMeta.__isLocalSpace) {
            this.openLocalSpaceModal('Local1');
            return;
        }

        if (fnMeta.__isSFunc) {
            this.close();
            if (this.onSFuncCreated) {
                this.onSFuncCreated(fnMeta);
            }
            return;
        }

        this.close();
        if (this.onSelect) this.onSelect(fnMeta);
    }

    initEvents() {
        this.input.addEventListener('input', (e) => {
            this.selectedIndex = 0;
            this.render(e.target.value);
        });

        this.overlay.addEventListener('mousedown', (e) => {
            if (e.target === this.overlay) this.close();
        });

        window.addEventListener('keydown', (e) => {
            const activeTag = document.activeElement.tagName.toLowerCase();
            const isTyping = activeTag === 'input' || activeTag === 'textarea';

            if (e.code === 'Space' && !isTyping && !this.isOpen() && !this.isLocalSpaceModalOpen()) {
                e.preventDefault();
                this.open();
                return;
            }

            if (!this.isOpen()) return;

            if (e.key === 'Escape') {
                this.close();
            } else if (e.key === 'ArrowDown' && this.filtered.length > 0) {
                e.preventDefault();
                this.selectedIndex = (this.selectedIndex + 1) % this.filtered.length;
                this.render(this.input.value);
            } else if (e.key === 'ArrowUp' && this.filtered.length > 0) {
                e.preventDefault();
                this.selectedIndex = (this.selectedIndex - 1 + this.filtered.length) % this.filtered.length;
                this.render(this.input.value);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                this.confirmSelection(this.filtered[this.selectedIndex]);
            }
        });
    }
}
