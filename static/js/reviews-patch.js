/**
 * Патч для исправления проблемы с загрузкой отзывов на странице волонтера
 * Заменяет вызов apiRequest прямым fetch-запросом для предотвращения ошибок
 * и добавляет обработку случаев, когда API возвращает ошибки
 */

// Полифилл для безопасного доступа к window.initOrganizationReviews
if (typeof window.initOrganizationReviews !== 'function') {
    console.info('[PATCH] Оригинальная функция initOrganizationReviews не найдена, создаем пустую заглушку');
    window.initOrganizationReviews = function() { 
        console.warn('Это заглушка функции initOrganizationReviews - вызов перед загрузкой оригинала'); 
    };
}

// Сохраняем оригинальную версию функции
const originalInitOrganizationReviews = window.initOrganizationReviews;

// Создаем новую версию функции displayVolunteerWrittenReviews для резервного отображения отзывов
window.safeDisplayVolunteerWrittenReviews = function(reviews, container) {
    // Безопасная проверка на пустой массив
    if (!reviews || !Array.isArray(reviews) || reviews.length === 0) {
        container.innerHTML = `
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i>
                У вас пока нет отзывов об организациях
            </div>
        `;
        return;
    }
    
    let html = '<div class="reviews-list">';
    reviews.forEach(review => {
        // Безопасно получаем дату
        const date = review.created 
            ? new Date(review.created).toLocaleDateString() 
            : 'Нет даты';
        
        // Безопасно получаем рейтинг (или 0, если его нет)
        const rating = typeof review.rating === 'number' ? review.rating : 0;
        
        html += `
            <div class="review-item" data-review-id="${review.id || '0'}">
                <div class="review-header">
                    <div class="reviewer-info">
                        <span class="organization-name">${review.organizationName || 'Организация'}</span>
                        ${review.eventTitle ? 
                            `<span class="review-event">мероприятие "${review.eventTitle}"</span>` : ''}
                    </div>
                    <div class="review-rating">
                        ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}
                    </div>
                </div>
                <div class="review-date">${date}</div>
                <div class="review-content">${review.comment || 'Нет комментария'}</div>
                <div class="review-actions">
                    <button class="btn btn-sm btn-outline-primary edit-review-btn" data-review-id="${review.id || '0'}">
                        <i class="fas fa-edit"></i> Редактировать
                    </button>
                    <button class="btn btn-sm btn-outline-danger delete-review-btn" data-review-id="${review.id || '0'}">
                        <i class="fas fa-trash"></i> Удалить
                    </button>
                </div>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
};

// Переопределяем функцию initOrganizationReviews с улучшенной обработкой ошибок
window.initOrganizationReviews = function(containerId, organizationId = null) {
    console.log('[PATCH] Безопасная инициализация отзывов:', { containerId, organizationId });
    
    // Проверка наличия контейнера
    const container = document.getElementById(containerId);
    if (!container) {
        console.error('[PATCH] Контейнер для отзывов не найден:', containerId);
        return;
    }
    
    // Проверяем, не был ли контейнер уже проинициализирован (защита от повторных вызовов)
    if (container.getAttribute('data-initialized') === 'true') {
        console.log('[PATCH] Контейнер отзывов уже был инициализирован, пропускаем', { containerId });
        return;
    }
    
    // Отмечаем контейнер как инициализированный
    container.setAttribute('data-initialized', 'true');
    
    // Обработка отзывов конкретной организации
    if (organizationId) {
        // В этом случае запрос делает организация, используем оригинальную функцию
        if (typeof originalInitOrganizationReviews === 'function') {
            try {
                container.innerHTML = '<div class="alert alert-info">Загрузка отзывов...</div>';
                originalInitOrganizationReviews(containerId, organizationId);
            } catch (error) {
                console.error('[PATCH] Ошибка в оригинальной функции:', error);
                container.innerHTML = `
                    <div class="alert alert-danger">
                        <p>Произошла ошибка при загрузке отзывов</p>
                        <button class="btn btn-sm btn-outline-danger mt-2" onclick="window.initOrganizationReviews('${containerId}', ${organizationId})">
                            <i class="fas fa-sync-alt"></i> Повторить
                        </button>
                    </div>
                `;
            }
        } else {
            console.error('[PATCH] Оригинальная функция не найдена');
            container.innerHTML = `
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    Ошибка инициализации модуля отзывов
                </div>
            `;
        }
    } else {
        // В этом случае запрос делает волонтер для просмотра своих отзывов
        
        // Проверка авторизации (двойная - и функция, и результат)
        if (typeof isAuthenticated !== 'function' || !isAuthenticated()) {
            container.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    Для просмотра отзывов необходимо войти в систему
                    <div class="mt-2">
                        <a href="/static/pages/login.html" class="btn btn-sm btn-primary">
                            <i class="fas fa-sign-in-alt me-1"></i> Войти
                        </a>
                    </div>
                </div>
            `;
            return;
        }
        
        // Проверка роли (двойная - и функция, и значение)
        if (typeof getUserRole !== 'function' || getUserRole() !== 'volunteer') {
            container.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    Для просмотра собственных отзывов необходимо войти как волонтер
                </div>
            `;
            return;
        }
        
        // Безопасная загрузка отзывов
        try {
            // Показываем индикатор загрузки
            container.innerHTML = `
                <div class="alert alert-info">
                    <div class="d-flex align-items-center">
                        <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                        Загрузка ваших отзывов...
                    </div>
                </div>
            `;
            
            // Получаем токен из localStorage
            const token = localStorage.getItem('authToken');
            if (!token) {
                throw new Error('Пользователь не авторизован (отсутствует токен)');
            }
            
            // Запрашиваем отзывы напрямую через fetch, чтобы избежать проблем с apiRequest
            fetch('/api/volunteer/reviews/written', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            })
            .then(response => {
                // Проверяем ответ и формируем соответствующее сообщение об ошибке
                if (response.status === 401) {
                    throw new Error('Ошибка авторизации: требуется повторный вход в систему');
                } else if (response.status === 403) {
                    throw new Error('Доступ запрещен: у вас нет прав для просмотра этой информации');
                } else if (!response.ok) {
                    throw new Error(`Ошибка сервера: ${response.status}`);
                }
                
                return response.json();
            })
            .then(data => {
                console.log('[PATCH] Получены отзывы:', data);
                
                // Обрабатываем случай, когда API возвращает null или не массив
                const reviews = Array.isArray(data) ? data : [];
                
                // Три варианта отображения отзывов - по приоритету
                if (typeof window.displayVolunteerWrittenReviews === 'function') {
                    // 1. Используем оригинальную функцию отображения отзывов
                    try {
                        window.displayVolunteerWrittenReviews(reviews, container);
                    } catch (displayError) {
                        console.error('[PATCH] Ошибка при вызове оригинальной функции отображения:', displayError);
                        // В случае ошибки - переход к резервной функции
                        window.safeDisplayVolunteerWrittenReviews(reviews, container);
                    }
                } else if (typeof window.safeDisplayVolunteerWrittenReviews === 'function') {
                    // 2. Используем нашу безопасную версию функции
                    window.safeDisplayVolunteerWrittenReviews(reviews, container);
                } else {
                    // 3. Простое резервное отображение, если никакие функции не доступны
                    console.error('[PATCH] Все функции отображения отзывов недоступны, используем базовое отображение');
                    
                    if (reviews.length === 0) {
                        container.innerHTML = `
                            <div class="alert alert-info">
                                <i class="fas fa-info-circle me-2"></i>
                                У вас пока нет отзывов об организациях
                            </div>
                        `;
                    } else {
                        let html = '<div class="reviews-list">';
                        reviews.forEach(review => {
                            const date = review.created ? new Date(review.created).toLocaleDateString() : 'Нет даты';
                            html += `
                                <div class="review-item">
                                    <div class="review-header">
                                        <strong>${review.organizationName || 'Организация'}</strong>
                                        <span class="rating">
                                            ${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}
                                        </span>
                                    </div>
                                    <div class="review-date">${date}</div>
                                    <div class="review-content">${review.comment || 'Нет комментария'}</div>
                                </div>
                            `;
                        });
                        html += '</div>';
                        container.innerHTML = html;
                    }
                }
            })
            .catch(error => {
                console.error('[PATCH] Ошибка при загрузке отзывов:', error);
                
                // Различные сообщения ошибок в зависимости от типа ошибки
                if (error.message.includes('авторизации') || error.message.includes('401')) {
                    container.innerHTML = `
                        <div class="alert alert-warning">
                            <p><i class="fas fa-exclamation-triangle me-2"></i> Требуется повторный вход в систему</p>
                            <div class="mt-2">
                                <a href="/static/pages/login.html" class="btn btn-sm btn-primary">
                                    <i class="fas fa-sign-in-alt me-1"></i> Войти
                                </a>
                                <button class="btn btn-sm btn-outline-secondary ms-2" onclick="window.initOrganizationReviews('${containerId}')">
                                    <i class="fas fa-sync-alt me-1"></i> Повторить
                                </button>
                            </div>
                        </div>
                    `;
                } else {
                    container.innerHTML = `
                        <div class="alert alert-danger">
                            <p><i class="fas fa-exclamation-circle me-2"></i> Не удалось загрузить отзывы</p>
                            <p class="mb-1 small text-muted">${error.message}</p>
                            <button class="btn btn-sm btn-outline-danger mt-2" onclick="window.initOrganizationReviews('${containerId}')">
                                <i class="fas fa-sync-alt me-1"></i> Повторить
                            </button>
                        </div>
                    `;
                }
            });
        } catch (error) {
            console.error('[PATCH] Критическая ошибка при инициализации загрузки отзывов:', error);
            container.innerHTML = `
                <div class="alert alert-danger">
                    <p><i class="fas fa-exclamation-circle me-2"></i> Произошла ошибка при загрузке отзывов</p>
                    <p class="mb-0 small text-muted">${error.message}</p>
                </div>
            `;
        }
    }
};

// Создаем глобальный обработчик для отзывов от волонтера, который будет использоваться прямо из HTML
window.handleVolunteerReviewsInit = function() {
    console.log('[PATCH] Обработчик инициализации отзывов вызван');
    
    // Проверяем, есть ли контейнер для отзывов волонтера
    const volunteerReviewsContainer = document.getElementById('organization-reviews-container');
    if (volunteerReviewsContainer) {
        // Сбрасываем состояние инициализации контейнера перед повторной загрузкой
        volunteerReviewsContainer.removeAttribute('data-initialized');
        
        // Инициализируем отзывы волонтера
        window.initOrganizationReviews('organization-reviews-container');
    } else {
        console.warn('[PATCH] Контейнер для отзывов волонтера не найден');
    }
};

// Обновление списка отзывов волонтера - вызывать после создания нового отзыва
window.refreshVolunteerWrittenReviews = function() {
    console.log('[PATCH] Обновление списка отзывов волонтера');
    window.handleVolunteerReviewsInit();
};

console.log('[PATCH] Модуль безопасной загрузки отзывов установлен (v2.0)');

// При загрузке страницы проверяем наличие определенных элементов для автоинициализации
document.addEventListener('DOMContentLoaded', function() {
    // Если загружается страница волонтера и есть соответствующая вкладка, настраиваем обработчик
    const reviewsTabButton = document.getElementById('reviews-tab-button');
    if (reviewsTabButton) {
        console.log('[PATCH] Найдена вкладка с отзывами, настраиваем автоматическую инициализацию');
        
        // Добавляем обработчик на клик по вкладке
        reviewsTabButton.addEventListener('click', window.handleVolunteerReviewsInit);
        
        // Если вкладка уже активна, инициализируем отзывы сразу
        if (reviewsTabButton.classList.contains('active')) {
            window.handleVolunteerReviewsInit();
        }
    }
});