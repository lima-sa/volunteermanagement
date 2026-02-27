/**
 * Функциональность панели управления волонтера
 * Управляет профилем волонтера, заявками и просмотром проектов
 * 
 * Volunteer dashboard functionality for the volunteering platform
 * Handles volunteer profile, applications, and project browsing
 */

let volunteerProfile = null;         // Профиль волонтера
let volunteerApplications = [];      // Заявки волонтера
let availableProjects = [];          // Доступные проекты
let availableEvents = [];            // Доступные мероприятия
let myEvents = [];                   // Мои мероприятия (локальный)
let eventNotifications = [];         // Уведомления о мероприятиях
let calendarEvents = [];             // События для календаря (локальный)
let currentCalendarView = 'month';    // Текущий вид календаря (month, week)
let currentCalendarDate = new Date(); // Текущая дата в календаре
let calendarInitialized = false;      // Флаг инициализации календаря
let chatRooms = [];                  // Комнаты чата
let volunteerReviews = [];           // Отзывы о волонтере

// Обеспечиваем глобальный доступ через window
window.myEvents = window.myEvents || []; // Глобальный массив мероприятий
window.calendarEvents = window.calendarEvents || []; // Глобальный массив событий для календаря

/**
 * Функция инициализации календаря для интеграции с другими модулями
 * Эта функция вызывается из volunteer.html
 */
function initCalendar() {
    console.log('Инициализация календаря из модуля volunteer.js');
    
    // Инициализируем календарь, если он еще не был инициализирован
    if (!calendarInitialized) {
        // ПРИНУДИТЕЛЬНАЯ ЗАГРУЗКА: Синхронизируем данные из локальных переменных в глобальные window
        console.log('ПРИНУДИТЕЛЬНАЯ СИНХРОНИЗАЦИЯ: myEvents -> window.myEvents');
        window.myEvents = myEvents.slice(); // Копия массива
        
        console.log('ПРИНУДИТЕЛЬНАЯ СИНХРОНИЗАЦИЯ: myEvents -> window.calendarEvents');
        // Преобразуем myEvents в формат calendarEvents
        window.calendarEvents = myEvents.map(event => {
            return {
                id: event.id || event.eventId,
                title: event.title || event.eventTitle,
                date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                status: event.status,
                location: event.location || event.eventLocation,
                organization: event.organizationName
            };
        });
        
        // Обратное копирование для локальных переменных
        calendarEvents = window.calendarEvents.slice();
        
        console.log(`Состояние данных: 
            myEvents: ${myEvents.length} событий
            window.myEvents: ${window.myEvents.length} событий
            calendarEvents: ${calendarEvents.length} событий
            window.calendarEvents: ${window.calendarEvents.length} событий`);
            
        try {
            // Проверяем наличие container для календаря
            const calendarTab = document.getElementById('calendar-tab');
            if (!calendarTab) {
                console.error('Не найден div#calendar-tab!');
                return;
            }
            
            // Если в контейнере уже есть наш контент, считаем календарь инициализированным
            if (calendarTab.querySelector('.calendar-container')) {
                console.log('Календарь уже инициализирован');
                calendarInitialized = true;
                return;
            }
            
            // Загружаем мероприятия, если они еще не загружены
            if (!window.myEvents || window.myEvents.length === 0) {
                console.log('Запускаем принудительную загрузку мероприятий для календаря');
                loadMyEvents();
            } else {
                console.log('Используем уже загруженные мероприятия:', window.myEvents.length);
            }
            
            // Рендерим календарь
            renderCalendar();
            
            // Устанавливаем флаг инициализации
            calendarInitialized = true;
            console.log('Календарь успешно инициализирован');
        } catch (error) {
            console.error('Ошибка инициализации календаря:', error);
        }
    } else {
        console.log('Календарь уже был инициализирован ранее');
    }
}

/**
 * Инициализация панели управления волонтера
 * 
 * Initialize the volunteer dashboard
 */
