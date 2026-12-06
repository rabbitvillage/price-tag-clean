// 素材管理模組
const MaterialManager = {
    modal: null,
    materials: [],
    currentType: null, // null = 全部

    init() {
        this.modal = document.getElementById('materials-modal');
        this.initEventListeners();
    },

    initEventListeners() {
        // 開啟按鈕
        document.getElementById('btn-materials')?.addEventListener('click', () => this.openModal());

        // 關閉按鈕
        document.getElementById('materials-modal-close')?.addEventListener('click', () => this.closeModal());

        // 點擊背景關閉
        this.modal?.addEventListener('click', (e) => {
            if (e.target === this.modal) this.closeModal();
        });

        // 分類標籤
        document.querySelectorAll('.material-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const type = tab.dataset.type || null;
                this.setCurrentType(type);
            });
        });

        // 上傳按鈕
        document.getElementById('material-upload-btn')?.addEventListener('click', () => {
            document.getElementById('material-file-input').click();
        });

        // 檔案選擇
        document.getElementById('material-file-input')?.addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });

        // 拖放上傳
        const dropZone = document.getElementById('material-drop-zone');
        if (dropZone) {
            dropZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropZone.classList.add('drag-over');
            });
            dropZone.addEventListener('dragleave', () => {
                dropZone.classList.remove('drag-over');
            });
            dropZone.addEventListener('drop', (e) => {
                e.preventDefault();
                dropZone.classList.remove('drag-over');
                const files = e.dataTransfer.files;
                if (files.length > 0) {
                    this.uploadFile(files[0]);
                }
            });
        }
    },

    async openModal() {
        this.modal.classList.remove('hidden');
        await this.loadMaterials();
    },

    closeModal() {
        this.modal.classList.add('hidden');
    },

    setCurrentType(type) {
        this.currentType = type;

        // 更新標籤狀態
        document.querySelectorAll('.material-tab').forEach(tab => {
            const tabType = tab.dataset.type || null;
            if (tabType === type) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        this.renderMaterials();
    },

    async loadMaterials() {
        try {
            this.materials = await API.getMaterials();
            this.renderMaterials();
        } catch (err) {
            App.showToast('載入素材失敗：' + err.message, 'error');
        }
    },

    renderMaterials() {
        const container = document.getElementById('materials-grid');
        if (!container) return;

        // 過濾
        let filtered = this.materials;
        if (this.currentType) {
            filtered = this.materials.filter(m => m.type === this.currentType);
        }

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12 text-slate-500">
                    <p class="text-4xl mb-2">📁</p>
                    <p>尚無素材</p>
                    <p class="text-sm mt-1">點擊上方按鈕上傳素材</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(m => `
            <div class="material-card group relative rounded-lg overflow-hidden border transition cursor-pointer"
                 style="background: var(--bg-warm); border-color: var(--border-soft);"
                 data-id="${m.id}" data-path="${m.file_path}" data-type="${m.type}">
                <div class="aspect-square" style="border-bottom: 1px solid var(--border-soft);">
                    <img src="${m.file_path}" alt="${m.name}" class="w-full h-full object-cover">
                </div>
                <div class="p-2">
                    <p class="text-sm truncate" style="color: var(--text-charcoal);">${m.name}</p>
                    <span class="text-xs px-1.5 py-0.5 rounded ${this.getTypeColor(m.type)}">${this.getTypeLabel(m.type)}</span>
                </div>
                <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                    <button class="material-use px-3 py-1.5 rounded-lg text-white text-sm font-medium" style="background: var(--tint);">
                        使用
                    </button>
                    <button class="material-delete px-3 py-1.5 rounded-lg text-white text-sm font-medium" style="background: var(--error);">
                        刪除
                    </button>
                </div>
            </div>
        `).join('');

        // 綁定事件
        container.querySelectorAll('.material-card').forEach(card => {
            const id = card.dataset.id;
            const path = card.dataset.path;
            const type = card.dataset.type;

            // hover 效果
            card.addEventListener('mouseenter', () => {
                card.style.borderColor = 'var(--tint)';
            });
            card.addEventListener('mouseleave', () => {
                card.style.borderColor = 'var(--border-soft)';
            });

            card.querySelector('.material-use').addEventListener('click', (e) => {
                e.stopPropagation();
                this.useMaterial(path, type);
            });

            card.querySelector('.material-delete').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteMaterial(id);
            });
        });
    },

    getTypeLabel(type) {
        const labels = {
            'background': '背景',
            'logo': 'Logo',
            'decoration': '裝飾'
        };
        return labels[type] || type;
    },

    getTypeColor(type) {
        const colors = {
            'background': 'bg-blue-100 text-blue-800',
            'logo': 'bg-indigo-100 text-indigo-800',
            'decoration': 'bg-cyan-100 text-cyan-800'
        };
        return colors[type] || 'bg-stone-100 text-stone-700';
    },

    handleFileUpload(e) {
        const file = e.target.files[0];
        if (file) {
            this.showUploadTypeModal(file);
        }
        e.target.value = '';
    },

    showUploadTypeModal(file) {
        // 顯示類型選擇
        const typeSelect = document.getElementById('material-type-select');
        const confirmBtn = document.getElementById('material-upload-confirm');
        const typeModal = document.getElementById('material-type-modal');

        if (!typeModal) {
            // 如果沒有類型選擇彈窗，預設用 decoration
            this.uploadFile(file, 'decoration');
            return;
        }

        typeModal.classList.remove('hidden');

        const handleConfirm = async () => {
            const type = typeSelect.value;
            typeModal.classList.add('hidden');
            confirmBtn.removeEventListener('click', handleConfirm);
            await this.uploadFile(file, type);
        };

        confirmBtn.addEventListener('click', handleConfirm);
    },

    async uploadFile(file, type = 'decoration') {
        try {
            App.showToast('上傳中...', 'info');
            await API.uploadMaterial(file, type, file.name);
            await this.loadMaterials();
            App.showToast('素材已上傳', 'success');
        } catch (err) {
            App.showToast('上傳失敗：' + err.message, 'error');
        }
    },

    useMaterial(path, type) {
        if (type === 'logo') {
            Editor.setLogo(path);
            App.showToast('Logo 已套用', 'success');
        } else if (type === 'background') {
            Editor.canvas.setBackgroundImage(path, () => {
                Editor.canvas.renderAll();
            }, { crossOrigin: 'anonymous' });
            App.showToast('背景已套用', 'success');
        } else {
            // decoration - 加入為圖片物件
            fabric.Image.fromURL(path, (img) => {
                img.set({
                    left: 100,
                    top: 100,
                    scaleX: 0.5,
                    scaleY: 0.5,
                    customType: 'decoration',
                    customName: '裝飾'
                });
                Editor.canvas.add(img);
                Editor.canvas.setActiveObject(img);
                Editor.canvas.renderAll();
                Editor.updateLayersPanel();
            }, { crossOrigin: 'anonymous' });
            App.showToast('裝飾已加入', 'success');
        }
        this.closeModal();
    },

    async deleteMaterial(id) {
        // 使用確認彈窗
        const confirmed = await ProjectManager.showConfirmModal('確定要刪除此素材嗎？');
        if (!confirmed) return;

        try {
            await API.deleteMaterial(id);
            await this.loadMaterials();
            App.showToast('素材已刪除', 'success');
        } catch (err) {
            App.showToast('刪除失敗：' + err.message, 'error');
        }
    }
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('materials-modal')) {
        MaterialManager.init();
    }
});
