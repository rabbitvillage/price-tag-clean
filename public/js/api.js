// API 呼叫封裝
const API = {
    baseUrl: '/api',
    token: localStorage.getItem('token'),

    setToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('token', token);
        } else {
            localStorage.removeItem('token');
        }
    },

    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        return headers;
    },

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            headers: this.getHeaders(),
            ...options
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                // 401 靜默處理（過期 token 是預期行為，不需要 console.error）
                if (response.status !== 401) {
                    console.error('API 錯誤:', data.error || response.statusText);
                }
                throw new Error(data.error || '請求失敗');
            }

            return data;
        } catch (err) {
            // 網路錯誤才印 console
            if (err.name === 'TypeError') {
                console.error('網路錯誤:', err.message);
            }
            throw err;
        }
    },

    // Auth
    async register(email, password, storeName) {
        return this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ email, password, storeName })
        });
    },

    async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    },

    async resendVerification(email) {
        return this.request('/auth/resend-verification', {
            method: 'POST',
            body: JSON.stringify({ email })
        });
    },

    async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    },

    async forgotPassword(email) {
        return this.request('/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email })
        });
    },

    async resetPassword(token, newPassword) {
        return this.request('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ token, newPassword })
        });
    },

    async getMe() {
        return this.request('/auth/me');
    },

    // Projects
    async getProjects() {
        return this.request('/projects');
    },

    async getProject(id) {
        return this.request(`/projects/${id}`);
    },

    async createProject(name) {
        return this.request('/projects', {
            method: 'POST',
            body: JSON.stringify({ name })
        });
    },

    async saveProject(id, data) {
        return this.request(`/projects/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    },

    async deleteProject(id) {
        return this.request(`/projects/${id}`, {
            method: 'DELETE'
        });
    },

    // Materials
    async getMaterials(type = null) {
        const query = type ? `?type=${type}` : '';
        return this.request(`/materials${query}`);
    },

    async uploadMaterial(file, type, name) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', type);
        if (name) formData.append('name', name);

        const url = `${this.baseUrl}/materials`;
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.token}`
            },
            body: formData
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || '上傳失敗');
        }
        return data;
    },

    async deleteMaterial(id) {
        return this.request(`/materials/${id}`, {
            method: 'DELETE'
        });
    },

    // Folders
    async getFolders() {
        return this.request('/folders');
    },

    async createFolder(name, color = '#6B7A9E') {
        return this.request('/folders', {
            method: 'POST',
            body: JSON.stringify({ name, color })
        });
    },

    async updateFolder(id, data) {
        return this.request(`/folders/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    },

    async deleteFolder(id) {
        return this.request(`/folders/${id}`, {
            method: 'DELETE'
        });
    },

    async moveProjectToFolder(projectId, folderId) {
        return this.request(`/projects/${projectId}/folder`, {
            method: 'PATCH',
            body: JSON.stringify({ folderId })
        });
    }
};
