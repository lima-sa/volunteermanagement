/**
 * organization-reviews.js
 * Модуль для отображения отзывов об организации на панели организации
 * 
 * Module for displaying reviews about organization on the organization dashboard
 * Version: 1.0
 */

// Глобальные переменные
let organizationReviews = [];
let avgRating = 0;
let reviewCount = 0;

/**
 * Инициализация модуля отзывов для организации
 */
function initOrganizationReviews() {
    debugLog('Initializing organization reviews module');
    
    // При загрузке вкладки отзывов
    // Загружаем отзывы сразу при инициализации
    loadOrganizationReviews();
    
    // Инициализируем фильтр мероприятий для отзывов
    setupEventFilter();
}

/**
 * Настройка фильтра мероприятий для отзывов
 */
function setupEventFilter() {
    console.log('Setting up event filter for reviews');
    
    try {
        // Загружаем мероприятия организации для фильтра
        apiRequest('/api/organization/events')
            .then(events => {
                console.log('Loaded events for filter:', events);
                const eventFilter = document.getElementById('eventFilter');
                
                if (!eventFilter) {
                    console.error('Event filter select element not found');
                    return;
                }
                
                // Очищаем селект
                eventFilter.innerHTML = '';
                
                // Добавляем опцию "Все отзывы"
                const defaultOption = new Option('Все отзывы', '');
                eventFilter.appendChild(defaultOption);
                
                // Добавляем опции для каждого мероприятия
                if (Array.isArray(events)) {
                    events.forEach(event => {
                        if (event && event.title && event.id) {
                            const option = new Option(event.title, event.id);
                            eventFilter.appendChild(option);
                        }
                    });
                }
                
                // Обработчик изменения фильтра
                eventFilter.addEventListener('change', function() {
                    const eventId = this.value;
                    loadOrganizationReviews(eventId);
                });
            })
            .catch(error => {
                console.error('Error loading events for filter:', error);
                showAlert('Не удалось загрузить мероприятия для фильтра', 'danger');
            });
    } catch (error) {
        console.error('Exception in setupEventFilter:', error);
    }
}

/**
 * Загрузка отзывов об организации
 * @param {string|undefined} eventId - ID мероприятия для фильтрации (опционально)
 */
function loadOrganizationReviews(eventId = '') {
    console.log('Loading organization reviews', eventId ? `for event ID ${eventId}` : 'for all events');
    if (typeof debugLog === 'function') {
        debugLog('Loading organization reviews', eventId ? `for event ID ${eventId}` : 'for all events');
    }
    
    try {
        // Показываем спиннер загрузки
        const reviewsContent = document.getElementById('reviewsContent');
        if (reviewsContent) {
            reviewsContent.innerHTML = '<div class="text-center my-5"><div class="spinner-border" role="status"><span class="visually-hidden">Загрузка...</span></div></div>';
        } else {
            console.error('Reviews content container not found');
            return;
        }
        
        // Формируем URL с учетом фильтра по мероприятию
        const url = eventId ? `/api/organization/reviews?eventId=${eventId}` : '/api/organization/reviews';
        console.log('Requesting reviews from URL:', url);
        
        // Запрашиваем отзывы
        apiRequest(url)
            .then(response => {
                console.log('Reviews loaded successfully:', response);
                if (typeof debugLog === 'function') {
                    debugLog('Reviews loaded successfully', response);
                }
                
                // Сохраняем полученные данные
                organizationReviews = Array.isArray(response.reviews) ? response.reviews : [];
                avgRating = response.avgRating || 0;
                reviewCount = response.reviewCount || 0;
                
                // Отображаем отзывы
                displayOrganizationReviews();
            })
            .catch(error => {
                console.error('Error loading organization reviews:', error);
                if (typeof showAlert === 'function') {
                    showAlert('Не удалось загрузить отзывы об организации', 'danger');
                }
                
                const errorMessage = error.message || 'Неизвестная ошибка';
                reviewsContent.innerHTML = `<div class="alert alert-danger">Не удалось загрузить отзывы: ${errorMessage}. Пожалуйста, попробуйте позже.</div>`;
            });
    } catch (error) {
        console.error('Exception in loadOrganizationReviews:', error);
    }
}

/**
 * Отображение отзывов об организации
 */
