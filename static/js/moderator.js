/**
 * Функциональность панели управления модератора
 * Обработка проверки запросов на мероприятия
 * 
 * Moderator dashboard functionality for the volunteering platform
 * Handles event request verification
 */

// Хранение запросов на мероприятия, ожидающих ответа
// Store event requests awaiting response
let pendingEventRequests = [];

/**
 * Инициализация панели управления модератора
 * 
 * Initialize the moderator dashboard
 */
function initModeratorDashboard() {
    // Проверка авторизации
    // Check authorization
    if (!checkAuthorization(['moderator', 'admin'])) return;

    // Загрузка исходных данных
    // Load initial data
    loadUnverifiedProjects();

    // Настройка кнопок обновления
    // Set up refresh buttons
    document.getElementById('refresh-projects').addEventListener('click', loadUnverifiedProjects);

    // Настройка обработчиков форм
    // Set up form handlers
    document.getElementById('response-form').addEventListener('submit', handleResponseSubmit);
}

/**
 * Загрузка запросов на мероприятия, ожидающих проверки, из API
 * 
 * Load event requests pending verification from the API
 */
async function loadUnverifiedProjects() {
    try {
        const projectsContainer = document.getElementById('unverified-projects');
        projectsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // Проверяем детали аутентификации для отладки
        console.log('Auth token from localStorage:', localStorage.getItem('token'));
        console.log('Auth token from authToken var:', localStorage.getItem('authToken'));
        console.log('User role:', localStorage.getItem('userRole'));

        // Формируем заголовки для запроса
        const headers = {};
        const token = localStorage.getItem('token') || localStorage.getItem('authToken');
        if (token) {
            headers['Authorization'] = 'Bearer ' + token;
        }

        // Делаем запрос с правильными заголовками
        const response = await fetch('/api/moderator/event-requests', {
            headers: headers
        });

        if (!response.ok) {
            throw new Error(`Server responded with status: ${response.status}`);
        }

        const data = await response.json();
        console.log('Loaded pending event requests:', data);

        pendingEventRequests = data;
        displayUnverifiedProjects();
    } catch (error) {
        console.error('Error loading event requests:', error);
        showAlert('Не удалось загрузить заявки на мероприятия: ' + error.message, 'danger');

        const projectsContainer = document.getElementById('unverified-projects');
        projectsContainer.innerHTML = '<div class="alert alert-danger">Не удалось загрузить заявки на мероприятия</div>';
    }
}

/**
 * Display pending event requests in the UI
 */
function displayUnverifiedProjects() {
    const projectsContainer = document.getElementById('unverified-projects');

    if (pendingEventRequests.length === 0) {
        projectsContainer.innerHTML = '<div class="alert alert-info">Нет заявок на мероприятия для рассмотрения.</div>';
        return;
    }

    let html = '';
    pendingEventRequests.forEach(request => {
        // Форматируем даты
        let dateInfo = '';
        if (request.startDate && request.endDate) {
            const startDate = new Date(request.startDate).toLocaleDateString('ru-RU');
            const endDate = new Date(request.endDate).toLocaleDateString('ru-RU');
            dateInfo = `<p><strong>Даты проведения:</strong> ${startDate} - ${endDate}</p>`;
        } else if (request.eventDate) {
            const eventDate = new Date(request.eventDate).toLocaleDateString('ru-RU');
            dateInfo = `<p><strong>Дата мероприятия:</strong> ${eventDate}</p>`;
        }

        const createdDate = new Date(request.created).toLocaleDateString('ru-RU');

        html += `
        <div class="card mb-4 event-request-card" data-id="${request.id}">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(request.title)}</h5>
                <span class="badge bg-warning">Ожидает рассмотрения</span>
            </div>
            <div class="card-body">
                <div class="row mb-3">
                    <div class="col-md-6">
                        <p><strong>Место:</strong> ${escapeHtml(request.location)}</p>
                        ${dateInfo}
                    </div>
                    <div class="col-md-6">
                        <p><strong>Создано:</strong> ${createdDate}</p>
                        <p><strong>Организация:</strong> ${escapeHtml(request.organizationName)}</p>
                        <p><strong>Контактный email:</strong> ${escapeHtml(request.contactEmail || 'Не указан')}</p>
                    </div>
                </div>
                <div class="mb-3">
                    <h6>Описание:</h6>
                    <p>${escapeHtml(request.description)}</p>
                </div>
                <div class="mb-3">
                    <h6>Требования:</h6>
                    <p>${escapeHtml(request.requirements || 'Не указаны')}</p>
                </div>
                <div class="d-flex justify-content-end">
                    <button class="btn btn-primary respond-to-request" data-id="${request.id}" data-bs-toggle="modal" data-bs-target="#responseModal">
                        <i class="fas fa-reply"></i> Ответить на заявку
                    </button>
                </div>
            </div>
        </div>
        `;
    });

    projectsContainer.innerHTML = html;

    // Add event listeners to response buttons
    document.querySelectorAll('.respond-to-request').forEach(button => {
        button.addEventListener('click', (e) => {
            const requestId = e.currentTarget.getAttribute('data-id');
            document.getElementById('request-id').value = requestId;
        });
    });
}

/**
 * Handle submission of the response form
 * @param {Event} e - Form submission event
 */
async function handleResponseSubmit(e) {
    e.preventDefault();

    const requestId = document.getElementById('request-id').value;
    const status = document.getElementById('response-status').value;
    const message = document.getElementById('response-message').value;

    try {
        // Используем тот же подход для получения токена, что и в loadUnverifiedProjects
        const token = localStorage.getItem('token') || localStorage.getItem('authToken');

        const response = await fetch(`/api/moderator/event-requests/${requestId}/respond`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? ('Bearer ' + token) : ''
            },
            body: JSON.stringify({
                status: status,
                message: message
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Server error response:', errorText);
            throw new Error(`Server responded with status: ${response.status}`);
        }

        // Hide modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('responseModal'));
        modal.hide();

        // Show success message
        const action = status === 'approved' ? 'одобрена' : 'отклонена';
        showAlert(`Заявка ${action} успешно`, 'success');

        // Reload event requests
        loadUnverifiedProjects();

        // Reset form
        document.getElementById('response-form').reset();
    } catch (error) {
        console.error('Ошибка при отправке ответа:', error);
        showAlert('Не удалось отправить ответ: ' + error.message, 'danger');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('moderator-dashboard')) {
        initModeratorDashboard();
    }
});