function initVolunteerDashboard() {
    // Проверка авторизации
    // Check authorization
    if (!checkAuthorization('volunteer')) return;

    // Инициализируем глобальные массивы для календаря
    // Initialize global arrays for calendar
    window.calendarEvents = [];

    // Загрузка исходных данных
    // Load initial data
    loadVolunteerProfile();            // Загрузка профиля волонтера
    loadVolunteerApplications();       // Загрузка заявок волонтера
    loadAvailableProjects();           // Загрузка доступных проектов
    loadAvailableEvents();             // Загрузка доступных мероприятий
    loadMyEvents();                    // Загрузка моих мероприятий
    loadEventNotifications();
    loadVolunteerReviews();            // Загрузка отзывов о волонтере

    // Set up event listeners
    document.getElementById('profile-form').addEventListener('submit', updateVolunteerProfile);
    document.getElementById('refresh-applications').addEventListener('click', loadVolunteerApplications);
    document.getElementById('refresh-projects').addEventListener('click', loadAvailableProjects);
    document.getElementById('refresh-available-events').addEventListener('click', loadAvailableEvents);
    document.getElementById('refresh-my-events').addEventListener('click', loadMyEvents);
    document.getElementById('refresh-reviews').addEventListener('click', loadVolunteerReviews);

    // Обработчик для кнопки обновления списка чатов
    const refreshChatsBtn = document.getElementById('refresh-chats');
    if (refreshChatsBtn) {
        refreshChatsBtn.addEventListener('click', function() {
            console.log('Нажата кнопка обновления списка чатов');
            console.log('Проверяем состояние авторизации перед загрузкой чатов:');
            console.log('- authToken:', localStorage.getItem('authToken') ? 'присутствует' : 'отсутствует');
            console.log('- token (для WebSocket):', localStorage.getItem('token') ? 'присутствует' : 'отсутствует');
            console.log('- userRole:', localStorage.getItem('userRole'));

            // Синхронизируем токены для обратной совместимости
            if (localStorage.getItem('authToken') && !localStorage.getItem('token')) {
                localStorage.setItem('token', localStorage.getItem('authToken'));
                console.log('Синхронизировали token с authToken');
            }

            loadChatRooms();
        });
    }

    // Обработчик событий для кнопок фильтрации уже добавляется ниже

    // Обработчик кнопки обновления списка мероприятий
    document.getElementById('refresh-my-events').addEventListener('click', function() {
        console.log('Обновление списка мероприятий');
        loadMyEvents();
    });

    // Event pills for filtering events
    document.querySelectorAll('#event-status-pills .nav-link').forEach(pill => {
        pill.addEventListener('click', function() {
            const filter = this.getAttribute('data-filter');
            filterEvents(filter);

            // Update active class
            document.querySelectorAll('#event-status-pills .nav-link').forEach(p => p.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // Set up calendar controls
    document.getElementById('view-month').addEventListener('click', function() {
        showCalendarView('month');
    });
    document.getElementById('view-week').addEventListener('click', function() {
        showCalendarView('week');
    });
    document.getElementById('prev-period').addEventListener('click', navigateCalendarPrev);
    document.getElementById('next-period').addEventListener('click', navigateCalendarNext);

    // Обработчик клика на вкладку чатов
    const chatsTabButton = document.getElementById('chats-tab-button');
    if (chatsTabButton) {
        chatsTabButton.addEventListener('click', function() {
            console.log('Клик по вкладке чатов - загружаем чаты');
            // Всегда загружаем чаты при клике на вкладку
            loadChatRooms();
        });
    } else {
        console.error('Элемент вкладки чатов не найден!');
    }

    // Set up search
    document.getElementById('search-button').addEventListener('click', searchProjects);
    document.getElementById('search-query').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            searchProjects();
        }
    });

    // Set up filtering
    document.getElementById('filter-form').addEventListener('submit', (e) => {
        e.preventDefault();
        loadAvailableProjects();
        loadAvailableEvents();
    });

    // Set up event status filter pills
    document.querySelectorAll('#event-status-pills .nav-link').forEach(pill => {
        pill.addEventListener('click', function() {
            document.querySelectorAll('#event-status-pills .nav-link').forEach(p => {
                p.classList.remove('active');
            });
            this.classList.add('active');
            filterEvents(this.getAttribute('data-filter'));
        });
    });

    // Добавляем обработчик для сброса фильтров (если кнопка есть)
    const resetButton = document.querySelector('#filter-form button[type="reset"]');
    if (resetButton) {
        resetButton.addEventListener('click', () => {
            setTimeout(() => {
                loadAvailableProjects();
                loadAvailableEvents();
            }, 100); // Небольшая задержка, чтобы форма успела сбросить значения
        });
    }

    // Обработчики календаря уже добавлены выше

    // Set up tab switching
    setupTabs();

    // Initialize location autocomplete
    if (typeof initLocationAutocomplete === 'function') {
        initLocationAutocomplete('.location-input');
    }
}

/**
 * Set up tab switching functionality
 */
function setupTabs() {
    const tabs = document.querySelectorAll('.nav-link[data-bs-toggle="tab"]');
    tabs.forEach(tab => {
        tab.addEventListener('shown.bs.tab', async (e) => {
            // Refresh data when tab is shown
            const targetTab = e.target.getAttribute('href');
            if (targetTab === '#profile-tab') {
                loadVolunteerProfile();
            } else if (targetTab === '#applications-tab') {
                loadVolunteerApplications();
            } else if (targetTab === '#calendar-tab') {
                console.log('Переключение на вкладку календаря');

                // Инициализируем массив событий календаря
                if (!window.calendarEvents) {
                    console.log('События в календаре отсутствуют, инициализирую массив...');
                    window.calendarEvents = [];
                    calendarEvents = [];
                }

                // Затем рендерим календарь с реальными событиями
                await renderCalendar();

                // Принудительно вызываем подсветку ячеек после рендеринга
                setTimeout(() => {
                    console.log('Принудительная подсветка ячеек после перехода на вкладку календаря');
                    highlightApprovedEventCells();
                }, 500);
            } else if (targetTab === '#projects-tab') {
                loadAvailableProjects();
                loadAvailableEvents();
            } else if (targetTab === '#my-events-tab') {
                loadMyEvents();
            } else if (targetTab === '#calendar-tab') {
                await renderCalendar();
            } else if (targetTab === '#chats-tab') {
                loadChatRooms();
            }
        });
    });
}

/**
 * Load volunteer profile from the API
 */
async function loadVolunteerProfile() {
    try {
        const profileContainer = document.getElementById('profile-container');
        profileContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // apiRequest уже возвращает данные, а не response
        volunteerProfile = await apiRequest('/api/volunteer/profile');
        displayVolunteerProfile();
    } catch (error) {
        console.error('Error loading volunteer profile:', error);
        showAlert('Failed to load profile: ' + error.message, 'danger');

        const profileContainer = document.getElementById('profile-container');
        profileContainer.innerHTML = '<div class="alert alert-danger">Failed to load profile</div>';
    }
}

/**
 * Display volunteer profile in the form
 */
function displayVolunteerProfile() {
    if (!volunteerProfile) return;

    // Set form values
    document.getElementById('email').value = volunteerProfile.email || '';
    document.getElementById('firstName').value = volunteerProfile.firstName || '';
    document.getElementById('lastName').value = volunteerProfile.lastName || '';
    document.getElementById('phone').value = volunteerProfile.phone || '';
    document.getElementById('location').value = volunteerProfile.location || '';

    // Handle skills and interests (comma-separated)
    document.getElementById('skills').value = (volunteerProfile.skills || []).join(', ');
    document.getElementById('interests').value = (volunteerProfile.interests || []).join(', ');

    // Show profile summary
    const profileSummary = document.getElementById('profile-summary');
    profileSummary.innerHTML = `
    <div class="card">
        <div class="card-body">
            <h5 class="card-title">${escapeHtml(volunteerProfile.firstName || '')} ${escapeHtml(volunteerProfile.lastName || '')}</h5>
            <p class="text-muted"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(volunteerProfile.location || 'No location specified')}</p>
            <div class="mb-3">
                <h6><i class="fas fa-tools"></i> Skills</h6>
                <div>
                    ${(volunteerProfile.skills || []).length > 0 
                        ? (volunteerProfile.skills || []).map(skill => `<span class="badge bg-secondary me-1">${escapeHtml(skill)}</span>`).join('')
                        : '<span class="text-muted">No skills specified</span>'}
                </div>
            </div>
            <div>
                <h6><i class="fas fa-heart"></i> Interests</h6>
                <div>
                    ${(volunteerProfile.interests || []).length > 0 
                        ? (volunteerProfile.interests || []).map(interest => `<span class="badge bg-info me-1">${escapeHtml(interest)}</span>`).join('')
                        : '<span class="text-muted">No interests specified</span>'}
                </div>
            </div>
        </div>
    </div>
    `;
}

/**
 * Update volunteer profile
 * @param {Event} e - Form submission event
 */
async function updateVolunteerProfile(e) {
    e.preventDefault();

    const profileData = {
        email: document.getElementById('email').value.trim(),
        firstName: document.getElementById('firstName').value.trim(),
        lastName: document.getElementById('lastName').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        location: document.getElementById('location').value.trim(),
        skills: document.getElementById('skills').value.split(',').map(s => s.trim()).filter(s => s),
        interests: document.getElementById('interests').value.split(',').map(s => s.trim()).filter(s => s)
    };

    try {
        // apiRequest уже возвращает данные, а не response
        volunteerProfile = await apiRequest('/api/volunteer/profile', {
            method: 'PUT',
            body: JSON.stringify(profileData)
        });
        displayVolunteerProfile();

        showAlert('Profile updated successfully', 'success');
    } catch (error) {
        console.error('Error updating profile:', error);
        showAlert('Failed to update profile: ' + error.message, 'danger');
    }
}

/**
 * Load volunteer applications from the API
 */
async function loadVolunteerApplications() {
    try {
        const applicationsContainer = document.getElementById('applications-container');
        applicationsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // apiRequest уже возвращает данные, а не response
        volunteerApplications = await apiRequest('/api/volunteer/applications');
        displayVolunteerApplications();
    } catch (error) {
        console.error('Error loading applications:', error);
        showAlert('Failed to load applications: ' + error.message, 'danger');

        const applicationsContainer = document.getElementById('applications-container');
        applicationsContainer.innerHTML = '<div class="alert alert-danger">Failed to load applications</div>';
    }
}

/**
 * Display volunteer applications
 */
function displayVolunteerApplications() {
    const applicationsContainer = document.getElementById('applications-container');

    if (!volunteerApplications || volunteerApplications.length === 0) {
        applicationsContainer.innerHTML = '<div class="alert alert-info">You have not applied to any projects yet.</div>';
        return;
    }

    let html = '';
    volunteerApplications.forEach(app => {
        const created = new Date(app.created).toLocaleDateString();
        const updated = new Date(app.updated).toLocaleDateString();

        let statusBadge = '';
        switch (app.status) {
            case 'pending':
                statusBadge = '<span class="badge bg-warning">Pending</span>';
                break;
            case 'approved':
                statusBadge = '<span class="badge bg-success">Approved</span>';
                break;
            case 'rejected':
                statusBadge = '<span class="badge bg-danger">Rejected</span>';
                break;
            case 'cancelled':
                statusBadge = '<span class="badge bg-secondary">Cancelled</span>';
                break;
            case 'completed':
                statusBadge = '<span class="badge bg-info">Completed</span>';
                break;
        }

        html += `
        <div class="card mb-3">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">Project ID: ${app.projectId}</h5>
                ${statusBadge}
            </div>
            <div class="card-body">
                <p><strong>Applied on:</strong> ${created}</p>
                <p><strong>Last updated:</strong> ${updated}</p>
                ${app.message ? `<p><strong>Your message:</strong> ${escapeHtml(app.message)}</p>` : ''}
                ${app.status === 'pending' ? `
                <div class="d-flex justify-content-end">
                    <button class="btn btn-danger cancel-application" data-id="${app.id}">
                        <i class="fas fa-times"></i> Cancel Application
                    </button>
                </div>
                ` : ''}
            </div>
        </div>
        `;
    });

    applicationsContainer.innerHTML = html;

    // Add event listeners to cancel buttons
    document.querySelectorAll('.cancel-application').forEach(button => {
        button.addEventListener('click', async (e) => {
            const appId = e.target.closest('button').getAttribute('data-id');
            await cancelApplication(appId);
        });
    });
}

/**
 * Cancel an application
 * @param {string} id - Application ID
 */
async function cancelApplication(id) {
    try {
        if (!confirm('Are you sure you want to cancel this application?')) {
            return;
        }

        // apiRequest уже возвращает данные, а не response
        await apiRequest(`/api/volunteer/applications/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ status: 'cancelled' })
        });

        showAlert('Application cancelled successfully', 'success');

        // Reload applications
        await loadVolunteerApplications();
    } catch (error) {
        console.error('Error cancelling application:', error);
        showAlert('Failed to cancel application: ' + error.message, 'danger');
    }
}

/**
 * Search for projects and events using search query
 */
async function searchProjects() {
    const query = document.getElementById('search-query').value.trim();

    if (!query) {
        showAlert('Введите поисковый запрос', 'warning');
        return;
    }

    try {
        // Показываем индикаторы загрузки в обоих контейнерах
        const projectsContainer = document.getElementById('projects-container');
        projectsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        const eventsContainer = document.getElementById('available-events-container');
        eventsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // Поиск проектов
        const projectParams = new URLSearchParams();
        projectParams.append('query', query);

        const projectUrl = `/api/volunteer/projects/search?${projectParams.toString()}`;
        availableProjects = await apiRequest(projectUrl);
        displayAvailableProjects();

        // Получаем доступные мероприятия и фильтруем их на клиенте
        const today = new Date().toISOString().split('T')[0];
        const eventParams = new URLSearchParams();
        eventParams.append('status', 'approved');
        eventParams.append('minDate', today);

        const eventUrl = `/api/volunteer/events/available?${eventParams.toString()}`;
        let events = await apiRequest(eventUrl);

        // Фильтрация мероприятий на клиенте по поисковому запросу
        availableEvents = events.filter(event => {
            const searchableText = [
                event.title,
                event.description,
                event.location,
                event.organizationName
            ].join(' ').toLowerCase();

            return searchableText.includes(query.toLowerCase());
        });

        displayAvailableEvents();
    } catch (error) {
        console.error('Ошибка поиска:', error);
        showAlert('Не удалось выполнить поиск: ' + error.message, 'danger');

        const projectsContainer = document.getElementById('projects-container');
        projectsContainer.innerHTML = '<div class="alert alert-danger">Ошибка при выполнении поиска</div>';

        const eventsContainer = document.getElementById('available-events-container');
        eventsContainer.innerHTML = '<div class="alert alert-danger">Ошибка при выполнении поиска</div>';
    }
}

/**
 * Load available projects from the API
 */
async function loadAvailableProjects() {
    try {
        const projectsContainer = document.getElementById('projects-container');
        projectsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // Get filter values
        const location = document.getElementById('filter-location').value.trim();
        const category = document.getElementById('filter-category').value.trim();
        const startDate = document.getElementById('filter-start-date').value;
        const endDate = document.getElementById('filter-end-date').value;
        const organization = document.getElementById('filter-organization').value.trim();

        // Build query params
        const params = new URLSearchParams();
        if (location) params.append('location', location);
        if (category) params.append('category', category);
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (organization) params.append('organization', organization);

        const url = `/api/volunteer/projects${params.toString() ? '?' + params.toString() : ''}`;
        // apiRequest уже возвращает данные, а не response
        availableProjects = await apiRequest(url);
        displayAvailableProjects();
        // Загружаем названия организаций
        loadOrganizationNames();
    } catch (error) {
        console.error('Ошибка загрузки мероприятий:', error);
        showAlert('Не удалось загрузить мероприятия: ' + error.message, 'danger');

        const projectsContainer = document.getElementById('projects-container');
        projectsContainer.innerHTML = '<div class="alert alert-danger">Не удалось загрузить мероприятия</div>';
    }
}

/**
 * Display available projects
 */
function displayAvailableProjects() {
    const projectsContainer = document.getElementById('projects-container');

    if (!availableProjects || availableProjects.length === 0) {
        projectsContainer.innerHTML = '<div class="alert alert-info">No projects available matching your criteria.</div>';
        return;
    }

    let html = '';
    availableProjects.forEach(project => {
        const startDate = new Date(project.startDate).toLocaleDateString();
        const endDate = new Date(project.endDate).toLocaleDateString();

        html += `
        <div class="card mb-4">
            <div class="card-header">
                <h5 class="mb-0">${escapeHtml(project.title)}</h5>
            </div>
            <div class="card-body">
                <div class="mb-3">
                    <span class="badge bg-info">${escapeHtml(project.category)}</span>
                    <span class="badge bg-secondary"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(project.location)}</span>
                </div>
                <p>${escapeHtml(project.description)}</p>
                <div class="row mb-3">
                    <div class="col-md-6">
                        <p><strong>Start Date:</strong> ${startDate}</p>
                        <p><strong>End Date:</strong> ${endDate}</p>
                    </div>
                    <div class="col-md-6">
                        <p><strong>Volunteers Required:</strong> ${project.volunteersRequired}</p>
                        <p><strong>Organization:</strong> <span class="org-name" data-org-id="${project.organizationId}">Загружается...</span></p>
                    </div>
                </div>
                <div class="mb-3">
                    <h6>Requirements:</h6>
                    <p>${escapeHtml(project.requirements)}</p>
                </div>
                <div class="d-flex justify-content-end">
                    <button class="btn btn-primary apply-project" data-id="${project.id}" data-bs-toggle="modal" data-bs-target="#application-modal">
                        <i class="fas fa-paper-plane"></i> Apply
                    </button>
                </div>
            </div>
        </div>
        `;
    });

    projectsContainer.innerHTML = html;

    // Загрузка названий организаций
    loadOrganizationNames();

    // Add event listeners to apply buttons
    document.querySelectorAll('.apply-project').forEach(button => {
        button.addEventListener('click', (e) => {
            const projectId = e.target.closest('button').getAttribute('data-id');
            
            // Проверяем существование элементов формы перед установкой значений
            const projectIdInput = document.getElementById('project-id');
            const itemTypeInput = document.getElementById('item-type');
            const modalTitleSpan = document.getElementById('modal-project-title');
            const modalLabel = document.getElementById('applicationModalLabel');
            
            if (!projectIdInput || !itemTypeInput) {
                console.error('Элементы формы не найдены');
                showAlert('Ошибка при отображении формы заявки', 'danger');
                return;
            }
            
            projectIdInput.value = projectId;
            itemTypeInput.value = 'project'; // Устанавливаем тип элемента как project

            // Find the project title to display in modal
            const project = availableProjects.find(p => p.id === parseInt(projectId));
            if (project) {
                if (modalTitleSpan) modalTitleSpan.textContent = project.title;
                
                // Настраиваем заголовок модального окна
                if (modalLabel) modalLabel.textContent = 'Подача заявки на проект: ' + project.title;
            }
        });
    });

    // Set up application form submission
    const applicationForm = document.getElementById('application-form');
    console.log('Application form found:', applicationForm);
    if (applicationForm) {
        console.log('Adding submit event listener to application form');
        applicationForm.addEventListener('submit', submitApplication);
        
        // Добавим обработчик на кнопку отправки формы напрямую (как запасной вариант)
        const submitButton = document.querySelector('#application-form + .modal-footer button[type="submit"]');
        if (submitButton) {
            console.log('Adding click event listener to form submit button');
            submitButton.addEventListener('click', function(e) {
                e.preventDefault();
                console.log('Submit button clicked directly');
                submitApplication(new Event('submit'));
            });
        } else {
            console.error('Submit button not found!');
        }
    } else {
        console.error('Application form not found!');
    }
}

/**
 * Submit an application to a project or event
 * @param {Event} e - Form submission event
 */
async function submitApplication(e) {
    e.preventDefault();
    
    // Подробное логирование данных формы
    console.log('Submitting application form...');

    // Получаем элементы формы с проверкой их существования
    const projectIdElement = document.getElementById('project-id');
    const itemTypeElement = document.getElementById('item-type');
    const messageElement = document.getElementById('application-message');
    
    if (!projectIdElement || !messageElement) {
        console.error('Не найдены обязательные элементы формы подачи заявки');
        showAlert('Ошибка при отправке заявки: не найдены обязательные элементы формы', 'danger');
        return;
    }

    const itemId = projectIdElement.value;
    const itemType = itemTypeElement ? itemTypeElement.value : 'project'; // По умолчанию project если элемент отсутствует
    const message = messageElement.value.trim();
    
    console.log('Application data:', { 
        itemId, 
        itemType, 
        message 
    });

    try {
        // В зависимости от типа элемента (проект или мероприятие) выбираем правильный API
        let apiEndpoint;
        let requestBody;

        if (itemType === 'event') {
            // Отклик на мероприятие
            apiEndpoint = '/api/volunteer/event-participants';
            requestBody = {
                eventId: parseInt(itemId),
                message
            };
            console.log('Sending event participation request:', requestBody);
        } else {
            // Отклик на проект (существующий функционал)
            apiEndpoint = '/api/volunteer/applications';
            requestBody = {
                projectId: parseInt(itemId),
                message
            };
            console.log('Sending project application request:', requestBody);
        }

        // Добавляем логирование перед отправкой запроса
        console.log('Sending API request to:', apiEndpoint);

        try {
            // Пробуем использовать прямой вызов fetch, чтобы исключить проблемы с apiRequest
            console.log('Using direct fetch for debugging');
            
            // Получаем JWT токен из localStorage
            const authToken = localStorage.getItem('authToken');
            if (!authToken) {
                throw new Error('Не авторизован! Пожалуйста, войдите в систему');
            }
            
            // Выполняем запрос с правильными заголовками
            const fetchResponse = await fetch(apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                },
                body: JSON.stringify(requestBody)
            });
            
            console.log('Fetch response status:', fetchResponse.status);
            
            // Проверяем статус ответа
            if (!fetchResponse.ok) {
                const errorText = await fetchResponse.text();
                throw new Error(`Ошибка сервера: ${fetchResponse.status} ${errorText}`);
            }
            
            // Получаем данные из ответа
            const response = await fetchResponse.json();
            console.log('Response received:', response);
            
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('application-modal'));
            if (modal) {
                console.log('Closing application modal');
                modal.hide();
            } else {
                console.warn('Modal instance not found');
            }
    
            // Clear form
            const messageField = document.getElementById('application-message');
            if (messageField) messageField.value = '';
    
            // Показываем разные сообщения в зависимости от типа
            if (itemType === 'event') {
                showAlert('Ваша заявка на участие в мероприятии успешно отправлена', 'success');
                console.log('Reloading my events list');
                // Обновляем список мероприятий
                await loadMyEvents();
            } else {
                showAlert('Заявка на проект успешно отправлена', 'success');
                console.log('Reloading applications list');
                // Обновляем список заявок
                await loadVolunteerApplications();
            }
        } catch (fetchError) {
            console.error('Direct fetch error:', fetchError);
            console.error('Fetch error details:', fetchError.stack);
            throw fetchError; // Пробрасываем ошибку для обработки во внешнем блоке catch
        }
    } catch (error) {
        console.error('Error submitting application:', error);
        console.error('Error details:', error.stack);
        showAlert('Не удалось отправить заявку: ' + error.message, 'danger');
    }
}

/**
 * Load my events from the API
 */
async function loadMyEvents(forceSync = false) {
    try {
        console.log('Загрузка моих событий (forceSync:', forceSync, ')');
        
        // Получаем контейнер для отображения мероприятий
        const myEventsContainer = document.getElementById('my-events-container');

        // Показываем индикатор загрузки
        myEventsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // Загружаем данные о мероприятиях волонтера через API participations (те, на которые откликнулся)
        const freshEvents = await apiRequest('/api/volunteer/participations');

        console.log('Загружено мероприятий с откликами:', freshEvents.length);
        
        // Обновляем все варианты массивов мероприятий
        myEvents = freshEvents; // Локальный массив
        window.myEvents = freshEvents; // Глобальный массив
        
        // Создаем версию для календаря
        const calendarFormatEvents = freshEvents.map(event => {
            return {
                id: event.id || event.eventId,
                title: event.title || event.eventTitle,
                date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                status: event.status,
                location: event.location || event.eventLocation,
                organization: event.organizationName
            };
        });
        
        // Сохраняем для календаря
        calendarEvents = calendarFormatEvents;
        window.calendarEvents = calendarFormatEvents;
        
        console.log('СИНХРОНИЗАЦИЯ: обновлены массивы данных');
        console.log(`- myEvents: ${myEvents.length} событий`);
        console.log(`- window.myEvents: ${window.myEvents.length} событий`);
        console.log(`- calendarEvents: ${calendarEvents.length} событий`);
        console.log(`- window.calendarEvents: ${window.calendarEvents.length} событий`);
        
        // Если требуется принудительная синхронизация, выходим здесь
        if (forceSync) {
            return freshEvents;
        }

        // Проверяем, есть ли изменения в статусе мероприятий
        let statusChanged = false;
        if (window.myEvents && window.myEvents.length > 0) {
            freshEvents.forEach(newEvent => {
                const oldEvent = window.myEvents.find(event => event.id === newEvent.id);
                if (oldEvent && oldEvent.status !== newEvent.status) {
                    // Статус изменился, нужно обновить календарь
                    statusChanged = true;
                }
            });
        }

        // Обновляем глобальные переменные с мероприятиями
        window.myEvents = freshEvents;
        myEvents = freshEvents;
        
        // Обеспечиваем совместимость с календарем
        window.calendarEvents = freshEvents.map(event => {
            return {
                id: event.id || event.eventId,
                title: event.title || event.eventTitle,
                date: new Date(event.startDate || event.eventDate || event.date),
                status: event.status,
                location: event.location || event.eventLocation,
                organization: event.organizationName
            };
        });

        if (!myEvents || myEvents.length === 0) {
            // Если мероприятий с откликом нет, показываем пустое состояние
            const emptyStateHtml = `
                <div class="empty-state">
                    <div class="empty-state-icon"><i class="fas fa-calendar-day"></i></div>
                    <div class="empty-state-message">У вас нет мероприятий</div>
                    <div class="empty-state-description">
                        На данный момент у вас нет мероприятий, на которые вы откликнулись. Вы можете найти интересные мероприятия во вкладке "Поиск мероприятий".
                    </div>
                    <button class="btn btn-primary mt-3" id="goto-search-projects">
                        <i class="fas fa-search"></i> Найти мероприятия
                    </button>
                </div>
            `;

            // Отображаем сообщение
            myEventsContainer.innerHTML = emptyStateHtml;

            // Добавляем обработчик для кнопки поиска мероприятий
            document.getElementById('goto-search-projects').addEventListener('click', () => {
                document.getElementById('projects-tab-button').click();
            });

            return;
        }

        // Добавим логирование для проверки оригинальных статусов
        console.log('Статусы участия в мероприятиях:', myEvents.map(e => e.status));

        // Преобразуем данные в формат, подходящий для отображения
        myEvents = myEvents.map(participation => {
            // Проверяем, что статус действительно строка
            const status = String(participation.status).trim().toLowerCase();
            console.log(`Мероприятие ${participation.eventId} (${participation.eventTitle}) - статус: '${status}'`);

            return {
                id: participation.eventId,
                title: participation.eventTitle,
                location: participation.eventLocation,
                status: status, // Используем нормализованный статус
                startDate: participation.eventDate,
                endDate: participation.eventDate, // В текущем API нет endDate, используем startDate
                organizationId: participation.organizationId,
                organizationName: participation.organizationName, 
                isPast: participation.isPast,
                feedback: participation.feedback,
                description: participation.description || '',
                contactInfo: participation.contactInfo || ''
            };
        });

        // Отображаем мероприятия через функцию фильтрации
        displayMyEvents();

        // Если статус мероприятия изменился, обновляем календарь
        if (statusChanged && typeof renderCalendar === 'function') {
            console.log('Обновляем календарь из-за изменения статуса мероприятия');
            setTimeout(async () => {
                await renderCalendar();
            }, 100); // Используем setTimeout для асинхронного вызова
        }
    } catch (error) {
        console.error('Ошибка загрузки мероприятий:', error);

        // Отображаем сообщение об ошибке
        const myEventsContainer = document.getElementById('my-events-container');
        myEventsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon"><i class="fas fa-exclamation-triangle"></i></div>
                <div class="empty-state-message">Не удалось загрузить мероприятия</div>
                <div class="empty-state-description">
                    Произошла ошибка при загрузке мероприятий. Пожалуйста, попробуйте позже или обратитесь в службу поддержки.
                </div>
                <button class="btn btn-outline-primary mt-3" id="retry-load-events">
                    <i class="fas fa-sync-alt"></i> Попробовать снова
                </button>
            </div>
        `;

        // Добавляем обработчик для кнопки повторной загрузки
        document.getElementById('retry-load-events').addEventListener('click', loadMyEvents);
    }
}

/**
 * Display my events
 */
function displayMyEvents() {
    // Просто применяем фильтр "все" после загрузки данных
    // Вся логика отображения переехала в функцию filterEvents
    filterEvents('all');
}

/**
 * Загрузка названий организаций по их ID
 */
// Глобальный кэш названий организаций
const organizationNamesCache = {};

/**
 * Загрузка названий организаций по их ID
 */
async function loadOrganizationNames() {
    try {
        // Получаем все элементы с названиями организаций
        const orgNameElements = document.querySelectorAll('.org-name');
        if (orgNameElements.length === 0) {
            return; // Нет элементов для обновления
        }

        // Собираем уникальные ID организаций, которых нет в кэше
        const orgIdsToLoad = new Set();
        for (const element of orgNameElements) {
            const orgId = element.getAttribute('data-org-id');
            if (orgId && !organizationNamesCache[orgId]) {
                orgIdsToLoad.add(orgId);
            }
        }

        // Если есть организации для загрузки, делаем запросы
        const loadPromises = [];
        for (const orgId of orgIdsToLoad) {
            const promise = apiRequest(`/api/organizations/${orgId}`)
                .then(orgData => {
                    if (orgData && orgData.name) {
                        organizationNamesCache[orgId] = orgData.name;
                    } else {
                        organizationNamesCache[orgId] = 'Организация не найдена';
                    }
                })
                .catch(err => {
                    console.error(`Ошибка при загрузке организации ${orgId}:`, err);
                    organizationNamesCache[orgId] = 'Ошибка загрузки';
                });
            loadPromises.push(promise);
        }

        // Ждем загрузки всех организаций
        if (loadPromises.length > 0) {
            await Promise.all(loadPromises);
        }

        // Обновляем все элементы на странице
        for (const element of orgNameElements) {
            const orgId = element.getAttribute('data-org-id');
            if (orgId) {
                element.textContent = organizationNamesCache[orgId] || 'Организация не найдена';
            }
        }
    } catch (error) {
        console.error('Ошибка при загрузке названий организаций:', error);
    }
}

/**
 * Filter events based on status
 * @param {string} filter - Filter value ('all', 'pending', 'approved', 'rejected', 'completed')
 */
function filterEvents(filter) {
    console.log(`Применение фильтра: ${filter}`);

    // Активируем выбранную кнопку фильтра и деактивируем остальные
    document.querySelectorAll('#event-status-pills .nav-link').forEach(button => {
        const filterValue = button.getAttribute('data-filter');
        button.classList.toggle('active', filterValue === filter);
    });

    // Очищаем контейнер
    const myEventsContainer = document.getElementById('my-events-container');

    // Если нет событий, показываем сообщение
    if (!myEvents || myEvents.length === 0) {
        myEventsContainer.innerHTML = '<div class="alert alert-info">У вас пока нет мероприятий. Вы можете найти интересные мероприятия во вкладке "Поиск мероприятий".</div>';
        return;
    }

    const today = new Date();

    // Фильтруем события в JavaScript, используя оригинальные данные
    const filteredEvents = myEvents.filter(event => {
        // Определяем, подходит ли событие под текущий фильтр
        switch (filter) {
            case 'all':
                return true;

            case 'pending':
                return event.status === 'pending';

            case 'approved':
                return event.status === 'approved' && 
                       (!event.isPast && 
                        (!event.endDate || new Date(event.endDate) >= today));

            case 'rejected':
                return event.status === 'rejected';

            case 'completed':
                // Проверяем несколько условий для определения завершенного мероприятия:
                // 1. Событие помечено как прошедшее (isPast = true)
                // 2. Статус 'completed'
                // 3. Статус 'approved' и дата окончания в прошлом
                return event.status === 'completed' || 
                       event.isPast || 
                       (event.status === 'approved' && event.endDate && new Date(event.endDate) < today);

            default:
                return true;
        }
    });

    console.log(`Отфильтровано событий: ${filteredEvents.length} из ${myEvents.length}`);

    // Если отфильтрованных событий нет, показываем сообщение
    if (filteredEvents.length === 0) {
        myEventsContainer.innerHTML = '<div class="alert alert-info mt-3 no-filtered-events-message">Нет мероприятий, соответствующих выбранному фильтру.</div>';
        return;
    }

    // Заново генерируем HTML для отфильтрованных событий
    let eventsHTML = '';
    filteredEvents.forEach(event => {
        const startDateTime = new Date(event.startDate);
        const endDateTime = event.endDate ? new Date(event.endDate) : startDateTime;

        const startDate = startDateTime.toLocaleDateString();
        const startTime = startDateTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        const endDate = endDateTime.toLocaleDateString();
        const endTime = endDateTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

        let statusBadge = '';
        let eventClasses = 'event-item';

        // Определяем статус мероприятия и соответствующий бейдж
        switch (event.status) {
            case 'pending':
                statusBadge = '<span class="badge bg-warning">Ожидание</span>';
                eventClasses += ' event-pending';
                break;
            case 'approved':
                if (event.isPast || (event.endDate && new Date(event.endDate) < today)) {
                    statusBadge = '<span class="badge bg-secondary">Завершено</span>';
                    eventClasses += ' event-completed';
                } else if (event.startDate && new Date(event.startDate) <= today) {
                    statusBadge = '<span class="badge bg-primary">В процессе</span>';
                    eventClasses += ' event-approved event-active';
                } else {
                    statusBadge = '<span class="badge bg-success">Одобрено</span>';
                    eventClasses += ' event-approved event-upcoming';
                }
                break;
            case 'rejected':
                statusBadge = '<span class="badge bg-danger">Отклонено</span>';
                eventClasses += ' event-rejected';
                break;
            case 'cancelled':
                statusBadge = '<span class="badge bg-secondary">Отменено</span>';
                eventClasses += ' event-cancelled';
                break;
            case 'completed':
                statusBadge = '<span class="badge bg-info">Завершено</span>';
                eventClasses += ' event-completed';
                break;
            default:
                statusBadge = '<span class="badge bg-secondary">Не определен</span>';
        }

        eventsHTML += `
        <div class="card mb-3 ${eventClasses}">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(event.title)}</h5>
                ${statusBadge}
            </div>
            <div class="card-body">
                <div class="mb-3">
                    <span class="badge bg-info">${escapeHtml(event.category || 'Без категории')}</span>
                    <span class="badge bg-secondary"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(event.location || 'Без указания места')}</span>
                </div>
                <p>${escapeHtml(event.description || '')}</p>
                <div class="row mb-3">
                    <div class="col-md-6">
                        <p><strong>Начало:</strong> ${startDate} ${startTime}</p>
                        <p><strong>Окончание:</strong> ${endDate} ${endTime}</p>
                    </div>
                    <div class="col-md-6">
                        <p><strong>Организация:</strong> <span class="org-name" data-org-id="${event.organizationId}">${escapeHtml(event.organizationName || '')}</span></p>
                        <p><strong>Контакты:</strong> ${escapeHtml(event.contactInfo || 'Не указано')}</p>
                    </div>
                </div>
                ${event.feedback ? `
                <div class="mt-3 p-3 bg-light">
                    <h6>Отзыв организации:</h6>
                    <p>${escapeHtml(event.feedback)}</p>
                </div>
                ` : ''}
                ${event.status === 'approved' && (event.isPast || (event.endDate && new Date(event.endDate) < today)) && !event.hasReview ? `
                <div class="d-flex justify-content-end mt-3">
                    <button class="btn btn-outline-primary review-organization" data-organization-id="${event.organizationId}" data-event-id="${event.id}">
                        <i class="fas fa-star"></i> Оставить отзыв об организации
                    </button>
                </div>
                ` : ''}
            </div>
        </div>
        `;
    });

    // Обновляем содержимое контейнера
    myEventsContainer.innerHTML = eventsHTML;

    // Добавляем обработчики для кнопок отзывов
    document.querySelectorAll('.review-organization').forEach(button => {
        button.addEventListener('click', (e) => {
            const organizationId = e.target.closest('button').getAttribute('data-organization-id');
            const eventId = e.target.closest('button').getAttribute('data-event-id');
            showReviewModal(organizationId, eventId);
        });
    });
}

/**
 * Load available events from the API
 */
async function loadAvailableEvents() {
    try {
        const eventsContainer = document.getElementById('available-events-container');
        eventsContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        // Получаем доступные мероприятия из API
        // Запрашиваем только подтвержденные мероприятия, которые еще не прошли
        const today = new Date().toISOString().split('T')[0]; // Сегодняшняя дата в формате YYYY-MM-DD

        // Получаем значения фильтров из формы
        const location = document.getElementById('filter-location').value.trim();
        const organization = document.getElementById('filter-organization').value.trim();
        const startDateFilter = document.getElementById('filter-start-date').value || today;

        const params = new URLSearchParams();
        params.append('status', 'approved'); // Только одобренные мероприятия
        params.append('minDate', startDateFilter); // Используем значение из фильтра или сегодняшнюю дату

        // Добавляем дополнительные параметры фильтрации, если они указаны
        if (location) {
            // В будущем можно добавить фильтрацию по местоположению на стороне сервера
            console.log("Фильтрация по местоположению:", location);
        }

        if (organization) {
            // В будущем можно добавить фильтрацию по организации на стороне сервера
            console.log("Фильтрация по организации:", organization);
        }

        const url = `/api/volunteer/events/available?${params.toString()}`;
        console.log("Запрос доступных мероприятий:", url);
        availableEvents = await apiRequest(url);

        // Фильтруем мероприятия на стороне клиента по местоположению и организации
        if (location || organization) {
            availableEvents = availableEvents.filter(event => {
                let matchesLocation = true;
                let matchesOrganization = true;

                if (location && event.location) {
                    matchesLocation = event.location.toLowerCase().includes(location.toLowerCase());
                }

                if (organization && event.organizationName) {
                    matchesOrganization = event.organizationName.toLowerCase().includes(organization.toLowerCase());
                }

                return matchesLocation && matchesOrganization;
            });
        }

        displayAvailableEvents();
    } catch (error) {
        console.error('Ошибка загрузки доступных мероприятий:', error);
        showAlert('Не удалось загрузить доступные мероприятия: ' + error.message, 'danger');

        const eventsContainer = document.getElementById('available-events-container');
        eventsContainer.innerHTML = '<div class="alert alert-danger">Ошибка при загрузке мероприятий</div>';
    }
}

/**
 * Display available events
 */
function displayAvailableEvents() {
    const eventsContainer = document.getElementById('available-events-container');

    if (!availableEvents || availableEvents.length === 0) {
        eventsContainer.innerHTML = '<div class="alert alert-info">На данный момент нет доступных мероприятий.</div>';
        return;
    }

    let html = '';

    // Группируем мероприятия по организациям для улучшения пользовательского опыта
    const eventsByOrg = {};
    availableEvents.forEach(event => {
        if (!eventsByOrg[event.organizationId]) {
            eventsByOrg[event.organizationId] = [];
        }
        eventsByOrg[event.organizationId].push(event);
    });

    // Выводим мероприятия по организациям
    for (const [orgId, events] of Object.entries(eventsByOrg)) {
        const orgName = events[0].organizationName || `Организация #${orgId}`;

        html += `
        <div class="card mb-4">
            <div class="card-header">
                <h5 class="mb-0">${escapeHtml(orgName)}</h5>
            </div>
            <div class="card-body">
                <div class="row">
        `;

        events.forEach(event => {
            const startDateTime = new Date(event.startDate);
            const endDateTime = event.endDate ? new Date(event.endDate) : null;

            const startDate = startDateTime.toLocaleDateString();
            const startTime = startDateTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            const endDate = endDateTime ? endDateTime.toLocaleDateString() : 'Не указано';
            const endTime = endDateTime ? endDateTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '';

            html += `
            <div class="col-md-6 mb-3">
                <div class="card h-100">
                    <div class="card-body">
                        <h5 class="card-title">${escapeHtml(event.title)}</h5>
                        <p class="text-muted">
                            <i class="fas fa-map-marker-alt"></i> ${escapeHtml(event.location || 'Не указано')}
                        </p>
                        <p><strong>Начало:</strong> ${startDate} ${startTime}</p>
                        <p><strong>Окончание:</strong> ${endDate} ${endTime ? endTime : ''}</p>
                        <p>${escapeHtml(truncateText(event.description, 150))}</p>

                        <div class="mt-3">
                            <button class="btn btn-primary apply-event" data-event-id="${event.id}" data-event-title="${escapeHtml(event.title)}">
                                <i class="fas fa-hand-paper"></i> Подать заявку
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            `;
        });

        html += `
                </div>
            </div>
        </div>
        `;
    }

    eventsContainer.innerHTML = html;

    // Добавляем обработчики событий для кнопок "Подать заявку"
    document.querySelectorAll('.apply-event').forEach(button => {
        button.addEventListener('click', async function() {
            console.log('Apply event button clicked');
            const eventId = this.getAttribute('data-event-id');
            const eventTitle = this.getAttribute('data-event-title');
            
            console.log('Event data:', { eventId, eventTitle });
            
            // Вместо открытия модального окна, спрашиваем пользователя о подтверждении
            if (confirm(`Вы уверены, что хотите отправить заявку на участие в мероприятии "${eventTitle}"?`)) {
                try {
                    console.log('User confirmed application submission');
                    
                    // Прямой вызов функции отправки заявки
                    await submitEventApplication(eventId);
                    
                    // Показываем уведомление об успехе
                    showAlert('Ваша заявка на участие в мероприятии успешно отправлена', 'success');
                    
                    // Обновляем список мероприятий пользователя
                    await loadMyEvents();
                } catch (error) {
                    console.error('Ошибка при отправке заявки:', error);
                    showAlert('Не удалось отправить заявку: ' + error.message, 'danger');
                }
            } else {
                console.log('User cancelled application submission');
            }
        });
    });
}

/**
 * Отправляет заявку на мероприятие напрямую, без использования модального окна
 * @param {number|string} eventId - ID мероприятия
 * @param {string} message - Сообщение (необязательно)
 * @returns {Promise} - Промис, который разрешается при успешной отправке заявки
 */
async function submitEventApplication(eventId, message = '') {
    console.log('Submitting direct event application for event ID:', eventId);
    
    // Проверяем, что ID мероприятия валидный
    if (!eventId) {
        throw new Error('ID мероприятия не указан');
    }
    
    // Создаем тело запроса
    const requestBody = {
        eventId: parseInt(eventId),
        message: message || ''
    };
    
    console.log('Event application request body:', requestBody);
    
    // Получаем JWT токен из localStorage
    const authToken = localStorage.getItem('authToken');
    if (!authToken) {
        throw new Error('Не авторизован! Пожалуйста, войдите в систему');
    }
    
    try {
        // Отправляем запрос напрямую через fetch
        const response = await fetch('/api/volunteer/event-participants', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(requestBody)
        });
        
        console.log('Response status:', response.status);
        
        if (!response.ok) {
            // Пытаемся получить текст ошибки из ответа
            const errorText = await response.text();
            throw new Error(`Ошибка сервера: ${response.status} ${errorText}`);
        }
        
        // Получаем данные из ответа
        const responseData = await response.json();
        console.log('Event application response:', responseData);
        
        return responseData;
    } catch (error) {
        console.error('Error submitting event application:', error);
        throw error;
    }
}

/**
 * Load event notifications from the API
 */
async function loadEventNotifications() {
    try {
        // apiRequest уже возвращает данные, а не response
        eventNotifications = await apiRequest('/api/volunteer/notifications');

        // Если есть непрочитанные уведомления, показываем их
        const unreadNotifications = eventNotifications.filter(n => !n.read);
        if (unreadNotifications.length > 0) {
            unreadNotifications.forEach(notification => {
                showAlert(notification.message, 'info', 8000);
                // Отмечаем уведомление как прочитанное
                markNotificationAsRead(notification.id);
            });
        }
    } catch (error) {
        console.error('Ошибка загрузки уведомлений:', error);
    }
}

/**
 * Mark notification as read
 * @param {number} notificationId - Notification ID
 */
async function markNotificationAsRead(notificationId) {
    try {
        await apiRequest(`/api/volunteer/notifications/${notificationId}/read`, {
            method: 'PUT'
        });
    } catch (error) {
        console.error('Ошибка при отметке уведомления как прочитанного:', error);
    }
}

/**
 * Show review modal for organization
 * @param {number} organizationId - Organization ID
 * @param {number} eventId - Event ID
 */
function showReviewModal(organizationId, eventId) {
    // Здесь мы создаем модальное окно для отзыва динамически
    // Если оно уже существует, удаляем его
    let reviewModal = document.getElementById('review-modal');
    if (reviewModal) {
        reviewModal.remove();
    }

    // Создаем новое модальное окно
    const modalHtml = `
    <div class="modal fade" id="review-modal" tabindex="-1" aria-labelledby="reviewModalLabel" aria-hidden="true">
        <div class="modal-dialog">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="reviewModalLabel">Оставить отзыв об организации</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <form id="review-form">
                        <input type="hidden" id="review-organization-id" value="${organizationId}">
                        <input type="hidden" id="review-event-id" value="${eventId}">
                        <div class="mb-3">
                            <label for="review-rating" class="form-label">Оценка</label>
                            <div class="rating-container d-flex">
                                <div class="star-rating">
                                    <input type="radio" id="star5" name="rating" value="5" /><label for="star5"></label>
                                    <input type="radio" id="star4" name="rating" value="4" /><label for="star4"></label>
                                    <input type="radio" id="star3" name="rating" value="3" checked /><label for="star3"></label>
                                    <input type="radio" id="star2" name="rating" value="2" /><label for="star2"></label>
                                    <input type="radio" id="star1" name="rating" value="1" /><label for="star1"></label>
                                </div>
                            </div>
                        </div>
                        <div class="mb-3">
                            <label for="review-comment" class="form-label">Комментарий</label>
                            <textarea class="form-control" id="review-comment" rows="4" placeholder="Расскажите о своем опыте работы с этой организацией"></textarea>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Отмена</button>
                    <button type="button" class="btn btn-primary" id="submit-review">Отправить отзыв</button>
                </div>
            </div>
        </div>
    </div>
    `;

    // Добавляем модальное окно на страницу
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Находим модальное окно и показываем его
    reviewModal = document.getElementById('review-modal');
    const modal = new bootstrap.Modal(reviewModal);
    modal.show();

    // Добавляем обработчик кнопки отправки отзыва
    document.getElementById('submit-review').addEventListener('click', async () => {
        const orgId = document.getElementById('review-organization-id').value;
        const eventId = document.getElementById('review-event-id').value;
        const rating = document.querySelector('input[name="rating"]:checked').value;
        const comment = document.getElementById('review-comment').value.trim();

        try {
            await submitOrganizationReview(orgId, eventId, rating, comment);
            modal.hide();
            showAlert('Отзыв успешно отправлен!', 'success');
            loadMyEvents(); // Перезагружаем мероприятия, чтобы обновить статус отзыва
        } catch (error) {
            showAlert('Не удалось отправить отзыв: ' + error.message, 'danger');
        }
    });
}

/**
 * Submit a review for an organization
 * @param {number} organizationId - Organization ID
 * @param {number} eventId - Event ID
 * @param {number} rating - Rating (1-5)
 * @param {string} comment - Review comment
 */
async function submitOrganizationReview(organizationId, eventId, rating, comment) {
    try {
        // apiRequest уже возвращает данные, а не response
        return await apiRequest(`/api/volunteer/organizations/${organizationId}/reviews`, {
            method: 'POST',
            body: JSON.stringify({
                rating: parseInt(rating),
                comment,
                eventId: parseInt(eventId)
            })
        });
    } catch (error) {
        console.error('Ошибка отправки отзыва:', error);
        throw error;
    }
}

/**
 * Initialize calendar view
 */
async function renderCalendar() {
    console.log('Рендеринг календаря - запрошено через renderCalendar()');

    // Инициализируем массив событий календаря
    window.calendarEvents = [];
    calendarEvents = [];

    // Сначала загружаем одобренные мероприятия
    await loadApprovedEventsForCalendar();

    // Проверяем, есть ли события после загрузки
    console.log('После loadApprovedEventsForCalendar, количество событий:', window.calendarEvents.length);

    // Если нет событий, пробуем загрузить из API
    if (!window.calendarEvents || window.calendarEvents.length === 0) {
        // Загружаем события из API
        await loadCalendarEvents();
        console.log('После loadCalendarEvents, количество событий:', window.calendarEvents.length);
    }
}

/**
 * Загрузка одобренных мероприятий прямо в календарь
 */
async function loadApprovedEventsForCalendar() {
    try {
        console.log('Загрузка одобренных мероприятий напрямую для календаря...');
        
        // ВАЖНО: Получаем реальные мероприятия из API
        const apiResponse = await apiRequest('/api/volunteer/participations');
        console.log('Получено от API participations:', apiResponse ? apiResponse.length : 0, 'мероприятий');
        
        // Проверяем, что мы получили массив
        if (Array.isArray(apiResponse) && apiResponse.length > 0) {
            console.log('НАЙДЕНЫ МЕРОПРИЯТИЯ В PARTICIPATIONS!');
            
            // Преобразуем мероприятия в формат для календаря
            const formattedEvents = apiResponse.map(event => {
                console.log('Обрабатываем событие:', JSON.stringify(event));
                
                // Явная установка статуса - критически важно для отображения
                // По умолчанию устанавливаем "approved" если не указано
                const eventStatus = (event.status && typeof event.status === 'string') 
                    ? event.status.trim().toLowerCase() 
                    : 'approved';
                
                const eventDate = new Date(event.startDate || event.eventDate || event.date || new Date());
                console.log('Дата события:', eventDate);
                
                return {
                    id: event.id || event.eventId,
                    title: event.title || event.eventTitle,
                    date: eventDate,
                    status: eventStatus, // Используем обработанный статус
                    location: event.location || event.eventLocation || 'Не указано',
                    organization: event.organizationName || 'Организация'
                };
            });
            
            console.log('Созданы события для календаря:', JSON.stringify(formattedEvents));
            
            // Сохраняем события для календаря
            window.calendarEvents = formattedEvents;
            calendarEvents = formattedEvents;
            
            console.log('Сохранено событий для календаря:', formattedEvents.length);
            return;
        }
        
        // Если API не вернул мероприятия, продолжаем как обычно
        console.log('API не вернул мероприятия, используем дефолтную логику');
        
        // Инициализируем массив событий календаря если нужно
        if (!window.calendarEvents) {
            window.calendarEvents = [];
        }
        
        // Получаем данные из myEvents если они там есть
        if (window.myEvents && window.myEvents.length > 0) {
            console.log('Используем данные из myEvents:', window.myEvents.length, 'событий');
            const formattedEvents = window.myEvents.map(event => {
                return {
                    id: event.id || event.eventId,
                    title: event.title || event.eventTitle, 
                    date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                    status: event.status || 'approved',
                    location: event.location || event.eventLocation || 'Не указано',
                    organization: event.organizationName || 'Организация'
                };
            });
            
            window.calendarEvents = formattedEvents;
            calendarEvents = formattedEvents;
            return;
        }
        
        // Аварийный механизм для пустого календаря
        console.warn('ВНИМАНИЕ: Не удалось загрузить мероприятия из API или myEvents!');
        console.log('Календарь останется пустым до загрузки данных из API');
        
        // Мы больше не добавляем тестовые мероприятия
        // Оставляем массив событий пустым 
        window.calendarEvents = [];
        if (typeof calendarEvents !== 'undefined') {
            calendarEvents = [];
        }

        // Загружаем события из API (дополнительно к тестовым)
        const response = await apiRequest('/api/volunteer/participations');
        console.log('Загружено мероприятий из API:', response.length);

        // Показываем все статусы для отладки
        console.log('Все статусы мероприятий из API:', response.map(e => e.status));

        // Пробуем добавить все мероприятия, независимо от статуса (для отладки)
        if (response.length > 0) {
            console.log('Добавляем все мероприятия в календарь для отладки');
            response.forEach(event => {
                window.calendarEvents.push({
                    id: event.eventId,
                    title: event.eventTitle || 'Мероприятие без названия',
                    description: event.description || '',
                    location: event.eventLocation || '',
                    startDate: new Date(event.eventDate),
                    endDate: event.eventDate ? new Date(event.eventDate) : new Date(event.startDate),
                    status: event.status || 'pending',
                    organizationId: event.organizationId,
                    organizationName: event.organizationName || ''
                });
            });
        }

        // Фильтруем и добавляем одобренные мероприятия отдельно
        const approvedEvents = response.filter(event => 
            String(event.status).trim().toLowerCase() === 'approved');
        console.log('Найдено одобренных мероприятий для календаря:', approvedEvents.length);

        if (approvedEvents.length > 0) {
            console.log('Добавляем одобренные мероприятия в календарь');
            approvedEvents.forEach(event => {
                const existingEvent = window.calendarEvents.find(e => e.id === event.eventId);
                if (!existingEvent) {
                    window.calendarEvents.push({
                        id: event.eventId,
                        title: event.eventTitle || 'Мероприятие без названия',
                        description: event.description || '',
                        location: event.eventLocation || '',
                        startDate: new Date(event.eventDate),
                        endDate: event.eventDate ? new Date(event.eventDate) : new Date(event.startDate),
                        status: 'approved',
                        organizationId: event.organizationId,
                        organizationName: event.organizationName || ''
                    });
                }
            });
        }

        // В качестве запасного варианта, загрузим события напрямую из доступных мероприятий
        const availableEventsResponse = await apiRequest('/api/volunteer/events/available?status=approved&minDate=' + getTodayFormatted());
        console.log('Загружено доступных мероприятий:', availableEventsResponse.length);

        availableEventsResponse.forEach(event => {
            // Проверяем, нет ли уже такого события в массиве
            const existingIndex = window.calendarEvents.findIndex(e => e.id === event.id);
            if (existingIndex >= 0) {
                window.calendarEvents.splice(existingIndex, 1); // Удаляем существующее событие
            }

            // Добавляем событие
            window.calendarEvents.push({
                id: event.id,
                title: event.title || 'Мероприятие без названия',
                description: event.description || '',
                location: event.location || '',
                startDate: new Date(event.startDate),
                endDate: new Date(event.endDate || event.startDate),
                status: 'approved',
                organizationId: event.organizationId,
                organizationName: event.organizationName || ''
            });
        });

        console.log('Всего событий в календаре после загрузки:', window.calendarEvents.length);
    } catch (error) {
        console.error('Ошибка при загрузке одобренных мероприятий для календаря:', error);
    }
}

/**
 * Load calendar events from the API
 */
async function loadCalendarEvents() {
    try {
        const calendarContainer = document.getElementById('calendar-container');
        if (!calendarContainer) {
            console.error('Calendar container not found');
            return;
        }

        // Создаем структуру календаря
        calendarContainer.innerHTML = `
            <div class="calendar-header-container mb-4">
                <h3 class="calendar-title" id="calendar-header">Май 2025</h3>
                <div class="calendar-nav">
                    <button class="calendar-nav-button" id="prev-month">
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    <button class="calendar-nav-button" id="next-month">
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
            </div>

            <div class="calendar-view-buttons mb-3">
                <button class="btn btn-primary" id="view-month">Месяц</button>
                <button class="btn btn-outline-primary" id="view-week">Неделя</button>
            </div>

            <div class="calendar-main-container">
                <div class="text-center py-5">
                    <div class="spinner-border text-primary" role="status"></div>
                    <p class="mt-2">Загрузка календаря...</p>
                </div>
            </div>
        `;

        // Добавляем обработчики для кнопок навигации
        document.getElementById('prev-month').addEventListener('click', navigateCalendarPrev);
        document.getElementById('next-month').addEventListener('click', navigateCalendarNext);
        document.getElementById('view-month').addEventListener('click', () => showCalendarView('month'));
        document.getElementById('view-week').addEventListener('click', () => showCalendarView('week'));

        // Инициализируем глобальное состояние календаря
        window.calendarState = {
            view: 'month',
            currentDate: new Date(),
            selectedDate: null
        };

        // Загружаем реальные мероприятия из API
        try {
            console.log('Загрузка реальных мероприятий для календаря из participations...');
            const participations = await apiRequest('/api/volunteer/participations');
            
            if (Array.isArray(participations) && participations.length > 0) {
                console.log('Получены participations:', participations.length);
                
                // Преобразуем в формат для календаря
                const formattedEvents = participations.map(event => {
                    return {
                        id: event.id || event.eventId,
                        title: event.title || event.eventTitle,
                        description: event.description || '',
                        location: event.location || 'Не указано',
                        date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                        startDate: new Date(event.startDate || event.eventDate || event.date || new Date()),
                        endDate: new Date(event.endDate || event.startDate || event.eventDate || event.date || new Date()),
                        status: event.status || 'approved',
                        organizationId: event.organizationId,
                        organizationName: event.organizationName || 'Организация'
                    };
                });
                
                console.log('Преобразовано реальных событий:', formattedEvents.length);
                
                // Сохраняем реальные события в календарь
                window.calendarEvents = formattedEvents;
                calendarEvents = formattedEvents;
                
                // Если нашли реальные события, не добавляем тестовые
                console.log('Найдены реальные события, пропускаем добавление тестовых');
                return;
            } else {
                console.log('Не найдены события в participations, пробуем другие источники...');
            }
        } catch (e) {
            console.error('Ошибка при загрузке participations:', e);
        }
        
        // Пробуем загрузить из API events/available в качестве резервного источника
        try {
            console.log('Загрузка мероприятий из events/available...');
            const availableEvents = await apiRequest('/api/volunteer/events/available?status=approved');
            
            if (Array.isArray(availableEvents) && availableEvents.length > 0) {
                console.log('Получены available events:', availableEvents.length);
                
                // Преобразуем в формат для календаря
                const formattedEvents = availableEvents.map(event => {
                    return {
                        id: event.id,
                        title: event.title,
                        description: event.description || '',
                        location: event.location || 'Не указано',
                        date: new Date(event.startDate),
                        startDate: new Date(event.startDate),
                        endDate: new Date(event.endDate || event.startDate),
                        status: 'approved',
                        organizationId: event.organizationId,
                        organizationName: event.organizationName || 'Организация'
                    };
                });
                
                console.log('Преобразовано available events:', formattedEvents.length);
                
                // Сохраняем реальные события в календарь
                window.calendarEvents = formattedEvents;
                calendarEvents = formattedEvents;
                
                console.log('Найдены события в available events, пропускаем добавление тестовых');
                return;
            } else {
                console.log('Не найдены события в available events');
            }
        } catch (e) {
            console.error('Ошибка при загрузке available events:', e);
        }
        
        // Инициализируем пустой массив событий календаря
        window.calendarEvents = [];
        if (typeof calendarEvents === 'undefined') {
            calendarEvents = [];
        }
        console.log('Инициализирован чистый массив календарных событий');
        
        // Проверяем наличие реальных событий в myEvents
        if (window.myEvents && window.myEvents.length > 0) {
            console.log('Проверяем наличие реальных событий в myEvents...');
            console.log('Статусы мероприятий в myEvents:', window.myEvents.map(e => e.status));
            
            const approvedEvents = window.myEvents.filter(event => 
                String(event.status).trim().toLowerCase() === 'approved');
            console.log('Найдено мероприятий с статусом approved:', approvedEvents.length);
            
            if (approvedEvents.length > 0) {
                // Преобразуем одобренные события в формат календаря
                const formattedEvents = approvedEvents.map(event => {
                    return {
                        id: event.id || event.eventId,
                        title: event.title || event.eventTitle,
                        description: event.description || '',
                        location: event.location || 'Не указано',
                        date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                        startDate: new Date(event.startDate || event.eventDate || event.date || new Date()),
                        endDate: new Date(event.endDate || event.startDate || event.eventDate || event.date || new Date()),
                        status: 'approved',
                        organizationId: event.organizationId,
                        organizationName: event.organizationName || 'Организация'
                    };
                });
                
                console.log('Преобразовано реальных событий из myEvents:', formattedEvents.length);
                
                // Устанавливаем только реальные события в календарь
                window.calendarEvents = formattedEvents;
                calendarEvents = formattedEvents;
                
                console.log('Сохранены реальные события из myEvents в календарь');
            }
        }
                }
            }

            if (window.calendarEvents.length === 0) {
                console.log('No calendar events found');
            }
        } catch (apiError) {
            console.warn('Error fetching calendar events, continuing with empty calendar:', apiError);
        }

        // Окончательная проверка на тестовые события перед отображением
        if (window.calendarEvents && window.calendarEvents.length > 0) {
            // Проверяем и удаляем любые события, содержащие test в ID
            const testEvents = window.calendarEvents.filter(e => 
                e.id && (String(e.id).includes('test') || String(e.id).startsWith('test-')));
            
            if (testEvents.length > 0) {
                console.warn('ВНИМАНИЕ: Обнаружены тестовые события перед отображением календаря:', testEvents.length);
                window.calendarEvents = window.calendarEvents.filter(e => 
                    !e.id || !(String(e.id).includes('test') || String(e.id).startsWith('test-')));
                
                if (typeof calendarEvents !== 'undefined') {
                    calendarEvents = calendarEvents.filter(e => 
                        !e.id || !(String(e.id).includes('test') || String(e.id).startsWith('test-')));
                }
                console.log('Тестовые события удалены. Осталось событий:', window.calendarEvents.length);
            }
        }
        
        // Отображаем календарь только с реальными событиями
        console.log('Перед отображением календаря:', window.calendarEvents);
        console.log('События с статусом approved:', window.calendarEvents.filter(event => 
            String(event.status).trim().toLowerCase() === 'approved'));
        displayCalendar('month');

    } catch (error) {
        console.error('Fatal error in calendar initialization:', error);
        const calendarContainer = document.getElementById('calendar-container');
        if (calendarContainer) {
            calendarContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon"><i class="fas fa-exclamation-triangle"></i></div>
                    <div class="empty-state-message">Не удалось загрузить календарь</div>
                    <div class="empty-state-description">
                        Произошла ошибка при инициализации календаря. Пожалуйста, попробуйте позже или обратитесь в службу поддержки.
                    </div>
                    <button class="btn btn-outline-primary mt-3" id="retry-calendar">
                        <i class="fas fa-sync-alt"></i> Попробовать снова
                    </button>
                </div>
            `;

            // Добавляем обработчик для кнопки повторной загрузки
            document.getElementById('retry-calendar').addEventListener('click', renderCalendar);
        }
    }
}

/**
 * Global calendar state
 */
window.calendarState = {
    view: 'month',
    currentDate: new Date(),
    selectedDate: null
};

/**
 * Global calendar events array
 */
window.calendarEvents = [];

/**
 * Show calendar view (month or week)
 * @param {string} view - View type ('month' or 'week')
 */
function showCalendarView(view) {
    window.calendarState.view = view;
    displayCalendar(view);

    // Подсвечиваем активную кнопку
    document.getElementById('view-month').classList.toggle('btn-primary', view === 'month');
    document.getElementById('view-month').classList.toggle('btn-outline-primary', view !== 'month');
    document.getElementById('view-week').classList.toggle('btn-primary', view === 'week');
    document.getElementById('view-week').classList.toggle('btn-outline-primary', view !== 'week');

    // Принудительно подсвечиваем ячейки календаря после изменения вида
    setTimeout(() => {
        console.log('Принудительно вызываем подсветку ячеек после смены вида на', view);
        highlightApprovedEventCells();
    }, 300);
}

/**
 * Display calendar based on view type
 * @param {string} view - View type ('month' or 'week')
 */
function displayCalendar(view) {
    // ДОБАВЛЕНИЕ ПРИНУДИТЕЛЬНОЙ СИНХРОНИЗАЦИИ ПЕРЕД ОТОБРАЖЕНИЕМ
    console.log('======= ПРИНУДИТЕЛЬНАЯ СИНХРОНИЗАЦИЯ ПЕРЕД ОТОБРАЖЕНИЕМ =======');
    
    // Если у нас есть события в массиве myEvents, используем их
    if (myEvents && myEvents.length > 0) {
        const formattedEvents = myEvents.map(event => {
            return {
                id: event.id || event.eventId,
                title: event.title || event.eventTitle,
                date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                status: event.status,
                location: event.location || event.eventLocation,
                organization: event.organizationName
            };
        });
        
        console.log('Преобразовано событий из myEvents:', formattedEvents.length);
        console.log('Примеры событий:', formattedEvents.slice(0, 2));
        
        // Обновляем все версии массивов событий
        calendarEvents = formattedEvents;
        window.calendarEvents = formattedEvents;
    } else {
        console.warn('Массив myEvents пуст, проверяем данные в participations...');
        
        // Попробуем получить события напрямую из API
        loadMyEvents(true); // true = принудительная загрузка
        
        // Небольшая задержка для загрузки
        setTimeout(() => {
            highlightApprovedEventCells();
        }, 1000);
    }
    
    console.log('Обновленный массив событий calendarEvents:', calendarEvents.length);
    console.log('Обновленный массив событий window.calendarEvents:', window.calendarEvents.length);
    
    // Отображаем календарь в выбранном виде
    if (view === 'month') {
        displayMonthCalendar();
    } else {
        displayWeekCalendar();
    }
}

/**
 * Функция для подсветки ячеек календаря с одобренными событиями
 */
// ЗАГЛУШКА для функции addTestEvents
// Эта функция перехватывает все вызовы функции addTestEvents() и не делает ничего
function addTestEvents() {
    console.log('Попытка добавить тестовые события перехвачена');
    // Ничего не делаем - не добавляем тестовые события
    return;
}

function highlightApprovedEventCells() {
    // Отладка глобального массива событий
    console.log('======= ОТЛАДКА СОБЫТИЙ КАЛЕНДАРЯ =======');
    
    // Очищаем все тестовые события
    if (window.calendarEvents && window.calendarEvents.length > 0) {
        const hasTestEvents = window.calendarEvents.some(e => e.id && String(e.id).includes('test'));
        
        if (hasTestEvents) {
            console.log('Обнаружены тестовые события, удаляем их...');
            window.calendarEvents = window.calendarEvents.filter(e => !e.id || !String(e.id).includes('test'));
            if (typeof calendarEvents !== 'undefined') {
                calendarEvents = calendarEvents.filter(e => !e.id || !String(e.id).includes('test'));
            }
        }
    }
    
    // Только добавляем события из myEvents, но не перезаписываем полностью
    if (window.myEvents && window.myEvents.length > 0) {
        console.log('Добавляем события из myEvents в существующие calendarEvents');
        
        try {
            // Убедимся, что массивы инициализированы
            if (!window.calendarEvents) window.calendarEvents = [];
            if (typeof calendarEvents === 'undefined') calendarEvents = [];
            
            // Форматируем события из myEvents
            const myApprovedEvents = window.myEvents
                .filter(event => String(event.status).trim().toLowerCase() === 'approved')
                .map(event => {
                    return {
                        id: event.id || event.eventId,
                        title: event.title || event.eventTitle,
                        description: event.description || '',
                        startDate: new Date(event.startDate || event.eventDate || event.date || new Date()),
                        endDate: new Date(event.endDate || event.startDate || event.eventDate || event.date || new Date()),
                        date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                        status: 'approved',
                        location: event.location || event.eventLocation || 'Не указано',
                        organizationId: event.organizationId,
                        organizationName: event.organizationName || 'Организация'
                    };
                });
                
            if (myApprovedEvents.length > 0) {
                console.log('Найдено одобренных событий в myEvents:', myApprovedEvents.length);
                
                // Добавляем одобренные события из myEvents, избегая дубликатов
                myApprovedEvents.forEach(newEvent => {
                    // Проверяем, нет ли уже такого события в календаре
                    const eventExists = window.calendarEvents.some(e => e.id && newEvent.id && e.id.toString() === newEvent.id.toString());
                    
                    if (!eventExists) {
                        window.calendarEvents.push(newEvent);
                        calendarEvents.push(newEvent);
                    }
                });
                
                console.log('Успешно объединены события из myEvents в calendarEvents');
            }
        } catch (e) {
            console.error('Ошибка при добавлении событий из myEvents:', e);
        }
    }
    
    console.log('Всего событий в календаре:', window.calendarEvents ? window.calendarEvents.length : 0);
    
    // Если myEvents доступен, выводим его для отладки
    if (window.myEvents) {
        console.log('window.myEvents содержит', window.myEvents.length, 'событий');
        if (window.myEvents.length > 0) {
            console.log('Пример первого события myEvents:', JSON.stringify(window.myEvents[0]));
        }
    }

    // Проверяем массив событий
    if (!window.calendarEvents || window.calendarEvents.length === 0) {
        console.warn('Нет событий для отображения в календаре!');
        return;
    }
    
    console.log('События готовы для отображения в календаре:', window.calendarEvents.length);

    // Проверяем наличие одобренных событий
    const approvedEvents = (window.calendarEvents || []).filter(event => {
        // Очень тщательная проверка, чтобы избежать ошибок
        if (!event) return false;
        if (!event.status) return false;
        
        const normalizedStatus = String(event.status).trim().toLowerCase();
        const isApproved = normalizedStatus === 'approved';
        
        console.log(`Событие ${event.title} (ID: ${event.id}) имеет статус "${normalizedStatus}" - ${isApproved ? 'APPROVED' : 'НЕ APPROVED'}`);
        
        return isApproved;
    });

    console.log('Найдено одобренных событий:', approvedEvents.length);
    if (approvedEvents.length > 0) {
        console.log('Примеры одобренных событий:');
        approvedEvents.slice(0, 3).forEach(event => {
            console.log(`- "${event.title}" (ID: ${event.id}), start: ${new Date(event.startDate).toLocaleDateString()}, end: ${new Date(event.endDate).toLocaleDateString()}, status: ${event.status}`);
        });
    }

    // Ждем, пока отрисуются ячейки календаря
    setTimeout(() => {
        const calendarDays = document.querySelectorAll('.calendar-day');
        console.log('Найдено ячеек календаря для подсветки:', calendarDays.length);

        if (calendarDays.length === 0) {
            console.warn('Не найдены ячейки календаря для подсветки!');
            return;
        }

        let highlightedCount = 0;

        calendarDays.forEach(dayCell => {
            // Пропускаем пустые ячейки без предупреждений и логирования
            if (!dayCell || dayCell.classList.contains('empty')) {
                return;
            }
            
            const dateStr = dayCell.getAttribute('data-date');
            if (!dateStr) {
                // Полностью убираем логирование для пустых ячеек
                return;
            }

            const cellDate = new Date(dateStr);
            cellDate.setHours(0, 0, 0, 0);

            // Ищем одобренные события для этой даты
            const cellEvents = approvedEvents.filter(event => {
                try {
                    // Получаем дату события - используем поле date, которое мы установили в формате ранее
                    if (!event.date) {
                        console.warn('У события нет даты:', event);
                        return false;
                    }
                    
                    // Нормализуем дату события
                    const eventDate = event.date instanceof Date ? event.date : new Date(event.date);
                    if (isNaN(eventDate.getTime())) {
                        console.warn('Недействительная дата у события:', event);
                        return false;
                    }
                    
                    // Обнуляем время для корректного сравнения
                    const eventDay = new Date(eventDate);
                    eventDay.setHours(0, 0, 0, 0);
                    
                    // Сравниваем даты по году, месяцу и дню
                    const isSameDay = 
                        eventDay.getFullYear() === cellDate.getFullYear() &&
                        eventDay.getMonth() === cellDate.getMonth() &&
                        eventDay.getDate() === cellDate.getDate();
                    
                    if (isSameDay) {
                        console.log(`НАЙДЕНО СООТВЕТСТВИЕ! Событие "${event.title}" для даты ${cellDate.toLocaleDateString()}`);
                    }
                    
                    return isSameDay;
                } catch (e) {
                    console.error('Ошибка при сравнении даты события:', e);
                    return false;
                }
            });

            // Если нашли события, подсвечиваем ячейку
            if (cellEvents.length > 0) {
                dayCell.classList.add('has-approved-events');
                console.log(`Подсвечена ячейка для даты ${cellDate.toLocaleDateString()} с ${cellEvents.length} событиями`);
                highlightedCount++;

                // Дополнительно показываем названия событий для этой даты
                if (highlightedCount <= 3) { // не показываем слишком много в логах
                    console.log(`События для даты ${cellDate.toLocaleDateString()}:`, 
                        cellEvents.map(e => e.title).join(', '));
                }
            }
        });

        console.log(`Итого подсвечено ${highlightedCount} ячеек календаря с одобренными событиями`);
    }, 300); // увеличиваем задержку для надежности
}

/**
 * Display month calendar
 */
function displayMonthCalendar() {
    // ПРИНУДИТЕЛЬНАЯ синхронизация массива событий
    if (window.myEvents && window.myEvents.length > 0) {
        console.log('Принудительная синхронизация перед отображением месяца. myEvents содержит', window.myEvents.length, 'событий');
        
        try {
            // Создаем события для календаря из myEvents
            let events = window.myEvents.map(event => {
                return {
                    id: event.id || event.eventId,
                    title: event.title || event.eventTitle,
                    date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                    status: event.status,
                    location: event.location || event.eventLocation,
                    organization: event.organizationName
                };
            });
            
            // Обновляем глобальные и локальные переменные
            window.calendarEvents = events;
            calendarEvents = events;
            
            console.log('Создан массив событий для календаря:', events);
            console.log('Примеры событий:', JSON.stringify(events.slice(0, 2)));
        } catch (e) {
            console.error('Ошибка при создании массива событий:', e);
        }
    } else {
        console.warn('window.myEvents пуст, пробуем принудительно загрузить');
        loadMyEvents(true);
        
        // Если все еще нет событий, создаем пустой массив для предотвращения ошибок
        if (!window.calendarEvents) {
            window.calendarEvents = [];
        }
    }
    
    console.log('Отображение месячного календаря с', window.calendarEvents?.length || 0, 'событиями');
    
    // Фильтруем события со статусом "approved"
    const approvedEvents = (window.calendarEvents || []).filter(event => 
        event && event.status && String(event.status).trim().toLowerCase() === 'approved');
            
    console.log('События со статусом approved:', approvedEvents.length);
    if (approvedEvents.length > 0) {
        console.log('Примеры одобренных событий:', JSON.stringify(approvedEvents.slice(0, 2)));
    }

    if (approvedEvents.length > 0) {
        console.log('Примеры одобренных событий:');
        approvedEvents.slice(0, 3).forEach(event => {
            console.log(`  - ${event.title} (ID: ${event.id}), дата: ${new Date(event.startDate).toLocaleDateString()}`);
        });
    }
    // Находим контейнер для календаря
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) {
        console.error('Calendar container not found');
        return;
    }

    // Находим или создаем контейнер для основной части календаря
    let calendarMainContainer = calendarContainer.querySelector('.calendar-main-container');
    if (!calendarMainContainer) {
        console.log('Creating calendar main container');
        calendarMainContainer = document.createElement('div');
        calendarMainContainer.className = 'calendar-main-container';
        calendarContainer.appendChild(calendarMainContainer);
    }

    const currentDate = window.calendarState.currentDate;
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // Обновляем заголовок календаря
    const monthNames = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    document.getElementById('calendar-header').textContent = `${monthNames[month]} ${year}`;

    // Получаем первый день месяца
    const firstDay = new Date(year, month, 1);
    // Получаем последний день месяца
    const lastDay = new Date(year, month + 1, 0);

    // Определяем день недели первого дня (0 - воскресенье, 1 - понедельник, ...)
    let firstDayOfWeek = firstDay.getDay();
    // Преобразуем так, чтобы понедельник был первым днем недели (0), а воскресенье - последним (6)
    firstDayOfWeek = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

    // Создаем HTML для календаря
    let html = `
    <div class="month-calendar">
        <div class="calendar-weekdays">
            <div>Пн</div>
            <div>Вт</div>
            <div>Ср</div>
            <div>Чт</div>
            <div>Пт</div>
            <div>Сб</div>
            <div>Вс</div>
        </div>
        <div class="calendar-days">
    `;

    // Добавляем пустые ячейки до первого дня месяца
    for (let i = 0; i < firstDayOfWeek; i++) {
        html += '<div class="calendar-day empty"></div>';
    }

    // Добавляем дни месяца
    for (let day = 1; day <= lastDay.getDate(); day++) {
        const date = new Date(year, month, day);
        const dayEvents = window.calendarEvents.filter(event => {
            // Проверяем, что event.startDate и event.endDate не undefined
            if (!event.startDate || !event.endDate) return false;

            const eventStart = new Date(event.startDate);
            const eventEnd = new Date(event.endDate);

            // Сравниваем только даты без времени
            const dayDate = new Date(date);
            dayDate.setHours(0, 0, 0, 0);

            const eventStartDay = new Date(eventStart);
            eventStartDay.setHours(0, 0, 0, 0);

            const eventEndDay = new Date(eventEnd);
            eventEndDay.setHours(0, 0, 0, 0);

            return dayDate >= eventStartDay && dayDate <= eventEndDay;
        });

        const isToday = date.toDateString() === new Date().toDateString();
        const isSelected = window.calendarState.selectedDate && date.toDateString() === window.calendarState.selectedDate.toDateString();

        // Проверяем, есть ли одобренные мероприятия в этот день
        const hasApprovedEvents = dayEvents.some(event => 
            String(event.status).trim().toLowerCase() === 'approved');

        // Добавим логирование для отладки
        if (hasApprovedEvents) {
            console.log(`День ${day} имеет одобренные мероприятия:`, dayEvents.filter(event => 
                String(event.status).trim().toLowerCase() === 'approved'));
        }

        html += `
        <div class="calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${hasApprovedEvents ? 'has-approved-events' : ''}" data-date="${date.toISOString()}">
            <div class="day-header">${day}</div>
            <div class="day-events">
        `;

        // Выводим не более 3 событий для этого дня
        const maxEventsToShow = 3;
        const visibleEvents = dayEvents.slice(0, maxEventsToShow);
        const hiddenEvents = dayEvents.length > maxEventsToShow ? dayEvents.length - maxEventsToShow : 0;

        visibleEvents.forEach(event => {
            html += `
            <div class="calendar-event ${event.status || 'pending'}" data-event-id="${event.id}" title="${escapeHtml(event.title)}">
                ${truncateText(escapeHtml(event.title), 20)}
            </div>
            `;
        });

        if (hiddenEvents > 0) {
            html += `<div class="more-events">+ еще ${hiddenEvents}</div>`;
        }

        html += `
            </div>
        </div>
        `;
    }

    html += `
        </div>
    </div>
    `;

    // Обновляем только основную часть календаря
    calendarMainContainer.innerHTML = html;

    // Добавляем обработчики для дней календаря
    document.querySelectorAll('.calendar-day').forEach(day => {
        // Пропускаем пустые ячейки
        if (day.classList.contains('empty')) {
            return;
        }
        
        day.addEventListener('click', (e) => {
            const dateStr = e.currentTarget.getAttribute('data-date');
            if (dateStr) {
                selectCalendarDate(new Date(dateStr));
            }
        });
    });

    // Добавляем обработчики для событий календаря
    document.querySelectorAll('.calendar-event').forEach(eventEl => {
        eventEl.addEventListener('click', (e) => {
            e.stopPropagation(); // Предотвращаем всплытие события до дня календаря
            const eventId = e.currentTarget.getAttribute('data-event-id');
            showEventDetails(eventId);
        });
    });

    // Явно вызываем функцию подсветки ячеек с одобренными событиями
    console.log('Вызываем функцию подсветки ячеек...');
    highlightApprovedEventCells();
}

/**
 * Display week calendar
 */
function displayWeekCalendar() {
    // Находим контейнер для календаря
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) {
        console.error('Calendar container not found');
        return;
    }

    // Находим или создаем контейнер для основной части календаря
    let calendarMainContainer = calendarContainer.querySelector('.calendar-main-container');
    if (!calendarMainContainer) {
        console.log('Creating calendar main container for week view');
        calendarMainContainer = document.createElement('div');
        calendarMainContainer.className = 'calendar-main-container';
        calendarContainer.appendChild(calendarMainContainer);
    }

    const currentDate = window.calendarState.currentDate;

    // Определяем начало недели (понедельник)
    const dayOfWeek = currentDate.getDay();
    const diff = currentDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // корректировка для понедельника (если воскресенье, то -6 дней)
    const weekStart = new Date(currentDate);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);

    // Определяем конец недели (воскресенье)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    // Обновляем заголовок календаря
    const options = { day: 'numeric', month: 'long' };
    document.getElementById('calendar-header').textContent = `${weekStart.toLocaleDateString('ru-RU', options)} - ${weekEnd.toLocaleDateString('ru-RU', options)} ${weekStart.getFullYear()}`;

    // Создаем массив дней недели
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
        const day = new Date(weekStart);
        day.setDate(weekStart.getDate() + i);
        weekDays.push(day);
    }

    // Создаем HTML для недельного календаря
    let html = `
    <div class="week-calendar">
        <div class="week-header">
            <div class="week-hour-label"></div>
    `;

    // Добавляем заголовки дней недели
    const dayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    weekDays.forEach((day, index) => {
        const isToday = day.toDateString() === new Date().toDateString();
        html += `
        <div class="week-day-header ${isToday ? 'today' : ''}" data-date="${day.toISOString()}">
            <div>${dayNames[index]}</div>
            <div>${day.getDate()}</div>
        </div>
        `;
    });

    html += `</div><div class="week-body">`;

    // Добавляем часы (с 8 утра до 22 вечера)
    for (let hour = 8; hour <= 22; hour++) {
        html += `
        <div class="week-hour">
            <div class="week-hour-label">${hour}:00</div>
        `;

        // Добавляем ячейки для каждого дня
        weekDays.forEach(day => {
            const dayStart = new Date(day);
            dayStart.setHours(hour, 0, 0, 0);
            const dayEnd = new Date(day);
            dayEnd.setHours(hour, 59, 59, 999);

            // Находим события для этого часа
            const hourEvents = window.calendarEvents.filter(event => {
                const eventStart = new Date(event.startDate);
                const eventEnd = new Date(event.endDate);
                return (
                    (eventStart <= dayEnd && eventEnd >= dayStart) ||
                    (eventStart.getDate() === day.getDate() && eventStart.getMonth() === day.getMonth() && eventStart.getFullYear() === day.getFullYear() && eventStart.getHours() === hour)
                );
            });

            // Проверяем, есть ли одобренные мероприятия в этот час
            const hasApprovedEvents = hourEvents.some(event => 
                String(event.status).trim().toLowerCase() === 'approved');

            // Добавим логирование для отладки
            if (hasApprovedEvents) {
                console.log(`Час ${hour}:00 ${day.toDateString()} имеет одобренные мероприятия:`, 
                    hourEvents.filter(event => String(event.status).trim().toLowerCase() === 'approved'));
            }

            html += `<div class="week-hour-cell ${hasApprovedEvents ? 'has-approved-events' : ''}" data-date="${dayStart.toISOString()}">`;

            hourEvents.forEach(event => {
                html += `
                <div class="week-event ${event.status}" data-event-id="${event.id}" title="${escapeHtml(event.title)}">
                    ${truncateText(escapeHtml(event.title), 25)}
                </div>
                `;
            });

            html += `</div>`;
        });

        html += `</div>`;
    }

    html += `</div></div>`;

    // Обновляем только основную часть календаря
    calendarMainContainer.innerHTML = html;

    // Добавляем обработчики для событий календаря
    document.querySelectorAll('.week-event').forEach(eventEl => {
        eventEl.addEventListener('click', (e) => {
            const eventId = e.currentTarget.getAttribute('data-event-id');
            showEventDetails(eventId);
        });
    });

    // Явно вызываем функцию подсветки ячеек с одобренными событиями для недельного представления
    console.log('Вызываем функцию подсветки ячеек в недельном представлении...');
    // Используем setTimeout для гарантированного выполнения после рендеринга DOM
    setTimeout(() => {
        // Подсвечиваем ячейки с одобренными событиями
        document.querySelectorAll('.week-hour-cell').forEach(cell => {
            const dateStr = cell.getAttribute('data-date');
            if (!dateStr) return;

            const cellDate = new Date(dateStr);

            // Проверяем, есть ли одобренные события в этот день и час
            const hasApprovedEvents = window.calendarEvents.some(event => {
                if (!event.startDate || !event.endDate) return false;

                // Проверка на попадание даты в диапазон события
                const eventStart = new Date(event.startDate);
                const eventEnd = new Date(event.endDate);
                const isInRange = cellDate >= eventStart && cellDate <= eventEnd;

                // Проверка на статус "approved"
                const isApproved = String(event.status).trim().toLowerCase() === 'approved';

                return isInRange && isApproved;
            });

            if (hasApprovedEvents) {
                cell.classList.add('has-approved-events');
            }
        });

        // Логирование для отладки
        const approvedCells = document.querySelectorAll('.week-hour-cell.has-approved-events');
        console.log('Найдено подсвеченных ячеек в недельном представлении:', approvedCells.length);
    }, 100);

    // Добавляем обработчики для заголовков дней
    document.querySelectorAll('.week-day-header').forEach(header => {
        header.addEventListener('click', (e) => {
            const dateStr = e.currentTarget.getAttribute('data-date');
            if (dateStr) {
                selectCalendarDate(new Date(dateStr));
            }
        });
    });
}

/**
 * Select a date in the calendar
 * @param {Date} date - Selected date
 */
function selectCalendarDate(date) {
    window.calendarState.selectedDate = date;

    // Удаляем выделение с предыдущей выбранной даты
    document.querySelectorAll('.calendar-day.selected').forEach(day => {
        day.classList.remove('selected');
    });

    // Выделяем новую выбранную дату
    const selectedDateStr = date.toISOString();
    document.querySelectorAll(`.calendar-day[data-date="${selectedDateStr}"]`).forEach(day => {
        day.classList.add('selected');
    });

    // Находим события для выбранной даты
    const dayEvents = window.calendarEvents.filter(event => {
        const eventStart = new Date(event.startDate);
        const eventEnd = new Date(event.endDate);
        return date >= new Date(eventStart.setHours(0,0,0,0)) && date <= new Date(eventEnd.setHours(23,59,59,999));
    });

    // Отображаем события для выбранной даты
    const eventDetailsContainer = document.getElementById('event-details-container');
    const selectedEventDetails = document.getElementById('selected-event-details');

    if (dayEvents.length === 0) {
        eventDetailsContainer.style.display = 'none';
        return;
    }

    document.getElementById('selected-event-title').textContent = `Мероприятия на ${date.toLocaleDateString('ru-RU')}`;

    let detailsHtml = '';
    dayEvents.forEach(event => {
        const startTime = new Date(event.startDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        const endTime = new Date(event.endDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

        let statusBadge = '';
        switch (event.status) {
            case 'pending':
                statusBadge = '<span class="badge bg-warning">Ожидание</span>';
                break;
            case 'approved':
                statusBadge = '<span class="badge bg-success">Одобрено</span>';
                break;
            case 'rejected':
                statusBadge = '<span class="badge bg-danger">Отклонено</span>';
                break;
            case 'cancelled':
                statusBadge = '<span class="badge bg-secondary">Отменено</span>';
                break;
            case 'completed':
                statusBadge = '<span class="badge bg-info">Завершено</span>';
                break;
        }

        detailsHtml += `
        <div class="card mb-3">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5 class="mb-0">${escapeHtml(event.title)}</h5>
                ${statusBadge}
            </div>
            <div class="card-body">
                <p>${escapeHtml(event.description || '')}</p>
                <p><strong>Время:</strong> ${startTime} - ${endTime}</p>
                <p><strong>Место:</strong> ${escapeHtml(event.location || 'Не указано')}</p>
                <p><strong>Организация:</strong> ${escapeHtml(event.organizationName || 'Не указано')}</p>
            </div>
        </div>
        `;
    });

    selectedEventDetails.innerHTML = detailsHtml;
    eventDetailsContainer.style.display = 'block';
}

/**
 * Show event details
 * @param {string} eventId - Event ID
 */
function showEventDetails(eventId) {
    // Проверка на существование массива событий
    if (!window.calendarEvents || !Array.isArray(window.calendarEvents)) {
        console.error('Массив событий календаря не инициализирован');
        showAlert('Не удалось отобразить детали мероприятия', 'danger');
        return;
    }
    
    const event = window.calendarEvents.find(e => e.id === parseInt(eventId));
    if (!event) {
        console.error('Мероприятие с ID', eventId, 'не найдено');
        showAlert('Мероприятие не найдено', 'warning');
        return;
    }

    const eventDetailsContainer = document.getElementById('event-details-container');
    const selectedEventDetails = document.getElementById('selected-event-details');
    const selectedEventTitle = document.getElementById('selected-event-title');
    
    // Проверка на существование необходимых элементов на странице
    if (!eventDetailsContainer || !selectedEventDetails || !selectedEventTitle) {
        console.error('Элементы для отображения деталей мероприятия не найдены');
        showAlert('Не удалось отобразить детали мероприятия', 'danger');
        return;
    }

    selectedEventTitle.textContent = event.title;

    const startDate = new Date(event.startDate).toLocaleDateString('ru-RU');
    const endDate = new Date(event.endDate).toLocaleDateString('ru-RU');
    const startTime = new Date(event.startDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const endTime = new Date(event.endDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    let statusBadge = '';
    switch (event.status) {
        case 'pending':
            statusBadge = '<span class="badge bg-warning">Ожидание</span>';
            break;
        case 'approved':
            statusBadge = '<span class="badge bg-success">Одобрено</span>';
            break;
        case 'rejected':
            statusBadge = '<span class="badge bg-danger">Отклонено</span>';
            break;
        case 'cancelled':
            statusBadge = '<span class="badge bg-secondary">Отменено</span>';
            break;
        case 'completed':
            statusBadge = '<span class="badge bg-info">Завершено</span>';
            break;
    }

    selectedEventDetails.innerHTML = `
    <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
            ${statusBadge}
        </div>
        <div class="card-body">
            <p>${escapeHtml(event.description || '')}</p>
            <p><strong>Дата:</strong> ${startDate}${startDate !== endDate ? ` - ${endDate}` : ''}</p>
            <p><strong>Время:</strong> ${startTime} - ${endTime}</p>
            <p><strong>Место:</strong> ${escapeHtml(event.location || 'Не указано')}</p>
            <p><strong>Организация:</strong> ${escapeHtml(event.organizationName || 'Не указано')}</p>
            <p><strong>Контакты:</strong> ${escapeHtml(event.contactInfo || 'Не указано')}</p>
            ${event.feedback ? `
            <div class="mt-3 p-3 bg-light">
                <h6>Отзыв организации:</h6>
                <p>${escapeHtml(event.feedback)}</p>
            </div>
            ` : ''}
        </div>
    </div>
    `;

    eventDetailsContainer.style.display = 'block';
}

/**
 * Инициализация массива событий календаря
 * Создает пустой массив, если он не существует
 */
function initCalendarEvents() {
    // Всегда пересоздаем массив событий
    window.calendarEvents = [];
    
    // Убеждаемся, что локальная переменная тоже существует и пуста
    if (typeof calendarEvents !== 'undefined') {
        calendarEvents = [];
    } else {
        calendarEvents = [];
    }
    
    console.log('Инициализирован пустой массив событий календаря');
}

function navigateCalendarPrev() {
    if (window.calendarState.view === 'month') {
        window.calendarState.currentDate.setMonth(window.calendarState.currentDate.getMonth() - 1);
    } else {
        window.calendarState.currentDate.setDate(window.calendarState.currentDate.getDate() - 7);
    }

    // Используем только реальные события для календаря
    displayCalendar(window.calendarState.view);

    // Подсвечиваем ячейки после отображения календаря
    setTimeout(() => {
        console.log('Подсвечиваем ячейки после навигации назад...');
        highlightApprovedEventCells();
    }, 300);
}

/**
 * Navigate to next period in calendar
 */
function navigateCalendarNext() {
    if (window.calendarState.view === 'month') {
        window.calendarState.currentDate.setMonth(window.calendarState.currentDate.getMonth() + 1);
    } else {
        window.calendarState.currentDate.setDate(window.calendarState.currentDate.getDate() + 7);
    }

    // Используем только реальные события для календаря
    displayCalendar(window.calendarState.view);

    // Подсвечиваем ячейки после отображения календаря
    setTimeout(() => {
        console.log('Подсвечиваем ячейки после навигации вперед...');
        highlightApprovedEventCells();
    }, 300);
}

/**
 * Create a review for an organization
 * @param {number} organizationId - The organization ID
 * @param {number} rating - The rating (1-5)
 * @param {string} comment - The review comment
 */
async function createOrganizationReview(organizationId, rating, comment) {
    try {
        const response = await apiRequest(`/api/volunteer/organizations/${organizationId}/review`, {
            method: 'POST',
            body: JSON.stringify({ rating, comment })
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Failed to submit review');
        }

        return await response.json();
    } catch (error) {
        console.error('Error submitting review:', error);
        throw error;
    }
}

/**
 * Загрузка списка чат-комнат пользователя
 */
async function loadChatRooms() {
    try {
        if (typeof debugLog === 'function') {
            debugLog('Загрузка списка чат-комнат');
        }

        const chatRoomsList = document.getElementById('chat-rooms-list');
        if (!chatRoomsList) {
            console.error('Chat rooms list container not found');
            if (typeof debugLog === 'function') {
                debugLog('ОШИБКА: Контейнер списка чат-комнат не найден');
            }
            return;
        }

        chatRoomsList.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка...</span>
                </div>
            </div>
        `;

        // Загружаем список чатов через API
        if (typeof debugLog === 'function') {
            debugLog('Отправка запроса к API: /api/volunteer/chats');
        }

        try {
            const authToken = localStorage.getItem('authToken');
            console.log('Отправка запроса к API: /api/volunteer/chats с токеном:', authToken);

            if (!authToken) {
                console.error('Ошибка: отсутствует токен авторизации');
                throw new Error('Требуется авторизация');
            }

            // Используем функцию apiRequest из auth.js для консистентной обработки запросов
            chatRooms = await apiRequest('/api/volunteer/chats');
            console.log('Успешно получен ответ от API чатов:', chatRooms);
        } catch (error) {
            console.error('Ошибка при запросе к API чатов:', error);

            // Пробуем более детальный запрос через fetch для отладки
            try {
                console.log('Пробуем прямой запрос через fetch...');
                const authToken = localStorage.getItem('authToken');
                console.log('Попытка прямого запроса с токеном:', authToken);

                const response = await fetch('/api/volunteer/chats', {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${authToken}`,
                        'Content-Type': 'application/json'
                    }
                });

                console.log('Статус ответа:', response.status, response.statusText);
                const responseText = await response.text();
                console.log('Текст ответа:', responseText);

                // Если получен текстовый ответ, пробуем распарсить его как JSON
                if (responseText) {
                    try {
                        chatRooms = JSON.parse(responseText);
                        console.log('Успешно распарсили ответ как JSON:', chatRooms);
                    } catch (parseError) {
                        console.error('Не удалось распарсить ответ как JSON:', parseError);
                        throw new Error('Не удалось обработать ответ сервера');
                    }
                } else {
                    throw new Error('Пустой ответ от сервера');
                }
            } catch (fetchError) {
                console.error('Ошибка при прямом запросе через fetch:', fetchError);
                throw fetchError;
            }
        }

        if (typeof debugLog === 'function') {
            debugLog(`Получен ответ от API: ${chatRooms ? chatRooms.length : 0} комнат`, chatRooms);

            if (typeof addDebugElement === 'function') {
                addDebugElement('chat-rooms-list', `Загружено ${chatRooms ? chatRooms.length : 0} чат-комнат`);
            }
        }

        // Отображаем чат-комнаты
        displayChatRooms();
    } catch (error) {
        console.error('Error loading chat rooms:', error);
        if (typeof debugLog === 'function') {
            debugLog('Ошибка загрузки чат-комнат', error);
        }

        const chatRoomsList = document.getElementById('chat-rooms-list');
        if (chatRoomsList) {
            chatRoomsList.innerHTML = `
                <div class="alert alert-danger m-3">
                    Не удалось загрузить чаты: ${error.message}
                    <button class="btn btn-sm btn-outline-danger mt-2" id="retry-load-chats">
                        <i class="fas fa-sync-alt"></i> Повторить
                    </button>
                </div>
            `;

            document.getElementById('retry-load-chats').addEventListener('click', loadChatRooms);
        }
    }
}

/**
 * Отображение списка доступных чат-комнат
 */
function displayChatRooms() {
    if (typeof debugLog === 'function') {
        debugLog('Отображение списка чат-комнат');
    }

    const chatRoomsList = document.getElementById('chat-rooms-list');
    if (!chatRoomsList) {
        if (typeof debugLog === 'function') {
            debugLog('ОШИБКА: Не найден элемент chat-rooms-list');
        }
        return;
    }

    if (!chatRooms || chatRooms.length === 0) {
        if (typeof debugLog === 'function') {
            debugLog('Список чат-комнат пуст');
        }

        chatRoomsList.innerHTML = `
            <div class="alert alert-info m-3">
                У вас пока нет доступных чатов. 
                Они появятся, когда вы примете участие в мероприятиях.
            </div>
        `;
        return;
    }

    if (typeof debugLog === 'function') {
        debugLog(`Найдено ${chatRooms.length} чат-комнат`);
    }

    let html = '';
    chatRooms.forEach(room => {
        // Проверка и безопасное преобразование дат
        let dateStr = 'Неизвестно';
        try {
            if (room.created) {
                dateStr = new Date(room.created).toLocaleDateString();
            }
        } catch (e) {
            if (typeof debugLog === 'function') {
                debugLog(`Ошибка при форматировании даты для комнаты ${room.id}`, e);
            }
        }

        // Проверка и получение количества участников
        const participantsCount = room.participants ? room.participants.length : 0;

        html += `
            <a href="#" class="list-group-item list-group-item-action d-flex flex-column chat-room-item" data-room-id="${room.id}">
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1">${escapeHtml(room.name || 'Без названия')}</h6>
                    <small class="text-muted">${dateStr}</small>
                </div>
                <p class="mb-1 text-truncate">${escapeHtml(room.eventTitle || 'Нет информации о мероприятии')}</p>
                <div class="d-flex justify-content-between align-items-center">
                    <small class="text-muted">
                        <i class="fas fa-users"></i> ${participantsCount} участников
                    </small>
                    ${room.unreadCount > 0 ? 
                        `<span class="badge bg-primary rounded-pill">${room.unreadCount}</span>` : 
                        ''}
                </div>
            </a>
        `;
    });

    chatRoomsList.innerHTML = html;

    if (typeof debugLog === 'function') {
        debugLog('Список чат-комнат отрисован');
    }

    // Добавляем обработчики событий для выбора чата
    document.querySelectorAll('.chat-room-item').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const roomId = this.getAttribute('data-room-id');
            if (typeof debugLog === 'function') {
                debugLog(`Выбрана чат-комната: ${roomId}`);
            }
            openChat(roomId);

            // Подсвечиваем выбранный чат
            document.querySelectorAll('.chat-room-item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
        });
    });
}



/**
 * Открытие чата по ID комнаты
 * @param {number} roomId - ID комнаты чата
 */
function openChat(roomId) {
    if (typeof debugLog === 'function') {
        debugLog(`Открытие чата: ${roomId}`);
    } else {
        console.log(`[DEBUG] Открытие чата: ${roomId}`);
    }

    // Проверяем, что функция инициализации чата доступна
    if (typeof window.initChat !== 'function') {
        console.error('Chat initialization function not found!');
        if (typeof debugLog === 'function') {
            debugLog('ОШИБКА: Функция initChat не найдена, проверьте подключение chat.js');
        }

        // Добавляем сообщение об ошибке в DOM, если возможно
        const chatMessages = document.getElementById('chat-messages');
        if (chatMessages) {
            chatMessages.innerHTML = `
                <div class="alert alert-danger m-3">
                    Ошибка инициализации чата: функция initChat не найдена.
                    Проверьте, что скрипт chat.js загружен корректно.
                </div>
            `;
        }

        showAlert('Ошибка инициализации чата: не удалось найти требуемую функцию', 'danger');
        return;
    }

    // Показываем интерфейс чата
    const chatContainer = document.querySelector('.chat-container');
    if (chatContainer) {
        chatContainer.style.display = 'flex';
        if (typeof debugLog === 'function') {
            debugLog('Показан контейнер чата');
        }
    } else {
        console.error('Chat container not found!');
        if (typeof debugLog === 'function') {
            debugLog('ОШИБКА: Не найден контейнер чата');
            if (typeof addDebugElement === 'function') {
                addDebugElement('chat-rooms-list', 'ОШИБКА: Не найден контейнер чата');
            }
        }
        return;
    }

    // Обновляем заголовок чата
    const chatHeader = document.getElementById('chat-header');
    if (chatHeader) {
        chatHeader.innerHTML = `
            <div class="text-center py-2">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка...</span>
                </div>
            </div>
        `;
        if (typeof debugLog === 'function') {
            debugLog('Обновлен заголовок чата');
        }
    } else {
        console.error('Chat header not found!');
        if (typeof debugLog === 'function') {
            debugLog('ОШИБКА: Не найден заголовок чата');
        }
    }

    // Очищаем контейнер сообщений
    const messagesContainer = document.getElementById('chat-messages');
    if (messagesContainer) {
        messagesContainer.innerHTML = `
            <div class="text-center py-3">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка сообщений...</span>
                </div>
                <p class="mt-2">Загрузка истории сообщений...</p>
            </div>
        `;
    }

    // Выводим предупреждение, если нет подключения к интернету
    if (!navigator.onLine) {
        if (typeof debugLog === 'function') {
            debugLog('ПРЕДУПРЕЖДЕНИЕ: Отсутствует подключение к интернету');
        }
        showAlert('Отсутствует подключение к интернету. Некоторые функции чата могут быть недоступны.', 'warning');
    }

    try {
        // Запускаем инициализацию чата
        if (typeof debugLog === 'function') {
            debugLog(`Вызов функции initChat с roomId: ${roomId}`);
        }
        window.initChat(roomId);
    } catch (error) {
        console.error('Error initializing chat:', error);
        if (typeof debugLog === 'function') {
            debugLog('ОШИБКА при инициализации чата', error);
        }

        showAlert('Произошла ошибка при инициализации чата: ' + error.message, 'danger');

        // Показываем информацию об ошибке пользователю
        const chatMessages = document.getElementById('chat-messages');
        if (chatMessages) {
            chatMessages.innerHTML = `
                <div class="alert alert-danger m-3">
                    Не удалось загрузить чат: ${error.message}
                    <button class="btn btn-sm btn-outline-danger mt-2" onclick="openChat(${roomId})">
                        <i class="fas fa-sync-alt"></i> Повторить
                    </button>
                </div>
            `;
        }
    }
}

/**
 * Загрузка отзывов о волонтере от организаций
 * 
 * Load volunteer reviews from organizations
 */
async function loadVolunteerReviews() {
    console.log('Загрузка отзывов о волонтере...');
    
    // Показываем индикатор загрузки
    const reviewsContainer = document.getElementById('reviews-container');
    reviewsContainer.innerHTML = `
        <div class="text-center py-5">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Загрузка отзывов...</span>
            </div>
        </div>
    `;
    
    try {
        // Выполняем запрос на получение отзывов (используем функцию apiRequest)
        const data = await apiRequest('/api/volunteer/reviews');
        console.log('Получены отзывы:', data);
        
        // Сохраняем отзывы в глобальной переменной
        volunteerReviews = data?.reviews || [];
        
        // Отображаем отзывы
        displayVolunteerReviews();
        
    } catch (error) {
        console.error('Ошибка при загрузке отзывов:', error);
        reviewsContainer.innerHTML = `
            <div class="alert alert-danger">
                <p><strong>Не удалось загрузить отзывы:</strong> ${error.message}</p>
                <button class="btn btn-sm btn-outline-danger" onclick="loadVolunteerReviews()">
                    <i class="fas fa-sync-alt"></i> Повторить
                </button>
            </div>
        `;
    }
}

/**
 * Отображение отзывов о волонтере
 * 
 * Display volunteer reviews
 */
function displayVolunteerReviews() {
    const reviewsContainer = document.getElementById('reviews-container');
    
    if (!volunteerReviews || volunteerReviews.length === 0) {
        reviewsContainer.innerHTML = `
            <div class="alert alert-info">
                <p><i class="fas fa-info-circle"></i> У вас пока нет отзывов от организаций.</p>
                <p>Отзывы появятся после участия в мероприятиях и их завершения.</p>
            </div>
        `;
        return;
    }
    
    // Сортируем отзывы по дате (новые сверху)
    volunteerReviews.sort((a, b) => new Date(b.created) - new Date(a.created));
    
    let html = '<div class="row">';
    
    volunteerReviews.forEach(review => {
        // Преобразуем рейтинг в звезды
        const stars = Array(5).fill('').map((_, i) => {
            return `<i class="fas fa-star ${i < review.rating ? 'text-warning' : 'text-muted'}"></i>`;
        }).join('');
        
        // Форматируем дату
        const reviewDate = new Date(review.created).toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long', 
            year: 'numeric'
        });
        
        html += `
        <div class="col-md-6 mb-4">
            <div class="card h-100">
                <div class="card-header d-flex justify-content-between align-items-center">
                    <h5 class="mb-0">
                        <i class="fas fa-building me-2"></i>${escapeHtml(review.organizationName || 'Организация')}
                    </h5>
                    <span class="badge bg-primary">${review.eventName ? escapeHtml(review.eventName) : 'Мероприятие'}</span>
                </div>
                <div class="card-body">
                    <div class="mb-3">
                        ${stars} <small class="text-muted ms-2">(${review.rating}/5)</small>
                    </div>
                    <p class="card-text">${escapeHtml(review.comment || 'Без комментария')}</p>
                </div>
                <div class="card-footer text-muted">
                    <small><i class="far fa-calendar-alt me-1"></i> ${reviewDate}</small>
                </div>
            </div>
        </div>
        `;
    });
    
    html += '</div>';
    reviewsContainer.innerHTML = html;
}

// Initialize volunteer dashboard if the page is loaded
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('volunteer-dashboard')) {
        // Инициализируем глобальные переменные для календаря
        window.calendarEvents = window.calendarEvents || [];
        window.currentCalendarView = window.currentCalendarView || 'month';
        window.currentDate = window.currentDate || new Date();
        
        // Обеспечиваем синхронизацию между событиями
        if (window.myEvents && window.myEvents.length > 0) {
            console.log('Синхронизируем myEvents с calendarEvents при загрузке страницы');
            window.calendarEvents = window.myEvents.map(event => ({
                id: event.id || event.eventId,
                title: event.title || event.eventTitle,
                date: new Date(event.startDate || event.eventDate || event.date),
                status: event.status,
                location: event.location || event.eventLocation,
                organization: event.organizationName
            }));
        }
        
        // Инициализируем панель управления волонтера
        initVolunteerDashboard();
    }
});