function displayOrganizationReviews() {
    console.log('Displaying organization reviews, count:', organizationReviews.length);
    
    try {
        const reviewsContainer = document.getElementById('reviewsContent');
        if (!reviewsContainer) {
            console.error('Reviews container not found');
            return;
        }
        
        // Если отзывов нет
        if (!Array.isArray(organizationReviews) || organizationReviews.length === 0) {
            reviewsContainer.innerHTML = 
                '<div class="alert alert-info">' +
                '<i class="fas fa-info-circle me-2"></i>У вас пока нет отзывов от волонтеров. ' +
                'Отзывы появятся здесь, когда волонтеры оставят их о вашей организации или мероприятиях.' +
                '</div>';
            return;
        }
        
        // Отображаем статистику отзывов
        const statsHtml = `
            <div class="card mb-4">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-md-6 text-center">
                            <h2 class="display-4">${parseFloat(avgRating).toFixed(1)}</h2>
                            <div class="star-rating mb-2">
                                ${generateStarRating(avgRating)}
                            </div>
                            <p class="text-muted">Средний рейтинг</p>
                        </div>
                        <div class="col-md-6 text-center">
                            <h2 class="display-4">${reviewCount}</h2>
                            <p class="text-muted">Всего отзывов</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Формируем HTML для каждого отзыва
        let reviewsHtml = '';
        organizationReviews.forEach(review => {
            // Проверяем наличие всех необходимых полей в отзыве
            if (!review) return;
            
            const eventInfo = review.event_id ? 
                `<span class="badge bg-info">Мероприятие: ${escapeHtml(review.event_title || 'Без названия')}</span>` : '';
            
            const createdDate = review.created_at ? formatDate(review.created_at) : 'Дата неизвестна';
            
            reviewsHtml += `
                <div class="card mb-3">
                    <div class="card-body">
                        <div class="d-flex justify-content-between mb-2">
                            <div>
                                <h5 class="card-title mb-0">${escapeHtml(review.volunteer_name || 'Волонтер')}</h5>
                                <small class="text-muted">${createdDate}</small>
                            </div>
                            <div class="star-rating">
                                ${generateStarRating(review.rating || 0)}
                            </div>
                        </div>
                        <p class="card-text">${escapeHtml(review.comment || '')}</p>
                        ${eventInfo}
                    </div>
                </div>
            `;
        });
        
        // Отображаем статистику и отзывы
        reviewsContainer.innerHTML = statsHtml + reviewsHtml;
        console.log('Reviews display completed');
    } catch (error) {
        console.error('Exception in displayOrganizationReviews:', error);
        
        // Обеспечиваем, чтобы контейнер всегда содержал информацию об ошибке
        try {
            const reviewsContainer = document.getElementById('reviewsContent');
            if (reviewsContainer) {
                reviewsContainer.innerHTML = `
                    <div class="alert alert-danger">
                        <i class="fas fa-exclamation-circle me-2"></i>
                        Произошла ошибка при отображении отзывов: ${error.message || 'Неизвестная ошибка'}
                    </div>
                `;
            }
        } catch (displayError) {
            console.error('Failed to display error message:', displayError);
        }
    }
}

/**
 * Генерация HTML для отображения звездного рейтинга
 * @param {number} rating - Рейтинг (от 1 до 5)
 * @returns {string} HTML-код звездного рейтинга
 */
function generateStarRating(rating) {
    let starsHtml = '';
    
    // Округляем рейтинг до ближайшей половины
    const roundedRating = Math.round(rating * 2) / 2;
    
    // Генерируем звезды
    for (let i = 1; i <= 5; i++) {
        if (i <= roundedRating) {
            // Полная звезда
            starsHtml += '<i class="fas fa-star text-warning"></i>';
        } else if (i - 0.5 === roundedRating) {
            // Половина звезды
            starsHtml += '<i class="fas fa-star-half-alt text-warning"></i>';
        } else {
            // Пустая звезда
            starsHtml += '<i class="far fa-star text-warning"></i>';
        }
    }
    
    return starsHtml;
}

/**
 * Экранирование HTML для предотвращения XSS
 * @param {string} str - Строка для экранирования
 * @returns {string} Экранированная строка
 */
function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Форматирование даты для отображения
 * @param {string} dateString - Строка с датой
 * @returns {string} Отформатированная дата
 */
function formatDate(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}