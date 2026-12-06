let adminSecret = '';
let usersList = [];
let materialsList = [];

// DOM Elements
const authView = document.getElementById('auth-view');
const dashView = document.getElementById('dashboard-view');
const authForm = document.getElementById('admin-auth-form');
const secretInput = document.getElementById('admin-secret');
const errorDiv = document.getElementById('auth-error');
const logoutBtn = document.getElementById('logout-btn');
const tbody = document.getElementById('users-tbody');
const toastContainer = document.getElementById('toast-container');

// Stats Elements
// Stats Elements
const elTotalUsers = document.getElementById('stat-total-users');
const elTotalProjects = document.getElementById('stat-total-projects');
const elTotalMaterials = document.getElementById('stat-total-materials');
const elTotalBanned = document.getElementById('stat-total-banned');

// Tabs
const tabUsersBtn = document.getElementById('tab-users');
const tabMaterialsBtn = document.getElementById('tab-materials');
const viewUsers = document.getElementById('view-users');
const viewMaterials = document.getElementById('view-materials');
const materialsListContainer = document.getElementById('materials-list-container');

// Toast Notification
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const bg = type === 'success' ? 'bg-green-500' : 'bg-system-red';
    toast.className = `${bg} text-white px-6 py-3 rounded-lg shadow-lg text-sm font-medium transform transition-all duration-300 translate-x-full`;
    toast.textContent = message;

    toastContainer.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
        toast.classList.remove('translate-x-full');
    });

    // Remove after 3s
    setTimeout(() => {
        toast.classList.add('translate-x-full');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// 登入處理
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    adminSecret = secretInput.value.trim();

    if (!adminSecret) return;

    errorDiv.classList.add('hidden');

    try {
        await loadUsers();
        // 成功載入則切換介面
        authView.classList.add('hidden');
        dashView.classList.remove('hidden');
        showToast('管理員登入成功');
    } catch (err) {
        errorDiv.textContent = '密鑰無效或伺服器錯誤';
        errorDiv.classList.remove('hidden');
    }
});

// 登出處理
logoutBtn.addEventListener('click', () => {
    adminSecret = '';
    secretInput.value = '';
    usersList = [];
    materialsList = [];
    authView.classList.remove('hidden');
    dashView.classList.add('hidden');
    showToast('已登出後台', 'info');
});

// Tab 切換處理
tabUsersBtn.addEventListener('click', () => {
    tabUsersBtn.className = 'px-4 py-2 text-sm font-semibold text-tint border-b-2 border-tint transition';
    tabMaterialsBtn.className = 'px-4 py-2 text-sm font-semibold text-charcoal-light border-b-2 border-transparent hover:text-charcoal transition';
    viewUsers.classList.remove('hidden');
    viewMaterials.classList.add('hidden');
    loadUsers();
});

tabMaterialsBtn.addEventListener('click', () => {
    tabMaterialsBtn.className = 'px-4 py-2 text-sm font-semibold text-tint border-b-2 border-tint transition';
    tabUsersBtn.className = 'px-4 py-2 text-sm font-semibold text-charcoal-light border-b-2 border-transparent hover:text-charcoal transition';
    viewMaterials.classList.remove('hidden');
    viewUsers.classList.add('hidden');
    loadMaterials();
});

// 載入與渲染資料
async function loadUsers() {
    const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: adminSecret })
    });

    if (!res.ok) throw new Error('Auth failed');

    const data = await res.json();
    usersList = data.users;

    updateStats();
    renderTable();
}

function updateStats() {
    const totalUsers = usersList.length;
    const totalProjects = usersList.reduce((sum, u) => sum + parseInt(u.projects_count), 0);
    const totalMaterials = usersList.reduce((sum, u) => sum + parseInt(u.materials_count), 0);
    const totalBanned = usersList.filter(u => u.is_banned).length;

    elTotalUsers.textContent = totalUsers;
    elTotalProjects.textContent = totalProjects;
    elTotalMaterials.textContent = totalMaterials;
    elTotalBanned.textContent = totalBanned;
}

