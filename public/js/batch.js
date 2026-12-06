// 批量導入模組

/**
 * HTML 轉義函數 - 防止 XSS 攻擊
 */
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

const Batch = {
    modal: null,
    csvData: [],
    currentLogoUrl: null,

    init() {
        this.modal = document.getElementById('batch-modal');
        this.initEventListeners();
    },

    initEventListeners() {
        // 關閉 Modal
        document.getElementById('close-batch-modal').addEventListener('click', () => this.closeModal());
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.closeModal();
        });

        // CSV 上傳
        const csvUpload = document.getElementById('csv-upload');
        csvUpload.addEventListener('change', (e) => this.handleCsvUpload(e));

        // 拖放上傳
        const dropZone = document.getElementById('csv-drop-zone');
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
            const file = e.dataTransfer.files[0];
            if (file && file.name.endsWith('.csv')) {
                this.parseCsvFile(file);
            } else {
                App.showToast('請上傳 CSV 檔案', 'error');
            }
        });

        // Logo 上傳
        document.getElementById('batch-logo-upload').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    this.currentLogoUrl = event.target.result;
                    document.getElementById('batch-logo-preview').innerHTML =
                        `<img src="${this.currentLogoUrl}" class="w-full h-full object-contain">`;
                    App.showToast('Logo 已設定', 'success');
                };
                reader.readAsDataURL(file);
            }
        });

        // 開始批量生成
        document.getElementById('btn-start-batch').addEventListener('click', () => this.startBatchGeneration());

        // 下載範例 CSV
        document.getElementById('btn-download-sample').addEventListener('click', () => this.downloadSampleCsv());
    },

    openModal() {
        this.modal.classList.remove('hidden');
        this.csvData = [];
        this.updatePreviewTable();
    },

    closeModal() {
        this.modal.classList.add('hidden');
    },

    handleCsvUpload(e) {
        const file = e.target.files[0];
        if (file) {
            this.parseCsvFile(file);
        }
    },

    parseCsvFile(file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const text = event.target.result;
                this.csvData = this.parseCsv(text);
                this.updatePreviewTable();
                App.showToast(`已載入 ${this.csvData.length} 筆資料`, 'success');
            } catch (err) {
                App.showToast('CSV 解析失敗：' + err.message, 'error');
            }
        };
        reader.readAsText(file, 'UTF-8');
    },

    parseCsv(text) {
        const lines = text.trim().split('\n');
        if (lines.length < 2) {
            throw new Error('CSV 至少需要標題行和一筆資料');
        }

        const headers = lines[0].split(',').map(h => h.trim());
        const requiredHeaders = ['商品名稱', '原價', '特價'];

        for (const required of requiredHeaders) {
            if (!headers.includes(required)) {
                throw new Error(`缺少必要欄位：${required}`);
            }
        }

        const data = [];
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim());
            if (values.length < headers.length) continue;

            const row = {};
            headers.forEach((header, index) => {
                row[header] = values[index];
            });

            // 驗證必填欄位
            if (!row['商品名稱'] || !row['特價']) continue;

            data.push({
                productName: row['商品名稱'],
                originalPrice: row['原價'] || '',
                salePrice: row['特價'],
                note: row['備註'] || ''
            });
        }

        return data;
    },

    updatePreviewTable() {
        const tbody = document.getElementById('batch-preview-table');

        if (this.csvData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-slate-500 py-8">
                        尚未載入資料
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.csvData.map((row, index) => `
            <tr class="border-b border-slate-700">
                <td class="px-4 py-2 text-slate-400">${index + 1}</td>
                <td class="px-4 py-2 text-white">${escapeHtml(row.productName)}</td>
                <td class="px-4 py-2 text-slate-300">${escapeHtml(row.originalPrice)}</td>
                <td class="px-4 py-2 text-red-400 font-bold">${escapeHtml(row.salePrice)}</td>
                <td class="px-4 py-2 text-slate-400">${escapeHtml(row.note)}</td>
            </tr>
        `).join('');

        document.getElementById('batch-count').textContent = `共 ${this.csvData.length} 筆`;
    },

    downloadSampleCsv() {
        const sample = `商品名稱,原價,特價,備註
可樂果量販袋,60,39,限時優惠
洋芋片組合包,80,59,買一送一
綜合堅果罐,150,99,會員專享`;

        const blob = new Blob(['\ufeff' + sample], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = '價格牌範例.csv';
        link.click();
        URL.revokeObjectURL(url);

        App.showToast('範例 CSV 已下載', 'info');
    },

    async startBatchGeneration() {
        if (this.csvData.length === 0) {
            App.showToast('請先上傳 CSV 檔案', 'error');
            return;
        }

        const progressBar = document.getElementById('batch-progress');
        const progressText = document.getElementById('batch-progress-text');
        const progressContainer = document.getElementById('batch-progress-container');

        progressContainer.classList.remove('hidden');
        progressBar.style.width = '0%';

        const images = [];
        let savedCount = 0;

        for (let i = 0; i < this.csvData.length; i++) {
            const data = this.csvData[i];

            // 如果有設定 Logo
            if (this.currentLogoUrl) {
                Editor.setLogo(this.currentLogoUrl);
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            // 更新 Canvas 並匯出圖片
            const dataUrl = Editor.exportWithData(data);
            images.push({
                name: `${data.productName}.png`,
                dataUrl: dataUrl
            });

            // 自動保存專案到資料庫
            try {
                const projectName = data.productName || `批量專案 ${i + 1}`;
                const project = await API.createProject(projectName);

                const canvasJson = Editor.canvas.toJSON(['customType', 'customName']);
                const thumbnail = Editor.canvas.toDataURL({ format: 'jpeg', quality: 0.3, multiplier: 0.25 });

                await API.saveProject(project.id, {
                    name: projectName,
                    canvasJson,
                    thumbnail
                });
                savedCount++;
            } catch (err) {
                console.error(`保存專案 ${data.productName} 失敗:`, err);
            }

            const progress = Math.round(((i + 1) / this.csvData.length) * 100);
            progressBar.style.width = `${progress}%`;
            progressText.textContent = `${i + 1} / ${this.csvData.length}`;

            await new Promise(resolve => setTimeout(resolve, 50));
        }

        // 下載所有圖片
        this.downloadImages(images);

        progressContainer.classList.add('hidden');
        App.showToast(`已生成 ${images.length} 張價格牌，${savedCount} 個專案已保存`, 'success');
    },

    downloadImages(images) {
        if (images.length === 1) {
            // 單張直接下載
            const link = document.createElement('a');
            link.href = images[0].dataUrl;
            link.download = images[0].name;
            link.click();
        } else {
            // 多張逐一下載（簡化版，無 ZIP）
            images.forEach((img, index) => {
                setTimeout(() => {
                    const link = document.createElement('a');
                    link.href = img.dataUrl;
                    link.download = img.name;
                    link.click();
                }, index * 200);
            });
        }
    }
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('batch-modal')) {
        Batch.init();
    }
});
