// 專案管理模組（含資料夾功能）
const ProjectManager = {
    modal: null,
    folders: [],
    projects: [],
    currentFolderId: null, // null = 全部, 'uncategorized' = 未分類

    init() {
        this.modal = document.getElementById('projects-modal');
        this.initEventListeners();
        this.initInputModal();
        this.initMoveModal();
        this.initConfirmModal();
    },

    initEventListeners() {
        // 開啟 Modal
        document.getElementById('btn-projects').addEventListener('click', () => this.openModal());

        // 關閉 Modal
        document.getElementById('close-projects-modal').addEventListener('click', () => this.closeModal());
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.closeModal();
        });

        // 新增資料夾
        document.getElementById('btn-new-folder').addEventListener('click', () => this.createFolder());

        // 新建專案
        document.getElementById('btn-new-project').addEventListener('click', () => {
            this.closeModal();
            Editor.newProject();
        });
    },

    // 自訂輸入彈窗
    inputModalResolve: null,

    initInputModal() {
        const modal = document.getElementById('input-modal');
        const input = document.getElementById('input-modal-input');
        const cancelBtn = document.getElementById('input-modal-cancel');
        const confirmBtn = document.getElementById('input-modal-confirm');

        cancelBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            if (this.inputModalResolve) {
                this.inputModalResolve(null);
                this.inputModalResolve = null;
            }
        });

        confirmBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            if (this.inputModalResolve) {
                this.inputModalResolve(input.value);
                this.inputModalResolve = null;
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                confirmBtn.click();
            } else if (e.key === 'Escape') {
                cancelBtn.click();
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                cancelBtn.click();
            }
        });
    },

    showInputModal(title, defaultValue = '') {
        return new Promise((resolve) => {
            const modal = document.getElementById('input-modal');
            const titleEl = document.getElementById('input-modal-title');
            const input = document.getElementById('input-modal-input');

            titleEl.textContent = title;
            input.value = defaultValue;
            modal.classList.remove('hidden');
            input.focus();
            input.select();

            this.inputModalResolve = resolve;
        });
    },

    async openModal() {
        this.modal.classList.remove('hidden');
        await this.loadData();
    },

    closeModal() {
        this.modal.classList.add('hidden');
    },

    async loadData() {
        try {
            [this.folders, this.projects] = await Promise.all([
                API.getFolders(),
                API.getProjects()
            ]);
            this.renderFolders();
            this.renderProjects();
        } catch (err) {
            App.showToast('載入失敗：' + err.message, 'error');
        }
    },

    renderFolders() {
        const container = document.getElementById('folders-list');

        // 計算未分類數量
        const uncategorizedCount = this.projects.filter(p => !p.folder_id).length;

        container.innerHTML = `
            <!-- 全部專案 -->
            <button class="folder-item ${this.currentFolderId === null ? 'active' : ''}" data-folder-id="">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
                <span class="flex-1 truncate">全部專案</span>
                <span class="text-xs text-slate-500">${this.projects.length}</span>
            </button>
            
            <!-- 未分類 -->
            <button class="folder-item ${this.currentFolderId === 'uncategorized' ? 'active' : ''}" data-folder-id="uncategorized">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"></path></svg>
                <span class="flex-1 truncate">未分類</span>
                <span class="text-xs text-slate-500">${uncategorizedCount}</span>
            </button>
            
            <div class="border-t border-slate-700 my-2"></div>
            
            ${this.folders.map(folder => `
                <div class="folder-item-wrapper group">
                    <button class="folder-item ${this.currentFolderId === folder.id ? 'active' : ''}" data-folder-id="${folder.id}">
                        <svg class="w-4 h-4" style="color: ${folder.color}" fill="currentColor" viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"></path></svg>
                        <span class="flex-1 truncate">${folder.name}</span>
                        <span class="text-xs text-slate-500">${folder.project_count || 0}</span>
                    </button>
                    <div class="folder-actions hidden group-hover:flex">
                        <button class="folder-rename" data-id="${folder.id}" title="重新命名">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                        </button>
                        <button class="folder-delete" data-id="${folder.id}" title="刪除">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </div>
                </div>
            `).join('')}
        `;

        // 綁定資料夾點擊
        container.querySelectorAll('.folder-item').forEach(item => {
            item.addEventListener('click', () => {
                const folderId = item.dataset.folderId;
                // 統一類型：null = 全部, 'uncategorized' = 未分類, 字串 = 資料夾 ID (UUID)
                if (folderId === '') {
                    this.currentFolderId = null;
                } else if (folderId === 'uncategorized') {
                    this.currentFolderId = 'uncategorized';
                } else {
                    // 保持字串，因為 folder_id 是 UUID
                    this.currentFolderId = folderId;
                }
                this.renderFolders();
                this.renderProjects();
            });
        });

        // 綁定重新命名
        container.querySelectorAll('.folder-rename').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.renameFolder(btn.dataset.id);
            });
        });

        // 綁定刪除
        container.querySelectorAll('.folder-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteFolder(btn.dataset.id);
            });
        });
    },

    renderProjects() {
        const container = document.getElementById('projects-list');
        const folderNameEl = document.getElementById('current-folder-name');
        const countEl = document.getElementById('current-folder-count');

        // 過濾專案
        let filtered = this.projects;
        let folderName = '全部專案';

        if (this.currentFolderId === 'uncategorized') {
            filtered = this.projects.filter(p => !p.folder_id);
            folderName = '未分類';
        } else if (this.currentFolderId) {
            // currentFolderId 已經是數字，直接比較
            filtered = this.projects.filter(p => p.folder_id === this.currentFolderId);
            const folder = this.folders.find(f => f.id === this.currentFolderId);
            folderName = folder ? folder.name : '資料夾';
        }

        folderNameEl.textContent = folderName;
        countEl.textContent = `(${filtered.length})`;

        if (filtered.length === 0) {
            container.innerHTML = `<p class="col-span-full text-slate-500 text-center py-12">此資料夾沒有專案</p>`;
            return;
        }

        container.innerHTML = filtered.map(project => {
            const date = new Date(project.updated_at).toLocaleDateString('zh-TW');
            return `
                <div class="project-card-grid group" data-id="${project.id}">
                    <div class="aspect-[4/3] bg-slate-700 rounded-lg overflow-hidden mb-2">
                        ${project.thumbnail
                    ? `<img src="${project.thumbnail}" alt="${project.name}" class="w-full h-full object-cover">`
                    : `<div class="w-full h-full flex items-center justify-center text-3xl">💰</div>`
                }
                    </div>
                    <h4 class="font-medium text-white truncate">${project.name}</h4>
                    <p class="text-xs text-slate-400">${date}</p>
                    
                    <!-- Hover 操作 -->
                    <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                        <button class="project-load px-3 py-1.5 text-white text-sm rounded" style="background: var(--tint);">開啟</button>
                        <button class="project-move px-3 py-1.5 text-white text-sm rounded" style="background: var(--tint);">移動</button>
                        <button class="project-delete px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700">刪除</button>
                    </div>
                </div>
            `;
        }).join('');

        // 綁定事件
        container.querySelectorAll('.project-card-grid').forEach(card => {
            const id = card.dataset.id;

            card.querySelector('.project-load').addEventListener('click', () => this.loadProject(id));
            card.querySelector('.project-move').addEventListener('click', () => this.moveProject(id));
            card.querySelector('.project-delete').addEventListener('click', () => this.deleteProject(id));
        });
    },

    async createFolder() {
        const name = await this.showInputModal('請輸入資料夾名稱');
        if (!name || !name.trim()) return;

        try {
            await API.createFolder(name.trim());
            await this.loadData();
            App.showToast('資料夾已建立', 'success');
        } catch (err) {
            App.showToast('建立失敗：' + err.message, 'error');
        }
    },

    async renameFolder(id) {
        const folder = this.folders.find(f => f.id === id);
        if (!folder) return;

        const name = await this.showInputModal('請輸入新名稱', folder.name);
        if (!name || !name.trim() || name === folder.name) return;

        try {
            await API.updateFolder(id, { name: name.trim() });
            await this.loadData();
            App.showToast('已重新命名', 'success');
        } catch (err) {
            App.showToast('重新命名失敗：' + err.message, 'error');
        }
    },

    async deleteFolder(id) {
        const folder = this.folders.find(f => f.id === id);
        if (!folder) return;

        const confirmed = await this.showConfirmModal(`確定要刪除「${folder.name}」嗎？資料夾內的專案會移至「未分類」。`);
        if (!confirmed) return;

        try {
            await API.deleteFolder(id);
            if (this.currentFolderId === id) this.currentFolderId = null;
            await this.loadData();
            App.showToast('資料夾已刪除', 'success');
        } catch (err) {
            App.showToast('刪除失敗：' + err.message, 'error');
        }
    },

    async loadProject(id) {
        this.closeModal();
        await Editor.load(id);
    },

    // 移動專案彈窗
    moveModalProjectId: null,

    initMoveModal() {
        const modal = document.getElementById('move-modal');
        const cancelBtn = document.getElementById('move-modal-cancel');

        cancelBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            this.moveModalProjectId = null;
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.add('hidden');
                this.moveModalProjectId = null;
            }
        });
    },

    // 確認刪除彈窗
    confirmModalResolve: null,

    initConfirmModal() {
        const modal = document.getElementById('confirm-modal');
        const cancelBtn = document.getElementById('confirm-modal-cancel');
        const confirmBtn = document.getElementById('confirm-modal-confirm');

        cancelBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            if (this.confirmModalResolve) {
                this.confirmModalResolve(false);
                this.confirmModalResolve = null;
            }
        });

        confirmBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            if (this.confirmModalResolve) {
                this.confirmModalResolve(true);
                this.confirmModalResolve = null;
            }
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                cancelBtn.click();
            }
        });
    },

    showConfirmModal(message, title = '確認刪除', confirmText = '刪除') {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirm-modal');
            const messageEl = document.getElementById('confirm-modal-message');
            const titleEl = document.getElementById('confirm-modal-title');
            const confirmBtn = document.getElementById('confirm-modal-confirm');

            messageEl.textContent = message;
            if (titleEl) titleEl.textContent = title;
            if (confirmBtn) confirmBtn.textContent = confirmText;

            this.confirmModalResolve = resolve;
            modal.classList.remove('hidden');
        });
    },

    moveProject(id) {
        const project = this.projects.find(p => p.id === id);
        if (!project) return;

        this.moveModalProjectId = id;

        const modal = document.getElementById('move-modal');
        const projectNameEl = document.getElementById('move-modal-project-name');
        const foldersContainer = document.getElementById('move-modal-folders');

        projectNameEl.textContent = `「${project.name}」`;

        // 建立資料夾選項按鈕
        foldersContainer.innerHTML = `
            <button class="move-folder-option w-full text-left px-4 py-3 rounded-lg border transition flex items-center gap-3 ${!project.folder_id ? 'border-primary-500 bg-primary-500/20' : 'border-slate-600 hover:border-primary-400 hover:bg-slate-700/50'}" data-folder-id="">
                <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"></path></svg>
                <span class="text-white">📥 未分類</span>
            </button>
            ${this.folders.map(folder => {
            const isActive = project.folder_id === folder.id;
            return `
                    <button class="move-folder-option w-full text-left px-4 py-3 rounded-lg border transition flex items-center gap-3 ${isActive ? 'border-primary-500 bg-primary-500/20' : 'border-slate-600 hover:border-primary-400 hover:bg-slate-700/50'}" data-folder-id="${folder.id}">
                        <svg class="w-5 h-5" style="color: ${folder.color}" fill="currentColor" viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"></path></svg>
                        <span class="text-white">${folder.name}</span>
                    </button>
                `;
        }).join('')}
        `;

        // 綁定選項點擊
        foldersContainer.querySelectorAll('.move-folder-option').forEach(btn => {
            btn.addEventListener('click', async () => {
                const folderId = btn.dataset.folderId || null;
                await this.executeMoveProject(this.moveModalProjectId, folderId);
                modal.classList.add('hidden');
                this.moveModalProjectId = null;
            });
        });

        modal.classList.remove('hidden');
    },

    async executeMoveProject(projectId, folderId) {
        try {
            await API.moveProjectToFolder(projectId, folderId);
            await this.loadData();
            App.showToast('專案已移動', 'success');
        } catch (err) {
            App.showToast('移動失敗：' + err.message, 'error');
        }
    },

    async deleteProject(id) {
        const project = this.projects.find(p => p.id === id);
        if (!project) return;

        const confirmed = await this.showConfirmModal(`確定要刪除「${project.name}」嗎？此操作無法復原。`);
        if (!confirmed) return;

        try {
            await API.deleteProject(id);
            await this.loadData();
            App.showToast('專案已刪除', 'success');
        } catch (err) {
            App.showToast('刪除失敗：' + err.message, 'error');
        }
    }
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('projects-modal')) {
        ProjectManager.init();
    }
});