function renderTable() {
    tbody.innerHTML = '';

    if (usersList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-charcoal-light">無使用者資料</td></tr>`;
        return;
    }

    usersList.forEach(user => {
        const createdDate = new Date(user.created_at).toLocaleDateString();

        let planLabel = '';
        switch (user.subscription_plan) {
            case 'trial': planLabel = '試用版'; break;
            case 'basic': planLabel = '月費版'; break;
            case 'pro': planLabel = '年費版'; break;
            case 'privileged': planLabel = '特權版'; break;
            default: planLabel = user.subscription_plan;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="px-6 py-4">
                <div class="font-medium text-charcoal">${user.store_name || '未設定商家'}</div>
                <div class="text-xs text-charcoal-light mt-1">${user.email}</div>
            </td>
            <td class="px-6 py-4 text-charcoal-light whitespace-nowrap">
                ${new Date(user.created_at).toLocaleDateString()}
            </td>
            <td class="px-6 py-4">
                <div class="font-medium text-charcoal flex items-center gap-2">
                    ${planLabel}
                </div>
                <div class="text-xs text-charcoal-light mt-1 text-center sm:text-left">Status: ${user.subscription_status}</div>
            </td>
            <td class="px-6 py-4 text-sm text-charcoal-light">
                <div>專案: <span class="font-semibold text-charcoal">${user.projects_count}</span></div>
                <div>素材: <span class="font-semibold text-charcoal">${user.materials_count}</span></div>
                <div>付款: <span class="font-semibold text-charcoal">${user.payments_count}</span></div>
            </td>
            <td class="px-6 py-4 min-w-[200px]">
                <select onchange="changePlan('${user.id}', this.value)" class="w-full text-sm border-gray-200 rounded-md shadow-sm focus:border-amber-500 focus:ring focus:ring-amber-200 focus:ring-opacity-50">
                    <option value="trial" ${user.subscription_plan === 'trial' ? 'selected' : ''}>試用版 (Trial)</option>
                    <option value="basic" ${user.subscription_plan === 'basic' ? 'selected' : ''}>基本版 (Basic)</option>
                    <option value="pro" ${user.subscription_plan === 'pro' ? 'selected' : ''}>專業版 (Pro)</option>
                    <option value="privileged" ${user.subscription_plan === 'privileged' ? 'selected' : ''}>特權帳號 (Privileged)</option>
                </select>
            </td>
            <td class="px-6 py-4 text-center whitespace-nowrap">
                ${user.is_banned
                ? `<button onclick="toggleBan('${user.id}', false)" class="action-btn-green w-full">解除停權</button>`
                : `<button onclick="toggleBan('${user.id}', true)" class="action-btn-red w-full">停權</button>`
            }
            </td>
            <td class="px-6 py-4 text-center whitespace-nowrap">
                <button onclick="deleteUser('${user.id}')" class="text-system-red text-sm font-medium hover:underline px-3 py-1.5 border border-transparent rounded hover:bg-red-50 transition w-full whitespace-nowrap min-w-[max-content]">刪除帳號</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 改變方案 API
window.changePlan = async (userId, newPlan) => {
    try {
        const res = await fetch('/api/admin/update-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret: adminSecret, id: userId, plan: newPlan })
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || '變更方案失敗');
        }

        showToast('✅ 方案已成功更新');
        await loadUsers(); // 重新整理
    } catch (err) {
        showToast(err.message, 'error');
        await loadUsers(); // 出錯也重載以恢復 select 顯示
    }
};

// 切換停權狀態 API
window.toggleBan = async (userId, setToBanned) => {
    const action = setToBanned ? '停權' : '解除停權';
    if (!confirm(`確定要將該帳號 ${action} 嗎？`)) return;

    try {
        const res = await fetch('/api/admin/ban', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret: adminSecret, id: userId, is_banned: setToBanned })
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || `${action}失敗`);
        }

        showToast(`✅ 已成功${action}`);
        await loadUsers(); // 重新整理
    } catch (err) {
        showToast(err.message, 'error');
    }
};

// 刪除帳號 API
window.deleteUser = async (userId) => {
    const confirmText = prompt('警告：這將徹底刪除該帳號及其所有素材檔案與專案。\n請輸入 "DELETE" 以確認刪除操作：');
    if (confirmText !== 'DELETE') {
        if (confirmText !== null) showToast('已取消刪除操作', 'info');
        return;
    }

    try {
        const res = await fetch('/api/admin/delete-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret: adminSecret, id: userId })
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || '刪除失敗');
        }

        showToast('🗑️ 帳號已徹底刪除成功');
        await loadUsers();
    } catch (err) {
        showToast(err.message, 'error');
    }
};

