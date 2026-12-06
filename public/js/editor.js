// Canvas 編輯器模組 v2 - 標準化價格牌模板
const Editor = {
    canvas: null,
    currentProjectId: null,
    snapThreshold: 10,
    canvasWidth: 1050,   // A5 橫向: 210mm (放大版)
    canvasHeight: 744,   // A5 橫向: 148mm (放大版)

    // 價格牌資料模型
    priceTagData: {
        productName: '商品名稱',
        originalPrice: 100,
        salePrice: 79,
        note: '',
        logoUrl: null
    },

    // 模板元素參照
    elements: {
        logo: null,
        productName: null,
        saleLabel: null,
        originalPrice: null,
        salePrice: null,
        salePriceUnit: null,
        salePriceBox: null,
        note: null
    },

    init() {
        this.initCanvas();
        this.initToolbar();
        this.initDataInputs();
        this.initKeyboardShortcuts();
        this.initAddLayerUI();
        this.restoreOrCreateTemplate();

        // 監聽視窗大小變化，動態縮放 Canvas
        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => this.fitCanvasToView(), 150);
        });
    },

    // 恢復上次專案，若無存檔則建立預設模板
    async restoreOrCreateTemplate() {
        const lastProjectId = localStorage.getItem('currentProjectId');
        let restored = false;

        // 只有在已登入的狀態下才嘗試載入上次專案
        if (lastProjectId && API.token) {
            try {
                await this.load(lastProjectId);
                restored = true;
            } catch (err) {
                localStorage.removeItem('currentProjectId');
            }
        }

        if (!restored) {
            this.createTemplate();
        }

        // 等畫布載入完成後再縮放
        this.fitCanvasToView();
    },

    initCanvas() {
        this.canvas = new fabric.Canvas('main-canvas', {
            width: this.canvasWidth,
            height: this.canvasHeight,
            backgroundColor: '#ffffff', // 白色背景
            selection: true,
            preserveObjectStacking: true
        });

        this.canvas.on('object:moving', (e) => this.handleSnapping(e));
        this.canvas.on('object:modified', () => this.hideGuides());
        this.canvas.on('selection:created', (e) => this.onSelectionChange(e));
        this.canvas.on('selection:updated', (e) => this.onSelectionChange(e));
        this.canvas.on('selection:cleared', () => this.onSelectionClear());
    },

    // 動態縮放 Canvas 以適應容器
    fitCanvasToView() {
        // 延遲到下一幀，確保 flex 佈局已完成
        requestAnimationFrame(() => {
            const container = document.getElementById('canvas-container');
            const wrapper = document.getElementById('canvas-wrapper');
            if (!container || !wrapper) return;

            // 先重設，避免 wrapper 影響容器測量
            wrapper.style.transform = 'none';
            wrapper.style.marginRight = '0';
            wrapper.style.marginBottom = '0';

            // 取得容器可用空間（扣除 padding）
            const style = getComputedStyle(container);
            const paddingX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
            const paddingY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
            const availW = container.clientWidth - paddingX;
            const availH = container.clientHeight - paddingY;

            // 安全檢查：容器尚未完成佈局
            if (availW <= 0 || availH <= 0) {
                // 再等一幀重試
                requestAnimationFrame(() => this.fitCanvasToView());
                return;
            }

            // 計算縮放比例（不超過 1，避免放大模糊）
            const scale = Math.min(availW / this.canvasWidth, availH / this.canvasHeight, 1);

            if (scale < 1) {
                wrapper.style.transform = `scale(${scale})`;
                // 負邊距補償：讓佈局框 = 視覺大小，flex 置中才正確
                wrapper.style.marginRight = -(this.canvasWidth * (1 - scale)) + 'px';
                wrapper.style.marginBottom = -(this.canvasHeight * (1 - scale)) + 'px';
            }
        });
    },

    // 建立標準化價格牌模板
    createTemplate() {
        this.canvas.clear();
        this.canvas.setBackgroundColor('#ffffff', () => { });  // 白色背景

        // 特價標籤區 (左側大字)
        this.elements.saleLabel = new fabric.Text('特價', {
            left: 50,
            top: 230,
            fontFamily: 'Noto Sans TC, sans-serif',
            fontSize: 130,
            fontWeight: 900,
            fill: '#C26054',
            shadow: new fabric.Shadow({
                color: 'rgba(0,0,0,0.3)',
                blur: 5,
                offsetX: 4,
                offsetY: 4
            }),
            customType: 'saleLabel',
            customName: '特價標籤',
            selectable: true
        });

        // 商品名稱 (右上)
        this.elements.productName = new fabric.IText(this.priceTagData.productName, {
            left: 500,
            top: 60,
            fontFamily: 'Noto Sans TC, sans-serif',
            fontSize: 60,
            fontWeight: 700,
            fill: '#222222',
            customType: 'productName',
            customName: '商品名稱',
            selectable: true
        });

        // 原價 (左下)
        this.elements.originalPrice = new fabric.Text(`原價 ${this.priceTagData.originalPrice}`, {
            left: 50,
            top: 530,
            fontFamily: 'Noto Sans TC, sans-serif',
            fontSize: 45,
            fontWeight: 500,
            fill: '#333',
            customType: 'originalPrice',
            customName: '原價',
            selectable: true
        });

        // 特價金額框 (右下紅框)
        this.elements.salePriceBox = new fabric.Rect({
            left: 480,
            top: 350,
            width: 480,
            height: 350,
            fill: 'transparent',
            stroke: '#C26054',
            strokeWidth: 7,
            rx: 10,
            ry: 10,
            customType: 'salePriceBox',
            customName: '價格框',
            selectable: true
        });

        // 特價金額 (大數字)
        this.elements.salePrice = new fabric.Text(String(this.priceTagData.salePrice), {
            left: 560,
            top: 395,
            fontFamily: 'Noto Sans TC, sans-serif',
            fontSize: 225,
            fontWeight: 900,
            fill: '#C26054',
            customType: 'salePrice',
            customName: '特價金額',
            selectable: true
        });

        // 元 (貨幣單位)
        this.elements.salePriceUnit = new fabric.Text('元', {
            left: 875,
            top: 550,
            fontFamily: 'Noto Sans TC, sans-serif',
            fontSize: 60,
            fontWeight: 700,
            fill: '#C26054',
            customType: 'salePriceUnit',
            customName: '單位',
            selectable: true
        });

        // Logo 佔位區 (左上)
        this.elements.logo = new fabric.Rect({
            left: 50,
            top: 50,
            width: 150,
            height: 150,
            fill: '#eee',
            stroke: '#aaa',
            strokeWidth: 2,
            strokeDashArray: [6, 6],
            rx: 10,
            ry: 10,
            customType: 'logoPlaceholder',
            customName: 'Logo',
            selectable: true
        });

        // 加入所有元素到 Canvas
        this.canvas.add(this.elements.salePriceBox);
        this.canvas.add(this.elements.saleLabel);
        this.canvas.add(this.elements.productName);
        this.canvas.add(this.elements.originalPrice);
        this.canvas.add(this.elements.salePrice);
        this.canvas.add(this.elements.salePriceUnit);
        this.canvas.add(this.elements.logo);

        this.canvas.renderAll();
        this.updateLayersPanel();
    },

    // 更新價格牌資料
    updatePriceTag(data) {
        if (data.productName !== undefined) {
            this.priceTagData.productName = data.productName;
            this.elements.productName.set('text', data.productName);
        }
        if (data.originalPrice !== undefined) {
            this.priceTagData.originalPrice = data.originalPrice;
            this.elements.originalPrice.set('text', `原價 ${data.originalPrice}`);
        }
        if (data.salePrice !== undefined) {
            this.priceTagData.salePrice = data.salePrice;
            this.elements.salePrice.set('text', String(data.salePrice));
        }
        this.canvas.renderAll();
    },

    // 上傳並設定 Logo
    setLogo(imageUrl) {
        fabric.Image.fromURL(imageUrl, (img) => {
            const scale = Math.min(120 / img.width, 120 / img.height);
            img.set({
                left: 40,
                top: 40,
                scaleX: scale,
                scaleY: scale,
                customType: 'logo',
                customName: 'Logo'
            });

            // 移除佔位區
            if (this.elements.logo) {
                this.canvas.remove(this.elements.logo);
            }
            this.elements.logo = img;
            this.canvas.add(img);
            this.canvas.renderAll();
            this.updateLayersPanel();
        }, { crossOrigin: 'anonymous' });
    },

    handleSnapping(e) {
        const obj = e.target;
        const canvasCenterX = this.canvasWidth / 2;
        const canvasCenterY = this.canvasHeight / 2;

        const objCenterX = obj.left + (obj.width * obj.scaleX) / 2;
        const objCenterY = obj.top + (obj.height * obj.scaleY) / 2;
        const objRight = obj.left + obj.width * obj.scaleX;
        const objBottom = obj.top + obj.height * obj.scaleY;

        let snappedX = false;
        let snappedY = false;

        // 置中吸附 (水平)
        if (Math.abs(objCenterX - canvasCenterX) < this.snapThreshold) {
            obj.left = canvasCenterX - (obj.width * obj.scaleX) / 2;
            this.showGuide('v', canvasCenterX);
            snappedX = true;
        }

        // 置中吸附 (垂直)
        if (Math.abs(objCenterY - canvasCenterY) < this.snapThreshold) {
            obj.top = canvasCenterY - (obj.height * obj.scaleY) / 2;
            this.showGuide('h', canvasCenterY);
            snappedY = true;
        }

        // 邊緣吸附
        if (Math.abs(obj.left) < this.snapThreshold) {
            obj.left = 0;
            this.showGuide('v', 0);
            snappedX = true;
        }
        if (Math.abs(objRight - this.canvasWidth) < this.snapThreshold) {
            obj.left = this.canvasWidth - obj.width * obj.scaleX;
            this.showGuide('v', this.canvasWidth);
            snappedX = true;
        }
        if (Math.abs(obj.top) < this.snapThreshold) {
            obj.top = 0;
            this.showGuide('h', 0);
            snappedY = true;
        }
        if (Math.abs(objBottom - this.canvasHeight) < this.snapThreshold) {
            obj.top = this.canvasHeight - obj.height * obj.scaleY;
            this.showGuide('h', this.canvasHeight);
            snappedY = true;
        }

        if (!snappedX) this.hideGuide('v');
        if (!snappedY) this.hideGuide('h');
    },

    showGuide(type, position) {
        const guide = document.getElementById(`guide-${type}`);
        guide.style.opacity = '1';
        if (type === 'h') {
            guide.style.top = `${position}px`;
        } else {
            guide.style.left = `${position}px`;
        }
    },

    hideGuide(type) {
        document.getElementById(`guide-${type}`).style.opacity = '0';
    },

    hideGuides() {
        this.hideGuide('h');
        this.hideGuide('v');
    },

    initToolbar() {
        const fileUpload = document.getElementById('file-upload');

        // Logo 上傳
        document.getElementById('add-logo').addEventListener('click', () => {
            fileUpload.dataset.uploadType = 'logo';
            fileUpload.click();
        });

        // 重置模板
        document.getElementById('reset-template').addEventListener('click', async () => {
            const confirmed = await ProjectManager.showConfirmModal('確定要重置模板嗎？所有未保存修改將會遺失。', '確認重置？', '重置');
            if (confirmed) {
                this.createTemplate();
                App.showToast('模板已重置', 'info');
            }
        });

        // 檔案上傳處理
        fileUpload.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                if (fileUpload.dataset.uploadType === 'logo') {
                    this.setLogo(event.target.result);
                    App.showToast('Logo 已更新', 'success');
                }
            };
            reader.readAsDataURL(file);
            fileUpload.value = '';
        });

        // 儲存
        document.getElementById('btn-save').addEventListener('click', () => this.save());

        // 匯出
        document.getElementById('btn-export').addEventListener('click', () => this.export());


        // 新增畫布（帶確認）
        document.getElementById('btn-new-canvas').addEventListener('click', () => this.confirmNewCanvas());
        this.initNewCanvasModal();

        // 批量導入
        document.getElementById('btn-batch').addEventListener('click', () => Batch.openModal());

        // 字型選擇器
        this.initFontSelector();
    },

    /**
     * 初始化字型選擇器
     */
    initFontSelector() {
        const selector = document.getElementById('font-selector');
        if (!selector) return;

        // 切換字型時，更新所有選中的文字物件
        selector.addEventListener('change', (e) => {
            const fontFamily = e.target.value;
            if (!this.canvas) return;

            const activeObjects = this.canvas.getActiveObjects();
            let changed = false;

            activeObjects.forEach(obj => {
                if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') {
                    obj.set('fontFamily', fontFamily);
                    changed = true;
                }
            });

            if (changed) {
                this.canvas.requestRenderAll();
                App.showToast('字型已更新', 'success');
            }
        });
    },

    /**
     * 更新字型選擇器下拉選單（載入自定義字型後呼叫）
     */
    updateFontSelector() {
        const selector = document.getElementById('font-selector');
        if (!selector) return;

        // 記住目前選取值
        const currentValue = selector.value;

        // 用 Fonts 模組重建 options
        selector.innerHTML = Fonts.buildFontOptions(currentValue);
    },

    initNewCanvasModal() {
        const modal = document.getElementById('new-canvas-modal');

        // 儲存後新增
        document.getElementById('new-canvas-save').addEventListener('click', async () => {
            modal.classList.add('hidden');
            await this.save();
            App.showToast('已儲存', 'success');
            this.newProject();
        });

        // 捨棄並新增
        document.getElementById('new-canvas-discard').addEventListener('click', () => {
            modal.classList.add('hidden');
            this.newProject();
            App.showToast('已建立新畫布', 'info');
        });

        // 取消
        document.getElementById('new-canvas-cancel').addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        // 點背景關閉
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.add('hidden');
        });
    },

    confirmNewCanvas() {
        // 如果畫布是空的或只有預設模板，直接新增
        const objects = this.canvas.getObjects();
        if (objects.length === 0) {
            this.newProject();
            App.showToast('已建立新畫布', 'info');
            return;
        }
        // 否則顯示確認彈窗
        document.getElementById('new-canvas-modal').classList.remove('hidden');
    },

    initDataInputs() {
        // 商品名稱輸入
        const productNameInput = document.getElementById('input-product-name');
        productNameInput.addEventListener('input', (e) => {
            this.updatePriceTag({ productName: e.target.value });
        });

        // 原價輸入
        const originalPriceInput = document.getElementById('input-original-price');
        originalPriceInput.addEventListener('input', (e) => {
            this.updatePriceTag({ originalPrice: e.target.value });
        });

        // 特價輸入
        const salePriceInput = document.getElementById('input-sale-price');
        salePriceInput.addEventListener('input', (e) => {
            this.updatePriceTag({ salePrice: e.target.value });
        });
    },

    onSelectionChange(e) {
        const obj = e.selected[0];
        this.updateLayersPanel();

        // 同步字型選擇器
        if (obj && (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text')) {
            const selector = document.getElementById('font-selector');
            if (selector) {
                selector.value = obj.fontFamily || 'Noto Sans TC, sans-serif';
            }
        }
    },

    onSelectionClear() {
        this.updateLayersPanel();
    },

    updateLayersPanel() {
        const panel = document.getElementById('layers-panel');
        const objects = this.canvas.getObjects().slice().reverse();
        const activeObj = this.canvas.getActiveObject();

        if (objects.length === 0) {
            panel.innerHTML = '<p class="text-slate-500 text-sm italic">尚無圖層</p>';
            return;
        }

        panel.innerHTML = objects.map((obj, index) => {
            const isActive = obj === activeObj;
            const name = obj.customName || `物件 ${objects.length - index}`;
            const typeIcon = this.getTypeIcon(obj.customType || obj.type);
            const canvasIndex = this.canvas.getObjects().indexOf(obj);
            const isTextType = obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text';
            const colorPickerHtml = isTextType
                ? `<input type="color" class="layer-color-picker" data-index="${canvasIndex}" value="${obj.fill || '#222222'}" title="文字顏色">`
                : '';

            return `
                <div class="layer-item ${isActive ? 'active' : ''}" 
                     data-index="${canvasIndex}"
                     draggable="true">
                    <span class="layer-drag-handle">⋮⋮</span>
                    <span class="layer-icon">${typeIcon}</span>
                    <span class="layer-name">${name}</span>
                    ${colorPickerHtml}
                    <button class="layer-delete-btn" data-index="${canvasIndex}" title="刪除此圖層">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                        </svg>
                    </button>
                </div>
            `;
        }).join('');

        // 色彩選取器
        panel.querySelectorAll('.layer-color-picker').forEach(picker => {
            picker.addEventListener('input', (e) => {
                e.stopPropagation();
                const index = parseInt(picker.dataset.index);
                const obj = this.canvas.getObjects()[index];
                if (obj) {
                    obj.set('fill', e.target.value);
                    this.canvas.renderAll();
                }
            });
            picker.addEventListener('change', (e) => {
                e.stopPropagation();
                if (this.currentProjectId) this.save();
            });
            // 防止點擊色彩選取器時觸發圖層選取
            picker.addEventListener('click', (e) => e.stopPropagation());
        });

        // 刪除按鈕
        panel.querySelectorAll('.layer-delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                const obj = this.canvas.getObjects()[index];
                if (obj) {
                    this.canvas.remove(obj);
                    this.canvas.discardActiveObject();
                    this.canvas.renderAll();
                    this.updateLayersPanel();
                    // 自動存檔（如果有專案 ID）
                    if (this.currentProjectId) this.save();
                }
            });
        });

        // 點擊選取
        panel.querySelectorAll('.layer-item').forEach(item => {
            item.addEventListener('click', () => {
                const index = parseInt(item.dataset.index);
                const obj = this.canvas.getObjects()[index];
                if (obj) {
                    this.canvas.setActiveObject(obj);
                    this.canvas.renderAll();
                    // 確保焦點離開 input/textarea，讓 Del 鍵可觸發刪除
                    document.activeElement?.blur();
                }
            });

            // 拖曳開始
            item.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', item.dataset.index);
                item.classList.add('dragging');
            });

            // 拖曳結束
            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
            });

            // 允許放置
            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                item.classList.add('drag-over');
            });

            item.addEventListener('dragleave', () => {
                item.classList.remove('drag-over');
            });

            // 放置處理
            item.addEventListener('drop', (e) => {
                e.preventDefault();
                item.classList.remove('drag-over');

                const fromIndex = parseInt(e.dataTransfer.getData('text/plain'));
                const toIndex = parseInt(item.dataset.index);

                if (fromIndex !== toIndex) {
                    this.reorderLayer(fromIndex, toIndex);
                }
            });
        });
    },

    // 重新排序圖層
    reorderLayer(fromIndex, toIndex) {
        const objects = this.canvas.getObjects();
        const obj = objects[fromIndex];

        if (!obj) return;

        // 移動物件到新位置
        if (toIndex > fromIndex) {
            // 往上移（在畫布中往後）
            obj.moveTo(toIndex);
        } else {
            // 往下移（在畫布中往前）
            obj.moveTo(toIndex);
        }

        this.canvas.renderAll();
        this.updateLayersPanel();
    },

    getTypeIcon(type) {
        const icons = {
            'logo': '🏪',
            'logoPlaceholder': '🏪',
            'productName': '📝',
            'saleLabel': '🔥',
            'originalPrice': '💰',
            'salePrice': '💲',
            'salePriceUnit': '¥',
            'salePriceBox': '⬜',
            'image': '🖼️',
            'customText': '🔤',
            'customRect': '⬜',
            'customCircle': '⭕'
        };
        return icons[type] || '📦';
    },

    // 新增圖層功能
    addLayer(type) {
        let obj;
        const centerX = this.canvasWidth / 2;
        const centerY = this.canvasHeight / 2;

        switch (type) {
            case 'text':
                obj = new fabric.IText('雙擊編輯', {
                    left: centerX - 80,
                    top: centerY - 25,
                    fontFamily: 'Noto Sans TC, sans-serif',
                    fontSize: 40,
                    fontWeight: 500,
                    fill: '#222222',
                    customType: 'customText',
                    customName: `文字 ${this.canvas.getObjects().length + 1}`,
                    selectable: true
                });
                break;

            case 'rect':
                obj = new fabric.Rect({
                    left: centerX - 75,
                    top: centerY - 50,
                    width: 150,
                    height: 100,
                    fill: '#e8e0d4',
                    stroke: '#8B7355',
                    strokeWidth: 2,
                    rx: 8,
                    ry: 8,
                    customType: 'customRect',
                    customName: `矩形 ${this.canvas.getObjects().length + 1}`,
                    selectable: true
                });
                break;

            case 'circle':
                obj = new fabric.Circle({
                    left: centerX - 50,
                    top: centerY - 50,
                    radius: 50,
                    fill: '#e8e0d4',
                    stroke: '#8B7355',
                    strokeWidth: 2,
                    customType: 'customCircle',
                    customName: `圓形 ${this.canvas.getObjects().length + 1}`,
                    selectable: true
                });
                break;

            case 'image':
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/*';
                input.onchange = (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                        fabric.Image.fromURL(ev.target.result, (img) => {
                            // 按比例縮放，最大 300px
                            const maxSize = 300;
                            const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
                            img.set({
                                left: centerX - (img.width * scale) / 2,
                                top: centerY - (img.height * scale) / 2,
                                scaleX: scale,
                                scaleY: scale,
                                customType: 'image',
                                customName: `圖片 ${this.canvas.getObjects().length + 1}`,
                                selectable: true
                            });
                            this.canvas.add(img);
                            this.canvas.setActiveObject(img);
                            this.canvas.renderAll();
                            this.updateLayersPanel();
                            if (this.currentProjectId) this.save();
                        });
                    };
                    reader.readAsDataURL(file);
                };
                input.click();
                return; // image is async, skip the add below
        }

        if (obj) {
            this.canvas.add(obj);
            this.canvas.setActiveObject(obj);
            this.canvas.renderAll();
            this.updateLayersPanel();
            if (this.currentProjectId) this.save();
        }
    },

    // 新增圖層 UI 下拉選單
    initAddLayerUI() {
        const btn = document.getElementById('btn-add-layer');
        const menu = document.getElementById('add-layer-menu');
        if (!btn || !menu) return;

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            menu.classList.toggle('hidden');
        });

        // 點擊其他地方關閉
        document.addEventListener('click', () => {
            menu.classList.add('hidden');
        });

        menu.querySelectorAll('[data-layer-type]').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const type = item.dataset.layerType;
                this.addLayer(type);
                menu.classList.add('hidden');
            });
        });
    },

    initKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && !e.target.matches('input, textarea')) {
                this.deleteSelected();
            }
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.save();
            }
        });
    },

    // 刪除選取的元件（支援多選）
    deleteSelected() {
        const objects = this.canvas.getActiveObjects();
        if (objects.length === 0) return;

        objects.forEach(obj => this.canvas.remove(obj));
        this.canvas.discardActiveObject();
        this.canvas.renderAll();
        this.updateLayersPanel();
        if (this.currentProjectId) this.save();
    },

    async save() {
        if (!this.currentProjectId) {
            const name = document.getElementById('project-name').value || '未命名專案';
            try {
                const project = await API.createProject(name);
                this.currentProjectId = project.id;
                localStorage.setItem('currentProjectId', project.id);
            } catch (err) {
                App.showToast('建立專案失敗', 'error');
                return;
            }
        }

        try {
            const canvasJson = this.canvas.toJSON(['customType', 'customName']);
            const thumbnail = this.canvas.toDataURL({ format: 'jpeg', quality: 0.3, multiplier: 0.25 });

            await API.saveProject(this.currentProjectId, {
                name: document.getElementById('project-name').value,
                canvasJson,
                thumbnail
            });

            App.showToast('專案已儲存', 'success');
        } catch (err) {
            App.showToast('儲存失敗：' + err.message, 'error');
        }
    },

    async load(projectId) {
        try {
            const project = await API.getProject(projectId);
            this.currentProjectId = project.id;
            localStorage.setItem('currentProjectId', project.id);
            document.getElementById('project-name').value = project.name;

            if (project.canvas_json) {
                await new Promise((resolve) => {
                    this.canvas.loadFromJSON(project.canvas_json, () => {
                        this.canvas.renderAll();
                        this.updateLayersPanel();
                        resolve();
                    });
                });
            }

            // 關閉專案管理視窗
            if (typeof ProjectManager !== 'undefined') {
                ProjectManager.closeModal();
            }
            App.showToast('專案已載入', 'success');
        } catch (err) {
            App.showToast('載入失敗：' + err.message, 'error');
            throw err;
        }
    },

    newProject() {
        this.currentProjectId = null;
        localStorage.removeItem('currentProjectId');
        document.getElementById('project-name').value = '未命名專案';
        document.getElementById('input-product-name').value = '';
        document.getElementById('input-original-price').value = '';
        document.getElementById('input-sale-price').value = '';
        this.priceTagData = {
            productName: '商品名稱',
            originalPrice: 100,
            salePrice: 79,
            note: '',
            logoUrl: null
        };
        this.createTemplate();
        // 關閉專案管理視窗（如果開著）
        if (typeof ProjectManager !== 'undefined') {
            ProjectManager.closeModal();
        }
    },

    export() {
        const dataUrl = this.canvas.toDataURL({
            format: 'png',
            quality: 1,
            multiplier: 2
        });

        const link = document.createElement('a');
        link.download = `${this.priceTagData.productName || '價格牌'}.png`;
        link.href = dataUrl;
        link.click();

        App.showToast('圖片已匯出', 'success');
    },

    // 匯出指定資料的價格牌 (用於批量)
    exportWithData(data) {
        this.updatePriceTag(data);
        this.canvas.renderAll();

        return this.canvas.toDataURL({
            format: 'png',
            quality: 1,
            multiplier: 2
        });
    }
};
