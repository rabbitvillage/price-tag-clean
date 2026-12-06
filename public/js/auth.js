// 會員認證模組
const Auth = {
    currentUser: null,

    init() {
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        const toggleBtn = document.getElementById('toggle-auth-mode');

        let isLoginMode = true;

        toggleBtn.addEventListener('click', () => {
            isLoginMode = !isLoginMode;
            loginForm.classList.toggle('hidden', !isLoginMode);
            registerForm.classList.toggle('hidden', isLoginMode);
            toggleBtn.textContent = isLoginMode
                ? '還沒有帳號？立即註冊'
                : '已有帳號？立即登入';
        });

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            await this.login(email, password);
        });

        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('register-email').value;
            const password = document.getElementById('register-password').value;
            const storeName = document.getElementById('register-store-name').value;
            await this.register(email, password, storeName);
        });

        // 初始化 Profile 面板
        if (typeof Profile !== 'undefined') {
            Profile.init();
        }

        // 忘記密碼邏輯
        const forgotPasswordLink = document.getElementById('forgot-password-link');
        if (forgotPasswordLink) {
            forgotPasswordLink.addEventListener('click', async (e) => {
                e.preventDefault();
                const { value: email } = await Swal.fire({
                    title: '忘記密碼？',
                    text: '請輸入您註冊的信箱，我們將寄送重設密碼的連結給您。',
                    input: 'email',
                    inputPlaceholder: 'your@email.com',
                    showCancelButton: true,
                    confirmButtonText: '發送重設信',
                    cancelButtonText: '取消',
                    confirmButtonColor: 'var(--tint)',
                    inputValidator: (value) => {
                        if (!value) {
                            return '需要輸入 Email 喔！';
                        }
                    }
                });

                if (email) {
                    try {
                        Swal.showLoading();
                        const result = await API.forgotPassword(email);
                        Swal.fire({
                            icon: 'success',
                            title: '已發送！',
                            text: result.message || '重設信已經發出，請至信箱點擊連結。',
                            confirmButtonColor: 'var(--tint)'
                        });
                    } catch (error) {
                        Swal.fire({
                            icon: 'error',
                            title: '發送失敗',
                            text: error.message || '無法處理您的請求，請稍後再試。',
                            confirmButtonColor: 'var(--tint)'
                        });
                    }
                }
            });
        }

        // 初始化時檢查 IP 是否被封鎖
        this.checkIPStatus();
    },

    showError(message) {
        const errorDiv = document.getElementById('auth-error');
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
        setTimeout(() => errorDiv.classList.add('hidden'), 5000);
    },

    async checkAuth() {
        if (!API.token) return false;

        try {
            this.currentUser = await API.getMe();
            // 載入訂閱狀態
            if (typeof Subscription !== 'undefined') {
                await Subscription.loadStatus();
                Subscription.updateStatusBadge();
            }
            // 更新 Profile 面板
            if (typeof Profile !== 'undefined') {
                Profile.update(this.currentUser);
            }
            return true;
        } catch (err) {
            // 靜默清除過期 token，不顯示任何錯誤
            API.setToken(null);
            return false;
        }
    },

    async login(email, password) {
        try {
            const result = await API.login(email, password);
            API.setToken(result.token);
            this.currentUser = result.user;
            // 載入訂閱狀態
            if (typeof Subscription !== 'undefined') {
                await Subscription.loadStatus();
                Subscription.updateStatusBadge();
            }
            // 更新 Profile 面板
            if (typeof Profile !== 'undefined') {
                Profile.update(this.currentUser);
            }
            App.showEditor();
            // 顯示歡迎提示
            if (typeof Profile !== 'undefined') {
                Profile.showWelcome(this.currentUser);
            } else {
                App.showToast('登入成功！', 'success');
            }
        } catch (err) {
            if (err.message.includes('EMAIL_UNVERIFIED')) {
                // 特殊處理未驗證狀況
                const errorDiv = document.getElementById('auth-error');
                errorDiv.innerHTML = `信箱尚未驗證。沒收到信？<a href="#" id="resend-verification" class="underline font-bold text-amber">重發驗證信</a>`;
                errorDiv.classList.remove('hidden');

                document.getElementById('resend-verification')?.addEventListener('click', async (e) => {
                    e.preventDefault();
                    e.target.textContent = '發送中...';
                    try {
                        const res = await API.resendVerification(email);
                        App.showToast(res.message || '重發成功', 'success');
                        errorDiv.classList.add('hidden');
                    } catch (resendErr) {
                        e.target.textContent = '重發驗證信';
                        App.showToast(resendErr.message || '重發失敗', 'error');
                    }
                });
            } else {
                this.showError(err.message);
            }
        }
    },

    async register(email, password, storeName) {
        try {
            const result = await API.register(email, password, storeName);

            if (result.requireVerification) {
                // 清空表單
                document.getElementById('register-form').reset();
                // 顯示請收信提示
                const formContainer = document.getElementById('register-form').parentElement;
                formContainer.innerHTML = `
                    <div class="text-center py-8">
                        <div class="text-5xl mb-6">✉️</div>
                        <h3 class="text-xl font-bold mb-4 text-charcoal">註冊成功！</h3>
                        <p class="text-[15px] leading-relaxed text-charcoal-light">
                            我們已發送一封驗證信至<br>
                            <span class="font-bold text-charcoal">${email}</span>
                        </p>
                        <p class="text-sm mt-6 text-charcoal-muted">
                            請點擊信件中的連結來啟用您的帳號。<br>
                            完成後即可登入系統。
                        </p>
                        <div class="mt-8">
                            <button onclick="location.reload()" class="btn-primary w-full py-3 rounded-xl font-medium tracking-wide">返回登入畫面</button>
                        </div>
                    </div>
                `;
                return;
            }

            // (Legacy path for immediate token return if disabled later)
            API.setToken(result.token);
            this.currentUser = result.user;
            if (typeof Subscription !== 'undefined') {
                await Subscription.loadStatus();
                Subscription.updateStatusBadge();
            }
            if (typeof Profile !== 'undefined') {
                Profile.update(this.currentUser);
            }
            App.showEditor();
            App.showToast('註冊成功！歡迎使用價格牌編輯器', 'success');
        } catch (err) {
            if (err.message.includes('系統維護中')) {
                this.showIPBlocked();
            } else {
                this.showError(err.message);
            }
        }
    },

    logout() {
        API.setToken(null);
        this.currentUser = null;
        if (typeof Subscription !== 'undefined') {
            Subscription.status = null;
        }
        App.showAuth();
        App.showToast('已登出', 'info');
    },

    /**
     * 檢查 IP 是否被封鎖註冊
     */
    async checkIPStatus() {
        try {
            const res = await fetch('/api/auth/check-ip');
            const data = await res.json();
            if (!data.registrationAvailable) {
                this.showIPBlocked();
            }
        } catch (err) {
            // 忽略錯誤
        }
    },

    /**
     * 顯示 IP 被封鎖的介面
     */
    showIPBlocked() {
        const registerForm = document.getElementById('register-form');
        const toggleBtn = document.getElementById('toggle-auth-mode');

        if (registerForm) {
            registerForm.innerHTML = `
                <div class="text-center py-8">
                    <div class="text-4xl mb-4">🔧</div>
                    <h3 class="text-lg font-bold mb-2" style="color: var(--text-charcoal, #222);">系統維護中</h3>
                    <p class="text-sm" style="color: var(--text-warm-muted, #8A7E72);">
                        註冊功能暫時關閉，請稍後再試。<br>
                        如已有帳號，請直接登入。
                    </p>
                </div>
            `;
        }
        if (toggleBtn) {
            toggleBtn.textContent = '已有帳號？立即登入';
        }
    }
};
