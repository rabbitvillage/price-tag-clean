// 主應用程式控制器
const App = {
    async init() {
        Auth.init();
        Editor.init();

        // 檢查登入狀態
        const isLoggedIn = await Auth.checkAuth();
        if (isLoggedIn) {
            this.showEditor();
        } else {
            this.showAuth();
        }
    },

    showAuth() {
        document.getElementById('auth-view').classList.remove('hidden');
        document.getElementById('editor-view').classList.add('hidden');
    },

    async showEditor() {
        document.getElementById('auth-view').classList.add('hidden');
        document.getElementById('editor-view').classList.remove('hidden');

        // 載入自定義字型
        await Fonts.init();
        Editor.updateFontSelector();
    },

    showToast(message, type = 'info') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `fixed bottom-6 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full text-white font-medium transition-all duration-300 z-50 show ${type}`;

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
};

// 初始化
document.addEventListener('DOMContentLoaded', () => App.init());

