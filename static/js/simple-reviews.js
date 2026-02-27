/**
 * simple-reviews.js - Упрощенная система отзывов для волонтерской платформы
 * Версия: 1.0
 * 
 * Этот файл обеспечивает базовую функциональность для работы с отзывами волонтеров об организациях.
 * Файл разработан как автономное решение, не зависящее от других модулей.
 */

// Определяем глобальный объект для хранения состояния
const SimpleReviews = {
    // Кэшированные данные
    data: {
        reviews: [],
        organizations: []
    },
    
    // Статусы загрузки
    loading: {
        reviews: false,
        organizations: false
    },
    
    // Инициализация модуля
    init: function() {
        console.log('[SimpleReviews] Инициализация модуля отзывов');
        
        // Загружаем данные
        this.loadReviews();
        
        // Регистрируем обработчики событий
        this.setupEventHandlers();
    },
    
    // Настройка обработчиков событий
    setupEventHandlers: function() {
        console.log('[SimpleReviews] Настройка обработчиков событий');
        
        // Обработчик кнопки "Написать отзыв"
        document.addEventListener('click', function(e) {
            const writeReviewBtn = e.target.closest('#writeReviewBtn');
            if (writeReviewBtn) {
                e.preventDefault();
                console.log('[SimpleReviews] Клик по кнопке "Написать отзыв"');
                SimpleReviews.showReviewForm();
            }
        });
        
        // Обработчик вкладки отзывов
        const reviewsTab = document.getElementById('reviews-tab-button');
        if (reviewsTab) {
            reviewsTab.addEventListener('click', function() {
                console.log('[SimpleReviews] Клик по вкладке отзывов');
                SimpleReviews.loadReviews();
            });
        }
    },
    
    // Загрузка отзывов от сервера
    loadReviews: function() {
        console.log('[SimpleReviews] Загрузка отзывов');
        
        // Если загрузка уже идет, не начинаем новый запрос
        if (this.loading.reviews) {
            console.log('[SimpleReviews] Загрузка отзывов уже выполняется');
            return;
        }
        
        // Отмечаем, что загрузка началась
        this.loading.reviews = true;
        
        // Получаем контейнер для отзывов
        const container = document.getElementById('organization-reviews-container');
        if (!container) {
            console.error('[SimpleReviews] Контейнер для отзывов не найден');
            this.loading.reviews = false;
            return;
        }
        
        // Показываем индикатор загрузки
        container.innerHTML = `
            <div class="text-center py-3">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка отзывов...</span>
                </div>
                <p class="mt-2">Загрузка ваших отзывов...</p>
            </div>
        `;
        
        // Получаем токен авторизации
        const token = localStorage.getItem('authToken');
        if (!token) {
            container.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    Необходимо войти в систему для просмотра отзывов
                </div>
            `;
            this.loading.reviews = false;
            return;
        }
        
        // Запрашиваем отзывы с сервера
        fetch('/api/volunteer/reviews/written', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`Ошибка загрузки: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('[SimpleReviews] Загружены отзывы:', data);
            
            // Сохраняем данные в кэш
            this.data.reviews = Array.isArray(data) ? data : [];
            
            // Отображаем отзывы
            this.displayReviews();
        })
        .catch(error => {
            console.error('[SimpleReviews] Ошибка при загрузке отзывов:', error);
            
            // Отображаем сообщение об ошибке
            container.innerHTML = `
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-circle me-2"></i>
                    Не удалось загрузить отзывы: ${error.message}
                    <button class="btn btn-sm btn-outline-danger mt-2" onclick="SimpleReviews.loadReviews()">
                        <i class="fas fa-sync-alt me-1"></i> Повторить
                    </button>
                </div>
            `;
        })
        .finally(() => {
            // Отмечаем, что загрузка завершена
            this.loading.reviews = false;
        });
    },
    
    // Отображение списка отзывов
    displayReviews: function() {
        console.log('[SimpleReviews] Отображение отзывов');
        
        // Получаем контейнер для отзывов
        const container = document.getElementById('organization-reviews-container');
        if (!container) {
            console.error('[SimpleReviews] Контейнер для отзывов не найден');
            return;
        }
        
        // Если отзывов нет, показываем соответствующее сообщение и кнопку добавления
        if (this.data.reviews.length === 0) {
            container.innerHTML = `
                <div class="alert alert-info mb-4">
                    <i class="fas fa-info-circle me-2"></i>
                    У вас пока нет отзывов об организациях
                </div>
                <div class="text-center">
                    <button id="writeReviewBtn" class="btn btn-primary">
                        <i class="fas fa-pen me-2"></i> Написать отзыв
                    </button>
                </div>
            `;
            return;
        }
        
        // Формируем HTML для списка отзывов
        let html = `
            <div class="mb-4 text-end">
                <button id="writeReviewBtn" class="btn btn-primary">
                    <i class="fas fa-pen me-2"></i> Написать отзыв
                </button>
            </div>
            <div class="reviews-list">
        `;
        
        // Добавляем каждый отзыв
        this.data.reviews.forEach(review => {
            const date = new Date(review.created).toLocaleDateString();
            const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
            
            html += `
                <div class="card mb-3 review-item" data-review-id="${review.id}">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <h5 class="card-title mb-0">${this.escapeHtml(review.organizationName || 'Организация')}</h5>
                            <span class="review-rating text-warning">${stars}</span>
                        </div>
                        <h6 class="card-subtitle mb-2 text-muted">
                            ${review.eventTitle ? 
                                `Мероприятие: "${this.escapeHtml(review.eventTitle)}"` : 
                                'Общий отзыв об организации'}
                        </h6>
                        <p class="card-text">${this.escapeHtml(review.comment || '')}</p>
                        <div class="d-flex justify-content-between align-items-center">
                            <small class="text-muted">${date}</small>
                            <div class="btn-group">
                                <button class="btn btn-sm btn-outline-primary edit-review-btn" 
                                        data-review-id="${review.id}">
                                    <i class="fas fa-edit"></i> Редактировать
                                </button>
                                <button class="btn btn-sm btn-outline-danger delete-review-btn" 
                                        data-review-id="${review.id}">
                                    <i class="fas fa-trash"></i> Удалить
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        container.innerHTML = html;
        
        // Добавляем обработчики для кнопок редактирования и удаления
        container.querySelectorAll('.edit-review-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                const reviewId = btn.getAttribute('data-review-id');
                this.editReview(reviewId);
            });
        });
        
        container.querySelectorAll('.delete-review-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                const reviewId = btn.getAttribute('data-review-id');
                this.deleteReview(reviewId);
            });
        });
    },
    
    // Показ формы для создания отзыва
    showReviewForm: function(reviewId = null) {
        console.log('[SimpleReviews] Показ формы отзыва', reviewId ? `для редактирования ID=${reviewId}` : 'для создания');
        
        // Определяем, создаем новый отзыв или редактируем существующий
        const isEdit = reviewId !== null;
        const reviewData = isEdit ? this.findReviewById(reviewId) : null;
        
        // Если это редактирование, но отзыв не найден, показываем ошибку
        if (isEdit && !reviewData) {
            console.error(`[SimpleReviews] Отзыв с ID=${reviewId} не найден`);
            showAlert('Отзыв не найден', 'danger');
            return;
        }
        
        // Удаляем существующее модальное окно, если оно есть
        const existingModal = document.getElementById('review-modal');
        if (existingModal) {
            const bsModal = bootstrap.Modal.getInstance(existingModal);
            if (bsModal) bsModal.dispose();
            existingModal.remove();
        }
        
        // Создаем модальное окно
        const modalHTML = `
            <div class="modal fade" id="review-modal" tabindex="-1" aria-labelledby="review-modal-label" aria-hidden="true">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title" id="review-modal-label">
                                ${isEdit ? 'Редактировать отзыв' : 'Написать отзыв'}
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body">
                            <form id="review-form">
                                <div class="mb-3">
                                    <label for="organization-select" class="form-label">Организация</label>
                                    <select class="form-select" id="organization-select" required ${isEdit ? 'disabled' : ''}>
                                        <option value="">Выберите организацию</option>
                                        <option value="1" selected>Тестовая организация</option>
                                    </select>
                                    <div class="invalid-feedback">Пожалуйста, выберите организацию</div>
                                </div>
                                
                                <div class="mb-3">
                                    <label for="event-select" class="form-label">Мероприятие (необязательно)</label>
                                    <select class="form-select" id="event-select" ${isEdit ? 'disabled' : ''}>
                                        <option value="">Без привязки к мероприятию</option>
                                        <option value="1">Тестовое мероприятие</option>
                                    </select>
                                </div>
                                
                                <div class="mb-3">
                                    <label class="form-label">Оценка</label>
                                    <div class="rating-input">
                                        <div class="stars">
                                            <i class="${(isEdit && reviewData.rating >= 1) ? 'fas' : 'far'} fa-star" data-rating="1"></i>
                                            <i class="${(isEdit && reviewData.rating >= 2) ? 'fas' : 'far'} fa-star" data-rating="2"></i>
                                            <i class="${(isEdit && reviewData.rating >= 3) ? 'fas' : 'far'} fa-star" data-rating="3"></i>
                                            <i class="${(isEdit && reviewData.rating >= 4) ? 'fas' : 'far'} fa-star" data-rating="4"></i>
                                            <i class="${(isEdit && reviewData.rating >= 5) ? 'fas' : 'far'} fa-star" data-rating="5"></i>
                                        </div>
                                        <input type="hidden" id="rating-input" name="rating" value="${isEdit ? reviewData.rating : ''}" required>
                                        <div class="invalid-feedback">Пожалуйста, поставьте оценку</div>
                                    </div>
                                </div>
                                
                                <div class="mb-3">
                                    <label for="comment-input" class="form-label">Комментарий</label>
                                    <textarea class="form-control" id="comment-input" rows="4" required
                                        placeholder="Поделитесь своим опытом работы с организацией">${isEdit ? reviewData.comment : ''}</textarea>
                                    <div class="invalid-feedback">Пожалуйста, напишите комментарий</div>
                                </div>
                                
                                ${isEdit ? `<input type="hidden" id="review-id" value="${reviewId}">` : ''}
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Отмена</button>
                            <button type="button" class="btn btn-primary" id="submit-review-btn">
                                ${isEdit ? 'Сохранить изменения' : 'Отправить отзыв'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Добавляем модальное окно в DOM
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Инициализируем модальное окно Bootstrap
        const modalEl = document.getElementById('review-modal');
        const modal = new bootstrap.Modal(modalEl);
        modal.show();
        
        // Настраиваем выбор рейтинга звездами
        this.setupRatingStars();
        
        // Обработчик отправки формы
        document.getElementById('submit-review-btn').addEventListener('click', () => {
            if (this.validateReviewForm()) {
                if (isEdit) {
                    this.updateReview(reviewId);
                } else {
                    this.submitNewReview();
                }
            }
        });
    },
    
    // Настройка звездного рейтинга
    setupRatingStars: function() {
        const stars = document.querySelectorAll('.rating-input .stars i');
        const ratingInput = document.getElementById('rating-input');
        
        stars.forEach(star => {
            // Обработчик наведения мыши
            star.addEventListener('mouseover', function() {
                const rating = this.dataset.rating;
                
                stars.forEach(s => {
                    if (s.dataset.rating <= rating) {
                        s.classList.remove('far');
                        s.classList.add('fas');
                    } else {
                        s.classList.remove('fas');
                        s.classList.add('far');
                    }
                });
            });
            
            // Обработчик ухода мыши
            star.addEventListener('mouseout', function() {
                const selectedRating = ratingInput.value;
                
                stars.forEach(s => {
                    if (selectedRating && s.dataset.rating <= selectedRating) {
                        s.classList.remove('far');
                        s.classList.add('fas');
                    } else {
                        s.classList.remove('fas');
                        s.classList.add('far');
                    }
                });
            });
            
            // Обработчик клика
            star.addEventListener('click', function() {
                const rating = this.dataset.rating;
                ratingInput.value = rating;
                
                stars.forEach(s => {
                    if (s.dataset.rating <= rating) {
                        s.classList.remove('far');
                        s.classList.add('fas');
                    } else {
                        s.classList.remove('fas');
                        s.classList.add('far');
                    }
                });
            });
        });
    },
    
    // Валидация формы отзыва
    validateReviewForm: function() {
        let isValid = true;
        
        // Проверка организации
        const organizationSelect = document.getElementById('organization-select');
        if (organizationSelect && !organizationSelect.value) {
            organizationSelect.classList.add('is-invalid');
            isValid = false;
        } else if (organizationSelect) {
            organizationSelect.classList.remove('is-invalid');
        }
        
        // Проверка рейтинга
        const ratingInput = document.getElementById('rating-input');
        if (!ratingInput.value) {
            ratingInput.nextElementSibling.style.display = 'block';
            isValid = false;
        } else {
            ratingInput.nextElementSibling.style.display = 'none';
        }
        
        // Проверка комментария
        const commentInput = document.getElementById('comment-input');
        if (!commentInput.value.trim()) {
            commentInput.classList.add('is-invalid');
            isValid = false;
        } else {
            commentInput.classList.remove('is-invalid');
        }
        
        return isValid;
    },
    
    // Отправка нового отзыва
    submitNewReview: function() {
        console.log('[SimpleReviews] Отправка нового отзыва');
        
        // Получаем данные формы
        const organizationId = document.getElementById('organization-select').value;
        const eventId = document.getElementById('event-select').value || null;
        const rating = parseInt(document.getElementById('rating-input').value);
        const comment = document.getElementById('comment-input').value.trim();
        
        // Данные для отправки
        const reviewData = {
            rating,
            comment,
            eventId: eventId || null
        };
        
        // Получаем модальное окно
        const modalEl = document.getElementById('review-modal');
        const modal = bootstrap.Modal.getInstance(modalEl);
        
        // Блокируем кнопку отправки
        const submitBtn = document.getElementById('submit-review-btn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span> Отправка...';
        
        // Получаем токен авторизации
        const token = localStorage.getItem('authToken');
        
        // Отправляем запрос на создание отзыва через стандартный API
        fetch(`/api/volunteer/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                organizationId: parseInt(organizationId),
                rating,
                comment,
                eventId: eventId ? parseInt(eventId) : null
            })
        })
        .then(response => {
            if (!response.ok) {
                return response.json().then(error => {
                    throw new Error(error.message || `Ошибка сервера: ${response.status}`);
                });
            }
            return response.json();
        })
        .then(data => {
            console.log('[SimpleReviews] Отзыв успешно создан:', data);
            
            // Закрываем модальное окно
            modal.hide();
            
            // Показываем сообщение об успехе
            showAlert('Отзыв успешно отправлен!', 'success');
            
            // Обновляем список отзывов
            this.loadReviews();
        })
        .catch(error => {
            console.error('[SimpleReviews] Ошибка при создании отзыва:', error);
            
            // Показываем сообщение об ошибке
            showAlert(`Не удалось отправить отзыв: ${error.message}`, 'danger');
            
            // Разблокируем кнопку отправки
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Отправить отзыв';
        });
    },
    
    // Обновление существующего отзыва
    updateReview: function(reviewId) {
        console.log('[SimpleReviews] Обновление отзыва:', reviewId);
        
        // Получаем данные формы
        const rating = parseInt(document.getElementById('rating-input').value);
        const comment = document.getElementById('comment-input').value.trim();
        
        // Данные для отправки
        const reviewData = {
            rating,
            comment
        };
        
        // Получаем модальное окно
        const modalEl = document.getElementById('review-modal');
        const modal = bootstrap.Modal.getInstance(modalEl);
        
        // Блокируем кнопку отправки
        const submitBtn = document.getElementById('submit-review-btn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span> Сохранение...';
        
        // Получаем токен авторизации
        const token = localStorage.getItem('authToken');
        
        // Отправляем запрос на обновление отзыва
        fetch(`/api/volunteer/reviews/${reviewId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(reviewData)
        })
        .then(response => {
            if (!response.ok) {
                return response.json().then(error => {
                    throw new Error(error.message || `Ошибка сервера: ${response.status}`);
                });
            }
            return response.json();
        })
        .then(data => {
            console.log('[SimpleReviews] Отзыв успешно обновлен:', data);
            
            // Закрываем модальное окно
            modal.hide();
            
            // Показываем сообщение об успехе
            showAlert('Отзыв успешно обновлен!', 'success');
            
            // Обновляем список отзывов
            this.loadReviews();
        })
        .catch(error => {
            console.error('[SimpleReviews] Ошибка при обновлении отзыва:', error);
            
            // Показываем сообщение об ошибке
            showAlert(`Не удалось обновить отзыв: ${error.message}`, 'danger');
            
            // Разблокируем кнопку отправки
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Сохранить изменения';
        });
    },
    
    // Удаление отзыва
    deleteReview: function(reviewId) {
        console.log('[SimpleReviews] Удаление отзыва:', reviewId);
        
        // Запрашиваем подтверждение у пользователя
        if (!confirm('Вы уверены, что хотите удалить этот отзыв?')) {
            return;
        }
        
        // Получаем токен авторизации
        const token = localStorage.getItem('authToken');
        
        // Отправляем запрос на удаление отзыва
        fetch(`/api/volunteer/reviews/${reviewId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`Ошибка сервера: ${response.status}`);
            }
            
            console.log('[SimpleReviews] Отзыв успешно удален');
            
            // Показываем сообщение об успехе
            showAlert('Отзыв успешно удален!', 'success');
            
            // Обновляем список отзывов
            this.loadReviews();
        })
        .catch(error => {
            console.error('[SimpleReviews] Ошибка при удалении отзыва:', error);
            
            // Показываем сообщение об ошибке
            showAlert(`Не удалось удалить отзыв: ${error.message}`, 'danger');
        });
    },
    
    // Редактирование отзыва
    editReview: function(reviewId) {
        console.log('[SimpleReviews] Редактирование отзыва:', reviewId);
        this.showReviewForm(reviewId);
    },
    
    // Поиск отзыва по ID
    findReviewById: function(reviewId) {
        return this.data.reviews.find(review => review.id == reviewId);
    },
    
    // Функция для экранирования HTML в строках
    escapeHtml: function(str) {
        if (!str) return '';
        
        const htmlEntities = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };
        
        return str.toString().replace(/[&<>"']/g, match => htmlEntities[match]);
    }
};

// Инициализация модуля при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    console.log('[SimpleReviews] DOM загружен, инициализация модуля отзывов');
    SimpleReviews.init();
});