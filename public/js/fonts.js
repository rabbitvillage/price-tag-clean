/**
 * 字型管理模組
 * 負責載入自定義字型並提供字型選擇清單
 */
const Fonts = {
    // 內建字型（系統預設 + Google Fonts）
    builtinFonts: [
        { name: 'Noto Sans TC', family: 'Noto Sans TC, sans-serif', builtin: true },
        { name: 'Zen Kaku Gothic New', family: 'Zen Kaku Gothic New, sans-serif', builtin: true }
    ],

    // 自定義字型（從 API 載入）
    customFonts: [],

    // 已注入的 @font-face 追蹤
    injectedFamilies: new Set(),

    /**
     * 初始化：載入用戶可用的自定義字型
     */
    async init() {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const res = await fetch('/api/fonts', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!res.ok) return;

            const data = await res.json();
            this.customFonts = data.fonts || [];

            // 動態注入 @font-face
            this.customFonts.forEach(font => this.injectFontFace(font));
        } catch (err) {
            console.error('載入自定義字型失敗:', err);
        }
    },

    /**
     * 動態注入 @font-face 到 <head>
     */
    injectFontFace(font) {
        if (this.injectedFamilies.has(font.family)) return;

        const formatMap = {
            'woff2': 'woff2',
            'woff': 'woff',
            'ttf': 'truetype',
            'otf': 'opentype'
        };

        const cssFormat = formatMap[font.format] || font.format;

        const style = document.createElement('style');
        style.textContent = `
            @font-face {
                font-family: '${font.family}';
                src: url('${font.url}') format('${cssFormat}');
                font-display: swap;
            }
        `;
        document.head.appendChild(style);
        this.injectedFamilies.add(font.family);
    },

    /**
     * 取得所有可用字型（內建 + 自定義）
     */
    getAllFonts() {
        return [
            ...this.builtinFonts,
            ...this.customFonts.map(f => ({
                name: f.name,
                family: f.family,
                builtin: false
            }))
        ];
    },

    /**
     * 建立字型選擇器 <select> 的 options HTML
     */
    buildFontOptions(selectedFamily) {
        const fonts = this.getAllFonts();
        let html = '';

        // 內建字型群組
        html += '<optgroup label="內建字型">';
        fonts.filter(f => f.builtin).forEach(f => {
            const selected = selectedFamily && selectedFamily.includes(f.name) ? 'selected' : '';
            html += `<option value="${f.family}" ${selected} style="font-family: ${f.family}">${f.name}</option>`;
        });
        html += '</optgroup>';

        // 自定義字型群組
        const customList = fonts.filter(f => !f.builtin);
        if (customList.length > 0) {
            html += '<optgroup label="自定義字型">';
            customList.forEach(f => {
                const selected = selectedFamily && selectedFamily.includes(f.name) ? 'selected' : '';
                html += `<option value="${f.family}" ${selected} style="font-family: ${f.family}">${f.name}</option>`;
            });
            html += '</optgroup>';
        }

        return html;
    }
};
