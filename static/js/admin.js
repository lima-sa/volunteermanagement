/**
 * Функциональность панели управления администратора
 * Управление модераторами и статистикой платформы
 * 
 * Admin dashboard functionality for the volunteering platform
 * Handles moderator management and platform statistics
 */

// Глобальные переменные
// Global variables
let moderators = [];

/**
 * Инициализация панели управления администратора
 * 
 * Initialize the admin dashboard
 */
function initAdminDashboard() {
    // Загрузка модераторов и статистики
    // Load moderators and statistics
    loadModerators();
    loadPlatformStats();
    loadModeratorStats();

    // Настройка слушателей событий
    // Set up event listeners
    document.getElementById('add-moderator-form').addEventListener('submit', handleCreateModerator);
}

/**
 * Загрузка данных модераторов из API
 * 
 * Load moderators data from the API
 */
async function loadModerators() {
    try {
        const response = await apiRequest('/api/admin/moderators');
        moderators = response;
        displayModerators();
    } catch (error) {
        showAlert('Ошибка при загрузке модераторов: ' + error.message, 'danger');
    }
}

/**
 * Display moderators in the table
 */
function displayModerators() {
    const tableBody = document.getElementById('moderators-table');
    tableBody.innerHTML = '';

    if (moderators.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Нет модераторов</td></tr>';
        return;
    }

    moderators.forEach(moderator => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${escapeHtml(moderator.id)}</td>
            <td>${escapeHtml(moderator.username)}</td>
            <td>${formatDate(moderator.createdAt, true)}</td>
            <td>${escapeHtml(moderator.approvedCount)}</td>
            <td>${escapeHtml(moderator.rejectedCount)}</td>
            <td>
                <button class="btn btn-sm btn-danger" onclick="confirmDeleteModerator('${moderator.id}', '${escapeHtml(moderator.username)}')">Удалить</button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

/**
 * Prepare confirmation modal for deleting a moderator
 * @param {string} id - Moderator ID
 * @param {string} username - Moderator username
 */
function confirmDeleteModerator(id, username) {
    const modal = new bootstrap.Modal(document.getElementById('confirmationModal'));
    document.getElementById('confirmation-title').textContent = 'Удаление модератора';
    document.getElementById('confirmation-message').textContent = `Вы уверены, что хотите удалить модератора ${username}?`;

    const confirmBtn = document.getElementById('confirm-action-btn');
    confirmBtn.onclick = () => deleteModerator(id);

    modal.show();
}

/**
 * Handle creating a new moderator
 * @param {Event} e - Form submission event
 */
async function handleCreateModerator(e) {
    e.preventDefault();

    const username = document.getElementById('moderator-username').value.trim();
    const password = document.getElementById('moderator-password').value.trim();

    if (!username || !password) {
        showAlert('Заполните все поля', 'warning');
        return;
    }

    if (password.length < 8) {
        showAlert('Пароль должен содержать не менее 8 символов', 'warning');
        return;
    }

    try {
        const response = await apiRequest('/api/admin/moderators', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        // Close modal and reset form
        bootstrap.Modal.getInstance(document.getElementById('addModeratorModal')).hide();
        document.getElementById('add-moderator-form').reset();

        // Reload moderators
        await loadModerators();
        showAlert('Модератор успешно создан', 'success');
    } catch (error) {
        showAlert('Ошибка при создании модератора: ' + error.message, 'danger');
    }
}

/**
 * Delete a moderator
 * @param {string} id - Moderator ID
 */
async function deleteModerator(id) {
    try {
        await apiRequest(`/api/admin/moderators/${id}`, {
            method: 'DELETE'
        });

        // Close modal
        bootstrap.Modal.getInstance(document.getElementById('confirmationModal')).hide();

        // Reload moderators
        await loadModerators();
        showAlert('Модератор успешно удален', 'success');
    } catch (error) {
        showAlert('Ошибка при удалении модератора: ' + error.message, 'danger');
    }
}

/**
 * Load platform statistics from the API
 */
async function loadPlatformStats() {
    try {
        const response = await apiRequest('/api/admin/statistics/platform');
        displayPlatformStats(response);
    } catch (error) {
        showAlert('Ошибка при загрузке статистики платформы: ' + error.message, 'danger');
    }
}

/**
 * Display platform statistics
 * @param {Object} stats - Platform statistics
 */
function displayPlatformStats(stats) {
    const container = document.getElementById('platform-stats');
    container.innerHTML = `
        <div class="col-md-4 mb-3">
            <div class="card bg-primary text-white">
                <div class="card-body text-center">
                    <h5 class="card-title">Волонтеры</h5>
                    <p class="card-text fs-2">${stats.volunteersCount}</p>
                </div>
            </div>
        </div>
        <div class="col-md-4 mb-3">
            <div class="card bg-success text-white">
                <div class="card-body text-center">
                    <h5 class="card-title">Организации</h5>
                    <p class="card-text fs-2">${stats.organizationsCount}</p>
                </div>
            </div>
        </div>
        <div class="col-md-4 mb-3">
            <div class="card bg-info text-white">
                <div class="card-body text-center">
                    <h5 class="card-title">Модераторы</h5>
                    <p class="card-text fs-2">${stats.moderatorsCount}</p>
                </div>
            </div>
        </div>
        <div class="col-md-4 mb-3">
            <div class="card bg-warning">
                <div class="card-body text-center">
                    <h5 class="card-title">Всего проектов</h5>
                    <p class="card-text fs-2">${stats.projectsCount}</p>
                </div>
            </div>
        </div>
        <div class="col-md-4 mb-3">
            <div class="card bg-secondary text-white">
                <div class="card-body text-center">
                    <h5 class="card-title">Активных проектов</h5>
                    <p class="card-text fs-2">${stats.activeProjectsCount}</p>
                </div>
            </div>
        </div>
        <div class="col-md-4 mb-3">
            <div class="card bg-dark text-white">
                <div class="card-body text-center">
                    <h5 class="card-title">Процент одобрений</h5>
                    <p class="card-text fs-2">${stats.approvalRate}%</p>
                </div>
            </div>
        </div>
    `;
}

/**
 * Load moderator statistics from the API
 */
async function loadModeratorStats() {
    try {
        const response = await apiRequest('/api/admin/statistics/moderators');
        displayModeratorStats(response);
    } catch (error) {
        showAlert('Ошибка при загрузке статистики модераторов: ' + error.message, 'danger');
    }
}

/**
 * Display moderator statistics
 * @param {Array} stats - Moderator statistics
 */
function displayModeratorStats(stats) {
    const tableBody = document.getElementById('moderator-stats-table');
    tableBody.innerHTML = '';

    if (stats.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">Нет данных по модераторам</td></tr>';
        return;
    }

    stats.forEach(mod => {
        const totalDecisions = mod.organizationsApproved + mod.organizationsRejected + 
                             mod.projectsApproved + mod.projectsRejected;

        let approvalRate = 0;
        if (totalDecisions > 0) {
            approvalRate = Math.round((mod.organizationsApproved + mod.projectsApproved) / totalDecisions * 100);
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${escapeHtml(mod.username)}</td>
            <td>${mod.organizationsApproved}</td>
            <td>${mod.organizationsRejected}</td>
            <td>${mod.projectsApproved}</td>
            <td>${mod.projectsRejected}</td>
            <td>${totalDecisions}</td>
            <td>${approvalRate}%</td>
        `;
        tableBody.appendChild(row);
    });
}
