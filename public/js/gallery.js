// 畫廊模組
const Gallery = {
    modal: null,
    projects: [],
    selectedIds: new Set(),
    searchQuery: '',
    sortBy: 'newest',

    init() {
        this.modal = document.getElementById('gallery-modal');
        this.initEventListeners();
    },

    initEventListeners() {
        // 開啟畫廊
        document.getElementById('btn-gallery').addEventListener('click', () => this.openModal());

        // 關閉 Modal
        document.getElementById('close-gallery-modal').addEventListener('click', () => this.closeModal());
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.closeModal();
        });

        // 搜尋
        document.getElementById('gallery-search').addEventListener('input', (e) => {
            this.searchQuery = e.target.value.toLowerCase();
            this.renderGrid();
        });

        // 排序
        document.getElementById('gallery-sort').addEventListener('change', (e) => {
            this.sortBy = e.target.value;
            this.renderGrid();
        });

        // 全選
        document.getElementById('btn-gallery-select-all').addEventListener('click', () => this.toggleSelectAll());

        // 批量匯出
        document.getElementById('btn-gallery-export').addEventListener('click', () => this.exportSelected());
    },

    async openModal() {
        this.modal.classList.remove('hidden');
        this.selectedIds.clear();
        this.updateSelectionUI();
        await this.loadProjects();
    },

    closeModal() {
        this.modal.classList.add('hidden');
    },

    async loadProjects() {
        const grid = document.getElementById('gallery-grid');
        grid.innerHTML = '<p class="col-span-full text-center text-slate-500 py-12">載入中...</p>';

        try {
            this.projects = await API.getProjects();
            document.getElementById('gallery-count').textContent = `${this.projects.length} 件作品`;
            this.renderGrid();
        } catch (err) {
            grid.innerHTML = `<p class="col-span-full text-center text-red-400 py-12">載入失敗：${err.message}</p>`;
        }
    },

    getFilteredProjects() {
        let filtered = [...this.projects];

        // 搜尋過濾
        if (this.searchQuery) {
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(this.searchQuery)
            );
        }

        // 排序
        switch (this.sortBy) {
            case 'newest':
                filtered.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
                break;
            case 'oldest':
                filtered.sort((a, b) => new Date(a.updated_at) - new Date(b.updated_at));
                break;
            case 'name':
                filtered.sort((a, b) => a.name.localeCompare(b.name, 'zh-TW'));
                break;
        }

        return filtered;
    },

    renderGrid() {
        const grid = document.getElementById('gallery-grid');
        const filtered = this.getFilteredProjects();

        if (filtered.length === 0) {
            grid.innerHTML = `
                <p class="col-span-full text-center text-slate-500 py-12">
                    ${this.searchQuery ? '找不到符合的作品' : '尚無作品，請先建立價格牌'}
                </p>
            `;
            return;
        }

        grid.innerHTML = filtered.map(project => {
            const isSelected = this.selectedIds.has(project.id);
            const date = new Date(project.updated_at).toLocaleDateString('zh-TW');

            return `
                <div class="gallery-card group relative rounded-xl overflow-hidden cursor-pointer transition-all ${isSelected ? 'ring-2' : ''}" style="${isSelected ? '--tw-ring-color: var(--tint);' : ''}"
                     data-id="${project.id}">
                    <!-- 縮圖 -->
                    <div class="aspect-[4/3] bg-slate-700 overflow-hidden">
                        ${project.thumbnail
                    ? `<img src="${project.thumbnail}" alt="${project.name}" class="w-full h-full object-cover">`
                    : `<div class="w-full h-full flex items-center justify-center text-4xl text-slate-600">💰</div>`
                }
                    </div>
                    
                    <!-- 選取勾選 -->
                    <div class="absolute top-2 left-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
                        ${isSelected
                    ? 'border-white/80 text-white' : 'bg-black/40 border-white/50 text-transparent group-hover:bg-black/60'}" style="${isSelected ? 'background: var(--tint); border-color: var(--tint);' : ''}">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                        </svg>
                    </div>
                    
                    <!-- 資訊 -->
                    <div class="p-3" style="background: var(--bg-warm, #FAF3E1);">
                        <h4 class="font-medium truncate" style="color: var(--text-charcoal, #222222);">${project.name}</h4>
                        <p class="text-xs" style="color: var(--text-warm-muted, #8A7E72);">${date}</p>
                    </div>
                    
                    <!-- 快速操作 -->
                    <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button class="gallery-btn-load px-3 py-1.5 text-white text-sm rounded-lg transition" style="background: var(--tint);">
                            編輯
                        </button>
                        <button class="gallery-btn-delete px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition">
                            刪除
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        // 綁定卡片事件
        grid.querySelectorAll('.gallery-card').forEach(card => {
            const id = card.dataset.id;

            // 點擊勾選區或雙擊切換選取
            card.addEventListener('click', (e) => {
                // 如果點擊的是操作按鈕，不處理選取
                if (e.target.closest('.gallery-btn-load') || e.target.closest('.gallery-btn-delete')) {
                    return;
                }
                this.toggleSelection(id);
            });

            // 編輯按鈕
            card.querySelector('.gallery-btn-load').addEventListener('click', (e) => {
                e.stopPropagation();
                this.loadProject(id);
            });

            // 刪除按鈕
            card.querySelector('.gallery-btn-delete').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteProject(id);
            });
        });
    },

    toggleSelection(id) {
        if (this.selectedIds.has(id)) {
            this.selectedIds.delete(id);
        } else {
            this.selectedIds.add(id);
        }
        this.updateSelectionUI();
        this.renderGrid();
    },

    toggleSelectAll() {
        const filtered = this.getFilteredProjects();
        const allSelected = filtered.every(p => this.selectedIds.has(p.id));

        if (allSelected) {
            // 取消全選
            this.selectedIds.clear();
        } else {
            // 全選
            filtered.forEach(p => this.selectedIds.add(p.id));
        }
        this.updateSelectionUI();
        this.renderGrid();
    },

    updateSelectionUI() {
        const count = this.selectedIds.size;
        document.getElementById('gallery-selected-count').textContent = count;
        document.getElementById('btn-gallery-export').disabled = count === 0;
    },

    async loadProject(id) {
        this.closeModal();
        await Editor.load(id);
    },

    async deleteProject(id) {
        const project = this.projects.find(p => p.id === id);
        if (!project) return;

        const confirmed = await ProjectManager.showConfirmModal(`確定要刪除「${project.name}」嗎？此操作無法復原。`);
        if (!confirmed) return;

        try {
            await API.deleteProject(id);
            this.selectedIds.delete(id);
            await this.loadProjects();
            App.showToast('作品已刪除', 'success');
        } catch (err) {
            App.showToast('刪除失敗：' + err.message, 'error');
        }
    },

    async exportSelected() {
        const selectedProjects = this.projects.filter(p => this.selectedIds.has(p.id));

        if (selectedProjects.length === 0) {
            App.showToast('請先選取作品', 'error');
            return;
        }

        // 試用帳號匯出限制檢查
        if (typeof Subscription !== 'undefined' && !Subscription.canExport(selectedProjects.length)) {
            Subscription.showUpgradePrompt(
                `試用帳號最多匯出 ${Subscription.TRIAL_LIMIT} 張圖片，` +
                `您選取了 ${selectedProjects.length} 張。升級訂閱即可無限匯出！`
            );
            return;
        }

        App.showToast(`正在匯出 ${selectedProjects.length} 張圖片...`, 'info');

        // 逐一匯出（使用縮圖或重新渲染）
        for (let i = 0; i < selectedProjects.length; i++) {
            const project = selectedProjects[i];

            if (project.thumbnail) {
                // 從縮圖匯出
                const link = document.createElement('a');
                link.href = project.thumbnail;
                link.download = `${project.name}.png`;
                link.click();
            }

            // 延遲避免同時下載太多
            await new Promise(resolve => setTimeout(resolve, 300));
        }

        App.showToast(`已匯出 ${selectedProjects.length} 張圖片`, 'success');
    }
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('gallery-modal')) {
        Gallery.init();
    }
});
