/**
 * organization.js - Функциональность панели управления организации для платформы волонтерства
 * Organization dashboard functionality for the volunteering platform
 * v.3.0
 */

// ======================
// Глобальные переменные
// ======================
let organizationProfile = null;    // Профиль организации
let organizationProjects = [];     // Проекты организации
let organizationEvents = [];       // Мероприятия организации
let organizationStatus = [];       // Статус заявок организации
let organizationApprovedEvents = []; // Одобренные события
let organizationApprovedProjects = []; // Одобренные проекты
let organizationApplications = [];  // Отклики волонтеров
let organizationChats = [];        // Чаты организации
let organizationReviews = [];      // Отзывы об организации

// ======================
// Функции-утилиты
// ======================

/**
 * Безопасное форматирование даты и времени
 * @param {string} dateString - Строка с датой в формате ISO
 * @param {boolean} includeTime - Включать ли время в результат
 * @returns {string} Отформатированная дата
 */
function safeFormatDate(dateString, includeTime = false) {
    // Используем функцию formatDate из date_utils.js
    return formatDate(dateString, includeTime);
}

/**
 * Экранирование HTML
 * @param {string} html - Строка с HTML
 * @returns {string} Экранированный HTML
 */
function escapeHtml(html) {
    if (!html) return '';
    
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    
    return html.toString().replace(/[&<>"']/g, m => map[m]);
}

/**
 * Получить фамилию и инициалы из полного имени
 * @param {string} fullName - Полное имя (Фамилия Имя Отчество)
 * @returns {string} Фамилия и инициалы (Фамилия И.О.)
 */
function getLastNameWithInitials(fullName) {
    if (!fullName) return '';
    
    const parts = fullName.trim().split(' ');
    if (parts.length === 1) return parts[0];
    
    const lastName = parts[0];
    let initials = '';
    
    for (let i = 1; i < parts.length; i++) {
        if (parts[i].length > 0) {
            initials += parts[i][0] + '.';
        }
    }
    
    return `${lastName} ${initials}`;
}

// ======================
// Инициализация страницы
// ======================

/**
 * Инициализация панели управления организации
 * Initialize the organization dashboard
 */
function initOrganizationDashboard() {
    // Проверка авторизации пользователя
    if (!checkAuthorization('organization')) {
        return;
    }
    
    console.log('Инициализация панели управления организации');
    
    // Обработчики вкладок
    $('#profile-tab-button').on('click', loadOrganizationProfile);
    $('#events-tab-button').on('click', loadOrganizationEvents);
    $('#applications-tab-button').on('click', loadVolunteerApplications);
    $('#status-tab-button').on('click', loadOrganizationStatus);
    $('#reviews-tab-button').on('click', loadOrganizationReviews);
    $('#chats-tab-button').on('click', loadOrganizationChats);
    $('#chronology-tab-button').on('click', loadOrganizationChronology);
    
    // Обработчики формы создания мероприятия
    $("#event-form").on("submit", handleCreateEvent);
    
    // Обработчики формы редактирования профиля
    $("#organization-profile-form").on("submit", handleUpdateProfile);
    
    // Инициализация модальных окон
    setupModalHandlers();
    
    // Загрузка профиля организации
    loadOrganizationProfile();
}

/**
 * Настройка обработчиков модальных окон
 */
function setupModalHandlers() {
    // Модальное окно подтверждения удаления мероприятия
    $('#confirm-delete-event-modal').on('show.bs.modal', function(event) {
        const button = $(event.relatedTarget);
        const eventId = button.data('event-id');
        const eventTitle = button.data('event-title');
        
        const modal = $(this);
        modal.find('.modal-body span.event-title').text(eventTitle);
        modal.find('#confirm-delete-event-btn').data('event-id', eventId);
    });
    
    // Кнопка подтверждения удаления мероприятия
    $('#confirm-delete-event-btn').on('click', function() {
        const eventId = $(this).data('event-id');
        deleteEvent(eventId);
        $('#confirm-delete-event-modal').modal('hide');
    });
    
    // Модальное окно просмотра отклика волонтера
    $('#volunteer-application-modal').on('show.bs.modal', function(event) {
        const button = $(event.relatedTarget);
        const applicationId = button.data('application-id');
        
        displayApplicationDetails(applicationId);
    });
    
    // Форма отклика на заявку волонтера
    $('#respond-application-form').on('submit', function(e) {
        e.preventDefault();
        
        const applicationId = $('#application-id').val();
        const status = $('input[name="application-response"]:checked').val();
        const response = $('#application-response-text').val();
        
        respondToApplication(applicationId, status, response);
    });
    
    // Модальное окно хронологии
    $('#chronology-cancel-btn').on('click', function() {
        $('#chronology-form-container').hide();
    });
    
    // Форма хронологии
    $('#chronology-form').on('submit', function(e) {
        e.preventDefault();
        handleSaveChronology();
    });
    
    // Форма отзыва о волонтере
    $('#review-volunteer-form').on('submit', function(e) {
        e.preventDefault();
        handleSaveVolunteerReview();
    });
}

// ======================
// Функции загрузки данных
// ======================

/**
 * Загрузка профиля организации
 * Load organization profile
 */
async function loadOrganizationProfile() {
    showLoadingSpinner('#profile-tab');
    
    try {
        const response = await apiRequest('/api/organization/profile');
        
        if (response.ok) {
            organizationProfile = await response.json();
            console.log('DEBUG: Загрузка профиля организации', organizationProfile);
            
            displayOrganizationProfile();
        } else {
            showAlert('Ошибка при загрузке профиля организации', 'danger');
        }
    } catch (error) {
        console.error('Ошибка при загрузке профиля организации:', error);
        showAlert('Ошибка при загрузке профиля организации: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#profile-tab');
}

/**
 * Загрузка мероприятий организации
 */
async function loadOrganizationEvents() {
    showLoadingSpinner('#events-tab');
    
    try {
        // Загрузка всех мероприятий
        const response = await apiRequest('/api/organization/events');
        
        if (response.ok) {
            organizationEvents = await response.json();
            console.log('DEBUG: Загрузка мероприятий организации', organizationEvents);
            
            displayOrganizationEvents();
        } else {
            showAlert('Ошибка при загрузке мероприятий', 'danger');
        }
        
        // Загрузка одобренных мероприятий
        const approvedResponse = await apiRequest('/api/organization/events?status=approved');
        
        if (approvedResponse.ok) {
            organizationApprovedEvents = await approvedResponse.json();
        }
    } catch (error) {
        console.error('Ошибка при загрузке мероприятий:', error);
        showAlert('Ошибка при загрузке мероприятий: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#events-tab');
}

/**
 * Загрузка откликов волонтеров
 */
async function loadVolunteerApplications() {
    showLoadingSpinner('#applications-tab');
    
    try {
        const response = await apiRequest('/api/organization/applications');
        
        if (response.ok) {
            organizationApplications = await response.json();
            console.log('DEBUG: Загрузка откликов волонтеров', organizationApplications);
            
            displayVolunteerApplications();
        } else {
            showAlert('Ошибка при загрузке откликов волонтеров', 'danger');
        }
    } catch (error) {
        console.error('Ошибка при загрузке откликов волонтеров:', error);
        showAlert('Ошибка при загрузке откликов волонтеров: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#applications-tab');
}

/**
 * Загрузка статусов заявок организации
 */
async function loadOrganizationStatus() {
    showLoadingSpinner('#status-tab');
    
    try {
        const response = await apiRequest('/api/organization/events');
        
        if (response.ok) {
            organizationStatus = await response.json();
            console.log('DEBUG: Загрузка статусов заявок организации', organizationStatus);
            
            displayOrganizationStatus();
        } else {
            showAlert('Ошибка при загрузке статуса заявок', 'danger');
        }
    } catch (error) {
        console.error('Ошибка при загрузке статуса заявок:', error);
        showAlert('Ошибка при загрузке статуса заявок: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#status-tab');
}

/**
 * Загрузка чатов организации
 */
async function loadOrganizationChats() {
    showLoadingSpinner('#chats-tab');
    
    try {
        const response = await apiRequest('/api/organization/chats');
        
        if (response.ok) {
            organizationChats = await response.json();
            console.log('DEBUG: Загрузка чатов организации', organizationChats);
            
            displayOrganizationChats();
        } else {
            showAlert('Ошибка при загрузке чатов', 'danger');
        }
    } catch (error) {
        console.error('Ошибка при загрузке чатов:', error);
        showAlert('Ошибка при загрузке чатов: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#chats-tab');
}

/**
 * Загрузка отзывов об организации
 */
async function loadOrganizationReviews() {
    showLoadingSpinner('#reviews-tab');
    
    try {
        const response = await apiRequest('/api/organization/reviews');
        
        if (response.ok) {
            organizationReviews = await response.json();
            console.log('DEBUG: Загрузка отзывов об организации', organizationReviews);
            
            displayOrganizationReviews();
        } else {
            showAlert('Ошибка при загрузке отзывов', 'danger');
        }
    } catch (error) {
        console.error('Ошибка при загрузке отзывов:', error);
        showAlert('Ошибка при загрузке отзывов: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#reviews-tab');
}

/**
 * Загрузка хронологии мероприятий организации
 */
async function loadOrganizationChronology() {
    showLoadingSpinner('#chronology-tab');
    
    try {
        // Загрузка всех мероприятий
        const response = await apiRequest('/api/organization/events');
        
        if (response.ok) {
            const events = await response.json();
            console.log('DEBUG: Загрузка мероприятий для хронологии', events);
            
            // Фильтруем только одобренные и завершившиеся мероприятия
            const completedEvents = events.filter(event => 
                event.status === 'approved' && new Date(event.endDate) < new Date()
            );
            
            // Загрузка хронологии для каждого мероприятия
            for (const event of completedEvents) {
                const chronoResponse = await apiRequest(`/api/organization/events/${event.id}/chronology`);
                
                if (chronoResponse.ok) {
                    const chronology = await chronoResponse.json();
                    
                    if (chronology) {
                        event.chronology = chronology;
                    }
                }
                
                // Загрузка участников мероприятия
                const participantsResponse = await apiRequest(`/api/organization/events/${event.id}/participants`);
                
                if (participantsResponse.ok) {
                    const participants = await participantsResponse.json();
                    
                    if (participants) {
                        event.participants = participants;
                    }
                }
            }
            
            console.log('DEBUG: Загрузка завершенных мероприятий с хронологией', completedEvents);
            
            displayCompletedEvents(completedEvents);
        } else {
            showAlert('Ошибка при загрузке мероприятий для хронологии', 'danger');
        }
    } catch (error) {
        console.error('Ошибка при загрузке хронологии:', error);
        showAlert('Ошибка при загрузке хронологии: ' + error.message, 'danger');
    }
    
    hideLoadingSpinner('#chronology-tab');
}

// ======================
// Функции отображения данных
// ======================

/**
 * Отображение профиля организации
 */
function displayOrganizationProfile() {
    if (!organizationProfile) {
        showAlert('Профиль организации не загружен', 'warning');
        return;
    }
    
    // Заполнение полей профиля
    $('#organization-name').val(organizationProfile.name || '');
    $('#organization-email').val(organizationProfile.email || '');
    $('#organization-description').val(organizationProfile.description || '');
    $('#organization-address').val(organizationProfile.address || '');
    $('#organization-phone').val(organizationProfile.phone || '');
    $('#organization-website').val(organizationProfile.website || '');
    $('#organization-social-links').val(organizationProfile.socialLinks || '');
    
    // Заполнение информации о верификации
    const verificationStatus = organizationProfile.verified ? 
        `<span class="badge bg-success">Да</span>` : 
        `<span class="badge bg-warning">Нет</span>`;
    
    $('#organization-verification').html(verificationStatus);
    
    // Установка meta данных
    $('#organization-id-meta').attr('content', organizationProfile.id);
}

/**
 * Отображение мероприятий организации
 */
function displayOrganizationEvents() {
    const eventsContainer = $('#events-list');
    
    if (organizationEvents.length === 0) {
        eventsContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> У вас пока нет созданных мероприятий. Создайте новое мероприятие, используя форму выше.
            </div>
        `);
        return;
    }
    
    let html = '';
    
    organizationEvents.forEach(event => {
        let statusBadge;
        let statusActions;
        
        if (event.status === 'pending') {
            statusBadge = '<span class="badge bg-warning">На рассмотрении</span>';
            statusActions = `
                <button class="btn btn-sm btn-outline-danger" data-bs-toggle="modal" data-bs-target="#confirm-delete-event-modal"
                    data-event-id="${event.id}" data-event-title="${escapeHtml(event.title)}">
                    <i class="fas fa-trash-alt"></i> Удалить
                </button>
            `;
        } else if (event.status === 'approved') {
            statusBadge = '<span class="badge bg-success">Одобрено</span>';
            statusActions = `
                <a href="/event/${event.id}" class="btn btn-sm btn-outline-primary" target="_blank">
                    <i class="fas fa-eye"></i> Просмотр
                </a>
                <button class="btn btn-sm btn-outline-danger" data-bs-toggle="modal" data-bs-target="#confirm-delete-event-modal"
                    data-event-id="${event.id}" data-event-title="${escapeHtml(event.title)}">
                    <i class="fas fa-trash-alt"></i> Удалить
                </button>
            `;
        } else if (event.status === 'rejected') {
            statusBadge = '<span class="badge bg-danger">Отклонено</span>';
            statusActions = `
                <button class="btn btn-sm btn-outline-danger" data-bs-toggle="modal" data-bs-target="#confirm-delete-event-modal"
                    data-event-id="${event.id}" data-event-title="${escapeHtml(event.title)}">
                    <i class="fas fa-trash-alt"></i> Удалить
                </button>
            `;
        } else {
            statusBadge = '<span class="badge bg-secondary">Неизвестный статус</span>';
            statusActions = '';
        }
        
        html += `
        <div class="card mb-3">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(event.title)}</h5>
                ${statusBadge}
            </div>
            <div class="card-body">
                <div class="row mb-3">
                    <div class="col-md-6">
                        <p><strong>Начало:</strong> ${safeFormatDate(event.startDate, true)}</p>
                        <p><strong>Окончание:</strong> ${safeFormatDate(event.endDate, true)}</p>
                        <p><strong>Место:</strong> ${escapeHtml(event.location || 'Не указано')}</p>
                    </div>
                    <div class="col-md-6">
                        <p><strong>Требуется волонтеров:</strong> ${event.volunteersNeeded || 0}</p>
                        <p><strong>Создано:</strong> ${safeFormatDate(event.created)}</p>
                    </div>
                </div>
                <div class="mb-3">
                    <h6>Описание:</h6>
                    <p>${escapeHtml(event.description || 'Нет описания')}</p>
                </div>
                <div class="mb-3">
                    <h6>Навыки:</h6>
                    <p>${event.requiredSkills ? escapeHtml(event.requiredSkills) : 'Особые навыки не требуются'}</p>
                </div>
                ${event.status === 'rejected' && event.response ? `
                <div class="alert alert-danger">
                    <strong>Причина отклонения:</strong> ${escapeHtml(event.response)}
                </div>
                ` : ''}
                <div class="d-flex justify-content-end">
                    ${statusActions}
                </div>
            </div>
        </div>
        `;
    });
    
    eventsContainer.html(html);
}

/**
 * Отображение откликов волонтеров
 */
function displayVolunteerApplications() {
    const applicationsContainer = $('#volunteer-applications');
    
    if (organizationApplications.length === 0) {
        applicationsContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> Пока нет откликов от волонтеров.
            </div>
        `);
        return;
    }
    
    const pendingApplications = organizationApplications.filter(app => app.status === 'pending');
    const approvedApplications = organizationApplications.filter(app => app.status === 'approved');
    const rejectedApplications = organizationApplications.filter(app => app.status === 'rejected');
    
    let html = `
    <div class="applications-filter mb-3">
        <ul class="nav nav-tabs">
            <li class="nav-item">
                <button class="nav-link active application-filter" data-filter="all">Все (${organizationApplications.length})</button>
            </li>
            <li class="nav-item">
                <button class="nav-link application-filter" data-filter="pending">Ожидают ответа (${pendingApplications.length})</button>
            </li>
            <li class="nav-item">
                <button class="nav-link application-filter" data-filter="approved">Одобренные (${approvedApplications.length})</button>
            </li>
            <li class="nav-item">
                <button class="nav-link application-filter" data-filter="rejected">Отклоненные (${rejectedApplications.length})</button>
            </li>
        </ul>
    </div>
    <div id="applications-list">`;
    
    organizationApplications.forEach(application => {
        const eventTitle = application.eventTitle || 'Неизвестное мероприятие';
        const volunteerName = application.volunteerName || 'Неизвестный волонтер';
        
        let statusBadge;
        let actionButtons;
        
        if (application.status === 'pending') {
            statusBadge = '<span class="badge bg-warning">Ожидает ответа</span>';
            actionButtons = `
                <button class="btn btn-sm btn-primary application-view-btn" data-bs-toggle="modal" data-bs-target="#volunteer-application-modal"
                    data-application-id="${application.id}">
                    <i class="fas fa-eye"></i> Посмотреть
                </button>
            `;
        } else if (application.status === 'approved') {
            statusBadge = '<span class="badge bg-success">Одобрено</span>';
            actionButtons = `
                <button class="btn btn-sm btn-outline-primary application-view-btn" data-bs-toggle="modal" data-bs-target="#volunteer-application-modal"
                    data-application-id="${application.id}">
                    <i class="fas fa-eye"></i> Посмотреть
                </button>
            `;
        } else if (application.status === 'rejected') {
            statusBadge = '<span class="badge bg-danger">Отклонено</span>';
            actionButtons = `
                <button class="btn btn-sm btn-outline-primary application-view-btn" data-bs-toggle="modal" data-bs-target="#volunteer-application-modal"
                    data-application-id="${application.id}">
                    <i class="fas fa-eye"></i> Посмотреть
                </button>
            `;
        }
        
        html += `
        <div class="card mb-3 application-item" data-status="${application.status}">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(eventTitle)}</h5>
                ${statusBadge}
            </div>
            <div class="card-body">
                <div class="row">
                    <div class="col-md-8">
                        <p><strong>Волонтер:</strong> ${escapeHtml(volunteerName)}</p>
                        <p><strong>Дата подачи:</strong> ${safeFormatDate(application.created)}</p>
                        <p><strong>Сообщение:</strong> ${escapeHtml(application.message || 'Нет сообщения')}</p>
                    </div>
                    <div class="col-md-4 d-flex flex-column justify-content-center">
                        <div class="d-grid gap-2">
                            ${actionButtons}
                        </div>
                    </div>
                </div>
            </div>
        </div>
        `;
    });
    
    html += '</div>';
    
    applicationsContainer.html(html);
    
    // Обработчики фильтров
    $('.application-filter').on('click', function() {
        $('.application-filter').removeClass('active');
        $(this).addClass('active');
        
        const filter = $(this).data('filter');
        
        if (filter === 'all') {
            $('.application-item').show();
        } else {
            $('.application-item').hide();
            $(`.application-item[data-status="${filter}"]`).show();
        }
    });
}

/**
 * Отображение деталей отклика волонтера
 * @param {number} applicationId - ID отклика
 */
function displayApplicationDetails(applicationId) {
    const application = organizationApplications.find(app => app.id === applicationId);
    
    if (!application) {
        showAlert('Отклик не найден', 'danger');
        return;
    }
    
    const modal = $('#volunteer-application-modal');
    const form = $('#respond-application-form');
    
    // Очистка формы
    form.trigger('reset');
    
    // Заполнение данных отклика
    $('#application-id').val(application.id);
    $('#volunteer-application-details-event').text(escapeHtml(application.eventTitle || 'Неизвестное мероприятие'));
    $('#volunteer-application-details-volunteer').text(escapeHtml(application.volunteerName || 'Неизвестный волонтер'));
    $('#volunteer-application-details-message').text(escapeHtml(application.message || 'Нет сообщения'));
    $('#volunteer-application-details-created').text(safeFormatDate(application.created));
    
    // Управление видимостью элементов в зависимости от статуса
    if (application.status === 'pending') {
        $('#volunteer-application-status').html('<span class="badge bg-warning">Ожидает ответа</span>');
        $('#application-response-section').show();
        $('#application-response-readonly').hide();
    } else {
        if (application.status === 'approved') {
            $('#volunteer-application-status').html('<span class="badge bg-success">Одобрено</span>');
        } else if (application.status === 'rejected') {
            $('#volunteer-application-status').html('<span class="badge bg-danger">Отклонено</span>');
        }
        
        $('#application-response-section').hide();
        $('#application-response-readonly').show();
        $('#application-response-text-readonly').text(application.response || 'Нет ответа');
    }
    
    // Отображение кнопки чата при одобренном отклике
    if (application.status === 'approved') {
        $('#start-chat-btn').show().data('volunteer-id', application.volunteerId);
    } else {
        $('#start-chat-btn').hide();
    }
    
    // Показать отзывы о волонтере, если они есть
    const volunteerId = application.volunteerId;
    
    if (volunteerId) {
        // Загрузка отзывов о волонтере
        loadVolunteerReviews(volunteerId).then(reviews => {
            if (reviews && reviews.length > 0) {
                displayVolunteerReviews(reviews);
                $('#volunteer-reviews-section').show();
            } else {
                $('#volunteer-reviews-section').hide();
            }
        }).catch(error => {
            console.error('Ошибка при загрузке отзывов о волонтере:', error);
            $('#volunteer-reviews-section').hide();
        });
    } else {
        $('#volunteer-reviews-section').hide();
    }
}

/**
 * Загрузка отзывов о волонтере
 * @param {number} volunteerId - ID волонтера
 * @returns {Promise<Array>} - Промис с массивом отзывов
 */
async function loadVolunteerReviews(volunteerId) {
    try {
        const response = await apiRequest(`/api/volunteer/reviews/${volunteerId}`);
        
        if (response.ok) {
            return await response.json();
        } else {
            return [];
        }
    } catch (error) {
        console.error('Ошибка при загрузке отзывов о волонтере:', error);
        return [];
    }
}

/**
 * Отображение отзывов о волонтере
 * @param {Array} reviews - Массив отзывов
 */
function displayVolunteerReviews(reviews) {
    const reviewsContainer = $('#volunteer-reviews-list');
    
    if (!reviews || reviews.length === 0) {
        reviewsContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> У этого волонтера пока нет отзывов.
            </div>
        `);
        return;
    }
    
    let html = '';
    let totalRating = 0;
    
    reviews.forEach(review => {
        totalRating += review.rating;
        
        const stars = getRatingStars(review.rating);
        
        html += `
        <div class="card mb-2">
            <div class="card-body py-2">
                <div class="d-flex justify-content-between align-items-center mb-1">
                    <div>
                        <strong>${escapeHtml(review.organizationName || 'Организация')}</strong>
                        <small class="text-muted ms-2">${safeFormatDate(review.created)}</small>
                    </div>
                    <div>${stars}</div>
                </div>
                <p class="mb-0">${escapeHtml(review.text || 'Без комментария')}</p>
            </div>
        </div>
        `;
    });
    
    // Средний рейтинг
    const averageRating = (totalRating / reviews.length).toFixed(1);
    const averageStars = getRatingStars(averageRating);
    
    const averageRatingHtml = `
    <div class="d-flex justify-content-between align-items-center mb-3">
        <h6 class="mb-0">Средний рейтинг:</h6>
        <div>
            ${averageStars}
            <span class="ms-2 fw-bold">${averageRating}</span>
        </div>
    </div>
    `;
    
    reviewsContainer.html(averageRatingHtml + html);
}

/**
 * Получение HTML с звездами рейтинга
 * @param {number} rating - Рейтинг
 * @returns {string} HTML со звездами
 */
function getRatingStars(rating) {
    rating = parseFloat(rating);
    let starsHtml = '';
    
    for (let i = 1; i <= 5; i++) {
        if (i <= rating) {
            starsHtml += '<i class="fas fa-star text-warning"></i>';
        } else if (i - 0.5 <= rating) {
            starsHtml += '<i class="fas fa-star-half-alt text-warning"></i>';
        } else {
            starsHtml += '<i class="far fa-star text-warning"></i>';
        }
    }
    
    return starsHtml;
}

/**
 * Отображение статуса заявок организации
 */
function displayOrganizationStatus() {
    const statusContainer = $('#organization-status');
    
    if (organizationStatus.length === 0) {
        statusContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> У вас пока нет созданных заявок.
            </div>
        `);
        return;
    }
    
    const pendingStatus = organizationStatus.filter(item => item.status === 'pending');
    const approvedStatus = organizationStatus.filter(item => item.status === 'approved');
    const rejectedStatus = organizationStatus.filter(item => item.status === 'rejected');
    
    let html = `
    <div class="status-filter-section mb-3">
        <ul class="nav nav-tabs">
            <li class="nav-item">
                <button class="nav-link active status-filter" data-filter="all">Все (${organizationStatus.length})</button>
            </li>
            <li class="nav-item">
                <button class="nav-link status-filter" data-filter="pending">На рассмотрении (${pendingStatus.length})</button>
            </li>
            <li class="nav-item">
                <button class="nav-link status-filter" data-filter="approved">Одобренные (${approvedStatus.length})</button>
            </li>
            <li class="nav-item">
                <button class="nav-link status-filter" data-filter="rejected">Отклоненные (${rejectedStatus.length})</button>
            </li>
        </ul>
    </div>
    <div id="status-items">`;
    
    organizationStatus.forEach(item => {
        let statusBadge;
        
        if (item.status === 'pending') {
            statusBadge = '<span class="badge bg-warning">Ожидает рассмотрения</span>';
        } else if (item.status === 'approved') {
            statusBadge = '<span class="badge bg-success">Одобрено</span>';
        } else if (item.status === 'rejected') {
            statusBadge = '<span class="badge bg-danger">Отклонено</span>';
        } else {
            statusBadge = '<span class="badge bg-secondary">Неизвестный статус</span>';
        }
        
        html += `
        <div class="card mb-3 status-item" data-status="${item.status || 'pending'}">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(item.title)}</h5>
                ${statusBadge}
            </div>
            <div class="card-body">
                <div class="row mb-3">
                    <div class="col-md-6">
                        <p><strong>Тип:</strong> Мероприятие</p>
                        <p><strong>Начало:</strong> ${safeFormatDate(item.startDate, true)}</p>
                        <p><strong>Окончание:</strong> ${safeFormatDate(item.endDate, true)}</p>
                    </div>
                    <div class="col-md-6">
                        <p><strong>Место:</strong> ${escapeHtml(item.location || 'Не указано')}</p>
                        <p><strong>Создано:</strong> ${safeFormatDate(item.created)}</p>
                    </div>
                </div>
                ${item.status === 'rejected' && item.response ? `
                <div class="alert alert-danger">
                    <strong>Причина отклонения:</strong> ${escapeHtml(item.response)}
                </div>
                ` : ''}
                ${item.status === 'approved' && item.response ? `
                <div class="alert alert-success">
                    <strong>Комментарий модератора:</strong> ${escapeHtml(item.response)}
                </div>
                ` : ''}
            </div>
        </div>
        `;
    });
    
    html += '</div>';
    
    statusContainer.html(html);
    
    // Обработчики фильтров
    $('.status-filter').on('click', function() {
        $('.status-filter').removeClass('active');
        $(this).addClass('active');
        
        const filter = $(this).data('filter');
        
        if (filter === 'all') {
            $('.status-item').show();
        } else {
            $('.status-item').hide();
            $(`.status-item[data-status="${filter}"]`).show();
        }
    });
}

/**
 * Отображение отзывов об организации
 */
function displayOrganizationReviews() {
    const reviewsContainer = $('#organization-reviews');
    
    if (!organizationReviews || organizationReviews.length === 0) {
        reviewsContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> У вашей организации пока нет отзывов.
            </div>
        `);
        return;
    }
    
    let html = '<div class="reviews-list">';
    let totalRating = 0;
    
    organizationReviews.forEach(review => {
        totalRating += review.rating;
        
        const stars = getRatingStars(review.rating);
        
        html += `
        <div class="card mb-3">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <div>
                        <strong>${escapeHtml(review.volunteerName || 'Волонтер')}</strong>
                        <small class="text-muted ms-2">${safeFormatDate(review.created)}</small>
                    </div>
                    <div>${stars}</div>
                </div>
                <p>${escapeHtml(review.text || 'Без комментария')}</p>
                <div class="text-muted small">
                    <strong>Мероприятие:</strong> ${escapeHtml(review.eventTitle || 'Не указано')}
                </div>
            </div>
        </div>
        `;
    });
    
    html += '</div>';
    
    // Средний рейтинг
    const averageRating = (totalRating / organizationReviews.length).toFixed(1);
    const averageStars = getRatingStars(averageRating);
    
    const reviewsSummary = `
    <div class="card mb-4">
        <div class="card-body">
            <h5 class="card-title">Рейтинг организации</h5>
            <div class="d-flex align-items-center">
                <div class="h2 mb-0 me-3">${averageRating}</div>
                <div>
                    ${averageStars}
                    <div class="text-muted small">${organizationReviews.length} отзывов</div>
                </div>
            </div>
        </div>
    </div>
    `;
    
    reviewsContainer.html(reviewsSummary + html);
}

/**
 * Отображение чатов организации
 */
function displayOrganizationChats() {
    const chatsContainer = $('#organization-chats');
    
    if (!organizationChats || organizationChats.length === 0) {
        chatsContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> У вас пока нет активных чатов с волонтерами.
            </div>
        `);
        return;
    }
    
    let html = '<div class="chats-list">';
    
    organizationChats.forEach(chat => {
        const unreadCount = chat.unreadCount || 0;
        const unreadBadge = unreadCount > 0 ? 
            `<span class="badge bg-danger rounded-pill">${unreadCount}</span>` : '';
        
        html += `
        <a href="/chat/${chat.id}" class="card mb-3 chat-item" target="_blank">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-center">
                    <h5 class="mb-0">${escapeHtml(chat.title || 'Чат')}</h5>
                    ${unreadBadge}
                </div>
                <div class="d-flex justify-content-between align-items-center mt-2">
                    <div>
                        <div class="text-muted">С волонтером: ${escapeHtml(chat.participantName || 'Неизвестно')}</div>
                        <div class="small text-truncate" style="max-width: 300px;">${escapeHtml(chat.lastMessage || 'Нет сообщений')}</div>
                    </div>
                    <div>
                        <small class="text-muted">${safeFormatDate(chat.lastMessageTime)}</small>
                    </div>
                </div>
            </div>
        </a>
        `;
    });
    
    html += '</div>';
    
    chatsContainer.html(html);
}

/**
 * Отображение завершенных мероприятий для хронологии
 * @param {Array} events - Массив завершенных мероприятий
 */
function displayCompletedEvents(events) {
    const eventsContainer = $('#completed-events-list');
    
    if (!events || events.length === 0) {
        eventsContainer.html(`
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i> У вас пока нет завершенных мероприятий.
            </div>
        `);
        return;
    }
    
    let html = '';
    
    events.forEach(event => {
        let chronologyStatus = '';
        
        if (event.chronology) {
            if (event.chronology.status === 'completed') {
                chronologyStatus = '<span class="badge bg-success">Завершено</span>';
            } else if (event.chronology.status === 'cancelled') {
                chronologyStatus = '<span class="badge bg-danger">Отменено</span>';
            } else if (event.chronology.status === 'postponed') {
                chronologyStatus = '<span class="badge bg-warning">Перенесено</span>';
            }
        } else {
            chronologyStatus = '<span class="badge bg-secondary">Не отмечено</span>';
        }
        
        html += `
        <div class="card mb-3">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(event.title)}</h5>
                ${chronologyStatus}
            </div>
            <div class="card-body">
                <div class="row mb-3">
                    <div class="col-md-6">
                        <p><strong>Даты по плану:</strong> ${safeFormatDate(event.startDate)} - ${safeFormatDate(event.endDate)}</p>
                        <p><strong>Место:</strong> ${escapeHtml(event.location || 'Не указано')}</p>
                    </div>
                    <div class="col-md-6">
                        <p><strong>Планировалось волонтеров:</strong> ${event.volunteersNeeded || 0}</p>
                        <p><strong>Зарегистрировалось:</strong> ${event.participants ? event.participants.length : 0}</p>
                    </div>
                </div>
                
                ${event.chronology ? `
                <div class="alert alert-secondary">
                    <div class="row">
                        <div class="col-md-6">
                            <p><strong>Фактические даты:</strong> ${safeFormatDate(event.chronology.actualStartDate)} - ${safeFormatDate(event.chronology.actualEndDate)}</p>
                        </div>
                        <div class="col-md-6">
                            <p><strong>Фактическое количество волонтеров:</strong> ${event.chronology.actualVolunteersCount || 0}</p>
                        </div>
                    </div>
                    ${event.chronology.notes ? `<p><strong>Примечания:</strong> ${escapeHtml(event.chronology.notes)}</p>` : ''}
                </div>
                ` : ''}
                
                <div class="d-flex justify-content-end">
                    ${event.chronology ? `
                    <button class="btn btn-outline-primary edit-chronology-btn" data-event-id="${event.id}">
                        <i class="fas fa-edit"></i> Редактировать хронологию
                    </button>
                    ` : `
                    <button class="btn btn-primary add-chronology-btn" data-event-id="${event.id}">
                        <i class="fas fa-plus"></i> Добавить хронологию
                    </button>
                    `}
                </div>
            </div>
        </div>
        `;
    });
    
    eventsContainer.html(html);
    
    // Обработчики кнопок добавления/редактирования хронологии
    $('.add-chronology-btn, .edit-chronology-btn').on('click', function() {
        const eventId = $(this).data('event-id');
        const event = events.find(e => e.id === eventId);
        
        if (event) {
            showChronologyForm(event);
        }
    });
}

/**
 * Отображение формы добавления/редактирования хронологии
 * @param {Object} event - Данные мероприятия
 */
function showChronologyForm(event) {
    const formContainer = $('#chronology-form-container');
    const form = $('#chronology-form');
    
    // Очистка формы
    form.trigger('reset');
    
    // Заголовок формы
    const formTitle = event.chronology ? 
        `Редактировать хронологию: ${escapeHtml(event.title)}` : 
        `Добавить хронологию: ${escapeHtml(event.title)}`;
    
    $('#chronology-form-title').text(formTitle);
    
    // Заполнение полей формы
    $('#chronology-event-id').val(event.id);
    
    if (event.chronology) {
        $('#chronology-id').val(event.chronology.id);
        
        const actualStartDate = formatDateForInput(event.chronology.actualStartDate);
        const actualEndDate = formatDateForInput(event.chronology.actualEndDate);
        
        $('#chronology-actual-start-date').val(actualStartDate);
        $('#chronology-actual-end-date').val(actualEndDate);
        
        // Разбор времени
        const startDate = new Date(event.chronology.actualStartDate);
        const endDate = new Date(event.chronology.actualEndDate);
        
        const startTime = startDate.toTimeString().substring(0, 5);
        const endTime = endDate.toTimeString().substring(0, 5);
        
        $('#chronology-actual-start-time').val(startTime);
        $('#chronology-actual-end-time').val(endTime);
        
        $('#chronology-actual-volunteers-count').val(event.chronology.actualVolunteersCount);
        $('#chronology-status').val(event.chronology.status);
        $('#chronology-notes').val(event.chronology.notes);
    } else {
        $('#chronology-id').val('');
        
        // Установка стандартных значений из мероприятия
        const startDate = formatDateForInput(event.startDate);
        const endDate = formatDateForInput(event.endDate);
        
        $('#chronology-actual-start-date').val(startDate);
        $('#chronology-actual-end-date').val(endDate);
        
        // Стандартное время
        $('#chronology-actual-start-time').val('09:00');
        $('#chronology-actual-end-time').val('18:00');
        
        $('#chronology-actual-volunteers-count').val(event.participants ? event.participants.length : 0);
        $('#chronology-status').val('completed');
        $('#chronology-notes').val('');
    }
    
    // Отображение списка волонтеров
    displayChronologyVolunteersList(event);
    
    // Показываем форму
    formContainer.show();
}

/**
 * Отображение списка волонтеров для хронологии
 * @param {Object} event - Данные мероприятия
 */
function displayChronologyVolunteersList(event) {
    const volunteersContainer = $('#chronology-volunteers-list');
    
    if (!event.participants || event.participants.length === 0) {
        volunteersContainer.html(`
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle me-2"></i> Нет заявок от волонтеров на это мероприятие.
            </div>
        `);
        return;
    }
    
    console.log('DEBUG: displayChronologyVolunteersList', event.participants);
    
    let html = '<div class="table-responsive"><table class="table table-sm table-bordered">';
    html += `
    <thead class="table-light">
        <tr>
            <th>Волонтер</th>
            <th>Присутствие</th>
            <th>Отзыв</th>
        </tr>
    </thead>
    <tbody>
    `;
    
    event.participants.forEach(participant => {
        // Проверка на наличие данных о присутствии в хронологии
        let attendanceChecked = '';
        let reviewBtn = '';
        
        if (event.chronology && event.chronology.participants) {
            const chronoParticipant = event.chronology.participants.find(
                p => p.volunteerId === participant.volunteerId
            );
            
            if (chronoParticipant) {
                attendanceChecked = chronoParticipant.attended ? 'checked' : '';
                
                // Кнопка отзыва о волонтере с разными состояниями
                if (chronoParticipant.attended) {
                    if (chronoParticipant.reviewId) {
                        reviewBtn = `
                            <button type="button" class="btn btn-sm btn-outline-success review-volunteer-btn"
                                data-volunteer-id="${participant.volunteerId}" 
                                data-volunteer-name="${escapeHtml(participant.volunteerName)}"
                                data-review-exists="true">
                                <i class="fas fa-edit"></i> Изменить отзыв
                            </button>
                        `;
                    } else {
                        reviewBtn = `
                            <button type="button" class="btn btn-sm btn-outline-primary review-volunteer-btn"
                                data-volunteer-id="${participant.volunteerId}" 
                                data-volunteer-name="${escapeHtml(participant.volunteerName)}"
                                data-review-exists="false">
                                <i class="fas fa-star"></i> Оставить отзыв
                            </button>
                        `;
                    }
                } else {
                    reviewBtn = `
                        <button type="button" class="btn btn-sm btn-outline-secondary" disabled>
                            <i class="fas fa-ban"></i> Недоступно
                        </button>
                    `;
                }
            } else {
                // Участник не отмечен в хронологии
                reviewBtn = `
                    <button type="button" class="btn btn-sm btn-outline-secondary" disabled>
                        <i class="fas fa-ban"></i> Недоступно
                    </button>
                `;
            }
        } else {
            // Хронология еще не создана
            reviewBtn = `
                <button type="button" class="btn btn-sm btn-outline-secondary" disabled>
                    <i class="fas fa-ban"></i> Недоступно
                </button>
            `;
        }
        
        html += `
        <tr>
            <td>${escapeHtml(participant.volunteerName)}</td>
            <td class="text-center">
                <div class="form-check d-inline-block">
                    <input class="form-check-input chronology-volunteer-attendance" type="checkbox" 
                        id="volunteer-attendance-${participant.volunteerId}" 
                        name="volunteer-attendance-${participant.volunteerId}" 
                        data-volunteer-id="${participant.volunteerId}" ${attendanceChecked}>
                </div>
            </td>
            <td>
                ${reviewBtn}
            </td>
        </tr>
        `;
    });
    
    html += '</tbody></table></div>';
    
    volunteersContainer.html(html);
    
    // Обработчики кнопок оставления отзыва
    $('.review-volunteer-btn').on('click', function() {
        const volunteerId = $(this).data('volunteer-id');
        const volunteerName = $(this).data('volunteer-name');
        const reviewExists = $(this).data('review-exists');
        const eventId = $('#chronology-event-id').val();
        
        showReviewVolunteerModal(volunteerId, volunteerName, eventId, reviewExists);
    });
    
    // Обработчики чекбоксов присутствия
    $('.chronology-volunteer-attendance').on('change', function() {
        const volunteerId = $(this).data('volunteer-id');
        const isAttended = $(this).prop('checked');
        
        // Включаем/отключаем кнопку отзыва в зависимости от присутствия
        const reviewBtn = $(this).closest('tr').find('.review-volunteer-btn');
        
        if (isAttended) {
            reviewBtn.prop('disabled', false).removeClass('btn-outline-secondary').addClass('btn-outline-primary');
        } else {
            reviewBtn.prop('disabled', true).removeClass('btn-outline-primary').addClass('btn-outline-secondary');
        }
    });
}

/**
 * Отображение модального окна для оставления отзыва о волонтере
 * @param {number} volunteerId - ID волонтера
 * @param {string} volunteerName - Имя волонтера
 * @param {number} eventId - ID мероприятия
 * @param {boolean} reviewExists - Флаг существования отзыва
 */
function showReviewVolunteerModal(volunteerId, volunteerName, eventId, reviewExists) {
    const modal = $('#review-volunteer-modal');
    const form = $('#review-volunteer-form');
    
    // Очистка формы
    form.trigger('reset');
    
    // Заполнение полей
    $('#review-volunteer-id').val(volunteerId);
    $('#review-event-id').val(eventId);
    $('#review-volunteer-name').text(volunteerName);
    
    // Если отзыв уже существует, загружаем его данные
    if (reviewExists) {
        loadExistingVolunteerReview(volunteerId, eventId);
    }
    
    // Показываем модальное окно
    modal.modal('show');
}

/**
 * Загрузка существующего отзыва о волонтере
 * @param {number} volunteerId - ID волонтера
 * @param {number} eventId - ID мероприятия
 */
async function loadExistingVolunteerReview(volunteerId, eventId) {
    try {
        const response = await apiRequest(`/api/organization/events/${eventId}/volunteers/${volunteerId}/review`);
        
        if (response.ok) {
            const review = await response.json();
            
            if (review) {
                $('#review-rating').val(review.rating);
                $('#review-text').val(review.text);
            }
        }
    } catch (error) {
        console.error('Ошибка при загрузке отзыва о волонтере:', error);
        showAlert('Ошибка при загрузке отзыва о волонтере', 'danger');
    }
}

// ======================
// Обработчики форм
// ======================

/**
 * Обработка создания нового мероприятия
 * @param {Event} e - Событие отправки формы
 */
async function handleCreateEvent(e) {
    e.preventDefault();
    
    // Блокировка кнопки отправки
    const submitBtn = $('#event-submit-btn');
    submitBtn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Создание...');
    
    // Сбор данных формы
    const title = $('#event-title').val().trim();
    const description = $('#event-description').val().trim();
    const location = $('#event-location').val().trim();
    const startDate = $('#event-start-date').val();
    const endDate = $('#event-end-date').val();
    const volunteersNeeded = $('#event-volunteers-needed').val();
    const requiredSkills = $('#event-required-skills').val().trim();
    const requirements = $('#event-requirements').val().trim();
    
    try {
        const eventData = {
            title,
            description,
            location,
            startDate: new Date(startDate).toISOString(),
            endDate: new Date(endDate).toISOString(),
            volunteersNeeded: parseInt(volunteersNeeded),
            requiredSkills,
            requirements
        };
        
        const response = await apiRequest('/api/organization/events', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(eventData)
        });
        
        if (response.ok) {
            showAlert('Мероприятие успешно создано! Ожидайте одобрения модератором.', 'success');
            
            // Очистка формы
            $('#event-form').trigger('reset');
            
            // Перезагрузка списка мероприятий
            loadOrganizationEvents();
        } else {
            const errorData = await response.json();
            showAlert(`Ошибка при создании мероприятия: ${errorData.error || response.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при создании мероприятия:', error);
        showAlert('Ошибка при создании мероприятия: ' + error.message, 'danger');
    }
    
    // Разблокировка кнопки отправки
    submitBtn.prop('disabled', false).html('Создать мероприятие');
}

/**
 * Обработка обновления профиля организации
 * @param {Event} e - Событие отправки формы
 */
async function handleUpdateProfile(e) {
    e.preventDefault();
    
    // Блокировка кнопки отправки
    const submitBtn = $('#organization-profile-submit');
    submitBtn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Сохранение...');
    
    // Сбор данных формы
    const name = $('#organization-name').val().trim();
    const email = $('#organization-email').val().trim();
    const description = $('#organization-description').val().trim();
    const address = $('#organization-address').val().trim();
    const phone = $('#organization-phone').val().trim();
    const website = $('#organization-website').val().trim();
    const socialLinks = $('#organization-social-links').val().trim();
    
    try {
        const profileData = {
            name,
            email,
            description,
            address,
            phone,
            website,
            socialLinks
        };
        
        const response = await apiRequest('/api/organization/profile', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(profileData)
        });
        
        if (response.ok) {
            showAlert('Профиль организации успешно обновлен!', 'success');
            
            // Обновление данных профиля
            loadOrganizationProfile();
        } else {
            const errorData = await response.json();
            showAlert(`Ошибка при обновлении профиля: ${errorData.error || response.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при обновлении профиля:', error);
        showAlert('Ошибка при обновлении профиля: ' + error.message, 'danger');
    }
    
    // Разблокировка кнопки отправки
    submitBtn.prop('disabled', false).html('Сохранить изменения');
}

/**
 * Обработка ответа на отклик волонтера
 * @param {number} applicationId - ID отклика
 * @param {string} status - Статус (approved или rejected)
 * @param {string} response - Текст ответа
 */
async function respondToApplication(applicationId, status, response) {
    try {
        const responseData = {
            status,
            response
        };
        
        const apiResponse = await apiRequest(`/api/organization/applications/${applicationId}/respond`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(responseData)
        });
        
        if (apiResponse.ok) {
            showAlert('Отклик волонтера успешно обработан!', 'success');
            
            // Закрытие модального окна
            $('#volunteer-application-modal').modal('hide');
            
            // Перезагрузка списка откликов
            loadVolunteerApplications();
        } else {
            const errorData = await apiResponse.json();
            showAlert(`Ошибка при обработке отклика: ${errorData.error || apiResponse.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при обработке отклика:', error);
        showAlert('Ошибка при обработке отклика: ' + error.message, 'danger');
    }
}

/**
 * Обработка сохранения хронологии мероприятия
 */
async function handleSaveChronology() {
    // Сбор данных формы
    const eventId = $('#chronology-event-id').val();
    const chronologyId = $('#chronology-id').val();
    const actualStartDate = $('#chronology-actual-start-date').val();
    const actualEndDate = $('#chronology-actual-end-date').val();
    const actualStartTime = $('#chronology-actual-start-time').val();
    const actualEndTime = $('#chronology-actual-end-time').val();
    const actualVolunteersCount = $('#chronology-actual-volunteers-count').val();
    const status = $('#chronology-status').val();
    const notes = $('#chronology-notes').val().trim();
    
    // Формирование полных дат с временем
    const actualStartDateTime = new Date(`${actualStartDate}T${actualStartTime}`);
    const actualEndDateTime = new Date(`${actualEndDate}T${actualEndTime}`);
    
    // Сбор данных о присутствии волонтеров
    const participants = [];
    $('.chronology-volunteer-attendance').each(function() {
        const volunteerId = $(this).data('volunteer-id');
        const attended = $(this).prop('checked');
        
        participants.push({
            volunteerId,
            attended
        });
    });
    
    // Формирование данных хронологии
    const chronologyData = {
        eventId: parseInt(eventId),
        actualStartDate: actualStartDateTime.toISOString(),
        actualEndDate: actualEndDateTime.toISOString(),
        actualVolunteersCount: parseInt(actualVolunteersCount),
        status,
        notes,
        participants
    };
    
    try {
        let response;
        
        if (chronologyId) {
            // Обновление существующей хронологии
            response = await apiRequest(`/api/organization/events/${eventId}/chronology/${chronologyId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(chronologyData)
            });
        } else {
            // Создание новой хронологии
            response = await apiRequest(`/api/organization/events/${eventId}/chronology`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(chronologyData)
            });
        }
        
        if (response.ok) {
            showAlert('Хронология мероприятия успешно сохранена!', 'success');
            
            // Скрытие формы
            $('#chronology-form-container').hide();
            
            // Перезагрузка хронологии
            loadOrganizationChronology();
        } else {
            const errorData = await response.json();
            showAlert(`Ошибка при сохранении хронологии: ${errorData.error || response.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при сохранении хронологии:', error);
        showAlert('Ошибка при сохранении хронологии: ' + error.message, 'danger');
    }
}

/**
 * Обработка сохранения отзыва о волонтере
 */
async function handleSaveVolunteerReview() {
    // Сбор данных формы
    const volunteerId = $('#review-volunteer-id').val();
    const eventId = $('#review-event-id').val();
    const rating = $('#review-rating').val();
    const text = $('#review-text').val().trim();
    
    // Проверка данных
    if (!rating) {
        showAlert('Пожалуйста, выберите оценку для волонтера', 'warning');
        return;
    }
    
    try {
        const reviewData = {
            volunteerId: parseInt(volunteerId),
            eventId: parseInt(eventId),
            rating: parseInt(rating),
            text
        };
        
        const response = await apiRequest(`/api/organization/volunteer-reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(reviewData)
        });
        
        if (response.ok) {
            showAlert('Отзыв о волонтере успешно сохранен!', 'success');
            
            // Закрытие модального окна
            $('#review-volunteer-modal').modal('hide');
            
            // Перезагрузка хронологии
            loadOrganizationChronology();
        } else {
            const errorData = await response.json();
            showAlert(`Ошибка при сохранении отзыва: ${errorData.error || response.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при сохранении отзыва о волонтере:', error);
        showAlert('Ошибка при сохранении отзыва о волонтере: ' + error.message, 'danger');
    }
}

// ======================
// Вспомогательные функции
// ======================

/**
 * Удаление мероприятия
 * @param {number} eventId - ID мероприятия
 */
async function deleteEvent(eventId) {
    try {
        const response = await apiRequest(`/api/organization/events/${eventId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showAlert('Мероприятие успешно удалено!', 'success');
            
            // Перезагрузка списка мероприятий
            loadOrganizationEvents();
        } else {
            const errorData = await response.json();
            showAlert(`Ошибка при удалении мероприятия: ${errorData.error || response.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при удалении мероприятия:', error);
        showAlert('Ошибка при удалении мероприятия: ' + error.message, 'danger');
    }
}

/**
 * Создание нового чата с волонтером
 * @param {number} volunteerId - ID волонтера
 */
async function createNewChat(volunteerId) {
    try {
        const response = await apiRequest('/api/chats', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                participantId: volunteerId
            })
        });
        
        if (response.ok) {
            const chatData = await response.json();
            
            // Перенаправление на страницу чата
            window.open(`/chat/${chatData.id}`, '_blank');
        } else {
            const errorData = await response.json();
            showAlert(`Ошибка при создании чата: ${errorData.error || response.statusText}`, 'danger');
        }
    } catch (error) {
        console.error('Ошибка при создании чата:', error);
        showAlert('Ошибка при создании чата: ' + error.message, 'danger');
    }
}

/**
 * Отображение загрузчика в указанном контейнере
 * @param {string} container - Селектор контейнера
 */
function showLoadingSpinner(container) {
    $(container).html(`
        <div class="text-center py-5">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Загрузка...</span>
            </div>
        </div>
    `);
}

/**
 * Скрытие загрузчика в указанном контейнере
 * @param {string} container - Селектор контейнера
 */
function hideLoadingSpinner(container) {
    // Ничего не делаем, контент заменит спиннер
}

/**
 * Отображение уведомления
 * @param {string} message - Текст уведомления
 * @param {string} type - Тип уведомления (success, danger, warning, info)
 */
function showAlert(message, type = 'info') {
    const alertId = 'global-alert-' + new Date().getTime();
    
    const alertHtml = `
    <div id="${alertId}" class="alert alert-${type} alert-dismissible fade show" role="alert">
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
    `;
    
    // Проверяем, существует ли контейнер уведомлений
    if ($('#alert-container').length === 0) {
        $('body').prepend(`
            <div id="alert-container" style="position: fixed; top: 20px; right: 20px; max-width: 400px; z-index: 9999;"></div>
        `);
    }
    
    // Добавляем уведомление
    $('#alert-container').append(alertHtml);
    
    // Автоматически скрываем через 5 секунд
    setTimeout(() => {
        $(`#${alertId}`).alert('close');
    }, 5000);
}

// Инициализация при загрузке страницы
$(document).ready(function() {
    // Кнопка создания чата
    $('#start-chat-btn').on('click', function() {
        const volunteerId = $(this).data('volunteer-id');
        
        if (volunteerId) {
            createNewChat(volunteerId);
        }
    });
    
    // Инициализация панели управления
    initOrganizationDashboard();
});