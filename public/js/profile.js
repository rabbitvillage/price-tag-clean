// 帳戶面板模組
const Profile = {
    isOpen: false,

    init() {
        const avatarBtn = document.getElementById('btn-profile-avatar');
        const dropdown = document.getElementById('profile-dropdown');
        const logoutBtn = document.getElementById('profile-logout');

        if (!avatarBtn || !dropdown) return;

        // 點擊頭像切換面板
        avatarBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggle();
        });

        // 點擊外部關閉
        document.addEventListener('click', (e) => {
            if (this.isOpen && !dropdown.contains(e.target)) {
                this.close();
            }
        });

        // ESC 關閉
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });

        // 面板中的登出
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                this.close();
                Auth.logout();
            });
        }
    },

    toggle() {
        this.isOpen ? this.close() : this.open();
    },

    open() {
        const dropdown = document.getElementById('profile-dropdown');
        dropdown.classList.remove('hidden');
        // trigger animation
        requestAnimationFrame(() => {
            dropdown.classList.add('show');
        });
        this.isOpen = true;
    },

    close() {
        const dropdown = document.getElementById('profile-dropdown');
        dropdown.classList.remove('show');
        setTimeout(() => dropdown.classList.add('hidden'), 200);
        this.isOpen = false;
    },

    /**
     * 從 email 生成色彩哈希
     */
    getAvatarColor(email) {
        let hash = 0;
        for (let i = 0; i < email.length; i++) {
            hash = email.charCodeAt(i) + ((hash << 5) - hash);
        }
        const colors = [
            '#D4813A', '#6B7A9E', '#5A9E5C', '#C26054', '#9B7EC8',
            '#E8956A', '#4A8B94', '#C07030', '#7D8DB2', '#D4A06A'
        ];
        return colors[Math.abs(hash) % colors.length];
    },

    /**
     * 取得 email 首字母
     */
    getInitial(email) {
        return (email || '?')[0].toUpperCase();
    },

    /**
     * 更新面板資訊（登入後呼叫）
     */
    update(user) {
        if (!user) return;

        const avatarBtn = document.getElementById('btn-profile-avatar');
        const avatarLetter = document.getElementById('profile-avatar-letter');
        const avatarLarge = document.getElementById('profile-avatar-large');
        const avatarLargeLetter = document.getElementById('profile-avatar-large-letter');
        const emailEl = document.getElementById('profile-email');
        const storeEl = document.getElementById('profile-store');
        const planEl = document.getElementById('profile-plan');
        const dateEl = document.getElementById('profile-date');

        const initial = this.getInitial(user.email);
        const color = this.getAvatarColor(user.email);

        // 頂部小頭像
        if (avatarBtn) {
            avatarBtn.style.background = color;
        }
        if (avatarLetter) {
            avatarLetter.textContent = initial;
        }

        // 面板大頭像
        if (avatarLarge) {
            avatarLarge.style.background = color;
        }
        if (avatarLargeLetter) {
            avatarLargeLetter.textContent = initial;
        }

        // 用戶資訊
        if (emailEl) emailEl.textContent = user.email;
        if (storeEl) {
            storeEl.textContent = user.storeName || '未設定店名';
            storeEl.style.opacity = user.storeName ? '1' : '0.5';
        }

        // 訂閱狀態
        if (planEl) {
            const planMap = {
                'trial': { text: '🆓 試用版', cls: 'bg-gray-100 text-gray-600' },
                'monthly': { text: '⭐ 月訂閱', cls: 'bg-blue-100 text-blue-700' },
                'yearly': { text: '⭐ 年訂閱', cls: 'bg-blue-100 text-blue-700' }
            };
            const plan = planMap[user.subscriptionPlan] || planMap['trial'];
            planEl.textContent = plan.text;
            planEl.className = `inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${plan.cls}`;
        }

        // 加入日期
        if (dateEl && user.createdAt) {
            const date = new Date(user.createdAt);
            dateEl.textContent = `加入於 ${date.toLocaleDateString('zh-TW')}`;
        }
    },

    /**
     * 顯示歡迎提示
     */
    showWelcome(user) {
        if (!user) return;
        const name = user.storeName || user.email.split('@')[0];
        App.showToast(`歡迎回來，${name}！`, 'success');
    }
};