// ==========================================
//  全域素材庫管理
// ==========================================

async function loadMaterials() {
    try {
        const res = await fetch('/api/admin/materials', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret: adminSecret })
        });

        if (!res.ok) throw new Error('無法取得素材列表');

        const data = await res.json();
        materialsList = data.materials;
        renderMaterials();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderMaterials() {
    materialsListContainer.innerHTML = '';

    if (materialsList.length === 0) {
        materialsListContainer.innerHTML = `<div class="text-center py-8 text-charcoal-light">目前尚無素材</div>`;
        return;
    }

    // Grouping materials by user_email
    const groupedMaterials = {};
    materialsList.forEach(mat => {
        const email = mat.user_email || '未知用戶';
        if (!groupedMaterials[email]) {
            groupedMaterials[email] = [];
        }
        groupedMaterials[email].push(mat);
    });

    // Render grouped layout
    for (const [email, mats] of Object.entries(groupedMaterials)) {
        const section = document.createElement('div');
        section.className = 'bg-white rounded-lg border border-separator overflow-hidden shadow-sm';

        // Header
        const header = document.createElement('div');
        header.className = 'bg-fill-tertiary px-4 py-3 border-b border-separator flex justify-between items-center';
        header.innerHTML = `
            <div class="font-semibold text-charcoal">${email}</div>
            <div class="text-xs font-medium text-charcoal-light bg-fill-quaternary px-2 py-1 rounded">共 ${mats.length} 件素材</div>
        `;
        section.appendChild(header);

        // List Container
        const list = document.createElement('ul');
        list.className = 'divide-y divide-separator';

        mats.forEach(mat => {
            const li = document.createElement('li');
            li.className = 'flex items-center justify-between p-4 hover:bg-fill-quaternary transition';

            let typeLabel = '';
            switch (mat.type) {
                case 'background': typeLabel = '背景 (Background)'; break;
                case 'logo': typeLabel = '標誌 (Logo)'; break;
                case 'decoration': typeLabel = '裝飾 (Decoration)'; break;
                default: typeLabel = mat.type;
            }

            const date = new Date(mat.created_at).toLocaleString();

            li.innerHTML = `
                <div class="flex items-center gap-4 min-w-0">
                    <div class="w-16 h-16 bg-gray-100 rounded border border-separator flex items-center justify-center overflow-hidden shrink-0">
                        <img src="${mat.file_path}" alt="${mat.name}" class="max-w-full max-h-full object-contain">
                    </div>
                    <div class="min-w-0">
                        <div class="font-medium text-charcoal text-sm truncate max-w-[200px] sm:max-w-xs" title="${mat.name || '未命名'}">
                            ${mat.name || '未命名'}
                        </div>
                        <div class="mt-1 flex flex-wrap items-center gap-2">
                            <span class="text-[10px] font-medium bg-slate-100 text-charcoal-light px-2 py-0.5 rounded">${typeLabel}</span>
                            <span class="text-[10px] text-charcoal-light">${date}</span>
                        </div>
                    </div>
                </div>
                <div class="ml-4 shrink-0">
                    <button onclick="deleteMaterial('${mat.id}')" class="text-system-red text-sm font-medium px-3 py-1.5 hover:bg-red-50 rounded transition">
                        移除
                    </button>
                </div>
            `;
            list.appendChild(li);
        });

        section.appendChild(list);
        materialsListContainer.appendChild(section);
    }
}

// 刪除素材 API
window.deleteMaterial = async (matId) => {
    if (!confirm('確定要徹底刪除該素材實體檔案嗎？操作無法復原。')) return;

    try {
        const res = await fetch('/api/admin/delete-material', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret: adminSecret, id: matId })
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || '刪除素材失敗');
        }

        showToast('🗑️ 素材已成功移除');
        await loadMaterials(); // 重新整理素材網格
    } catch (err) {
        showToast(err.message, 'error');
    }
};
