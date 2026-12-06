// 訂閱管理模組
const Subscription = {
    status: null, // { plan, status, expiresAt, usage: { projects, materials, limit } }
    TRIAL_LIMIT: 5,

    /**
     * 載入訂閱狀態
     */
    async loadStatus() {
        try {
            const res = await fetch('/api/subscription/status', {
                headers: { 'Authorization': `Bearer ${API.token}` }
            });
            if (res.ok) {
                this.status = await res.json();
            }
        } catch (err) {
            console.error('載入訂閱狀態失敗:', err);
        }
        return this.status;
    },

    /**
     * 是否為付費用戶
     */
    isPaid() {
        return this.status &&
            this.status.status === 'active' &&
            (this.status.plan === 'monthly' || this.status.plan === 'yearly');
    },

    /**
     * 取得方案顯示名稱
     */
    getPlanName() {
        if (!this.status) return '試用版';
        switch (this.status.plan) {
            case 'monthly': return '月訂閱';
            case 'yearly': return '年訂閱';
            default: return '試用版';
        }
    },

    /**
     * 檢查專案額度（前端預檢）
     */
    canCreateProject() {
        if (this.isPaid()) return true;
        if (!this.status) return true; // 尚未載入，讓後端判斷
        return this.status.usage.projects < this.TRIAL_LIMIT;
    },

    /**
     * 檢查素材額度（前端預檢）
     */
    canUploadMaterial() {
        if (this.isPaid()) return true;
        if (!this.status) return true;
        return this.status.usage.materials < this.TRIAL_LIMIT;
    },

    /**
     * 檢查匯出額度
     */
    canExport(count) {
        if (this.isPaid()) return true;
        return count <= this.TRIAL_LIMIT;
    },

    /**
     * 顯示升級提示彈窗
     */
    showUpgradePrompt(message) {
        const overlay = document.createElement('div');
        overlay.className = 'fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4';
        overlay.innerHTML = `
            <div class="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl text-center" 
                 style="border: 2px solid var(--tint, #007AFF);">
                <div class="text-5xl mb-4">⭐</div>
                <h3 class="text-xl font-bold mb-3" style="color: #222;">升級訂閱</h3>
                <p class="text-gray-600 mb-6">${message}</p>
                <div class="space-y-3">
                    <a href="/pricing" 
                       class="block w-full py-3 rounded-xl font-bold text-white text-center"
                       style="background: var(--tint, #007AFF);">
                        查看訂閱方案
                    </a>
                    <button onclick="this.closest('.fixed').remove()" 
                            class="block w-full py-3 rounded-xl font-medium text-gray-500 hover:bg-gray-100 transition">
                        稍後再說
                    </button>
                </div>
            </div>
        `;
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });
        document.body.appendChild(overlay);
    },

    /**
     * 更新 UI 上的訂閱狀態標記
     */
    updateStatusBadge() {
        const badge = document.getElementById('subscription-badge');
        if (!badge) return;

        if (this.isPaid()) {
            badge.textContent = `⭐ ${this.getPlanName()}`;
            badge.className = 'text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium';
        } else {
            badge.textContent = '試用版';
            badge.className = 'text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium';
        }
        badge.classList.remove('hidden');
    }
};
