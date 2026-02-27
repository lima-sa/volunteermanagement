/**
 * fixed-reviews.js - Исправленная система отзывов для волонтерской платформы
 * Версия: 1.0
 * 
 * Этот файл содержит исправленную функциональность для работы с отзывами
 * об организациях в личном кабинете волонтера.
 */

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    console.log('[FixedReviews] Инициализация модуля отзывов');
    initReviewSystem();
});

// Основная функция инициализации системы отзывов
function initReviewSystem() {
    // Настраиваем обработчики событий
    setupEventHandlers();
    
    // Загружаем отзывы, если мы на странице отзывов
    const reviewsContainer = document.getElementById('organization-reviews-container');
    if (reviewsContainer) {
        loadWrittenReviews();
    }
}

// Настройка обработчиков событий
function setupEventHandlers() {
    // Кнопка "Написать отзыв"
    document.addEventListener('click', function(e) {
        const writeReviewBtn = e.target.closest('#writeReviewBtn');
        if (writeReviewBtn) {
            e.preventDefault();
            showReviewForm();
        }
    });
    
    // Вкладка отзывов
    const reviewsTab = document.getElementById('reviews-tab-button');
    if (reviewsTab) {
        reviewsTab.addEventListener('click', function() {
            const writtenReviewsTab = document.getElementById('my-written-reviews-tab');
            if (writtenReviewsTab && writtenReviewsTab.classList.contains('active')) {
                loadWrittenReviews();
            }
        });
    }
    
    // Вкладка "Мои отзывы об организациях"
    const writtenReviewsTab = document.getElementById('my-written-reviews-tab');
    if (writtenReviewsTab) {
        writtenReviewsTab.addEventListener('click', loadWrittenReviews);
    }
}

// Загрузка отзывов, написанных волонтером
function loadWrittenReviews() {
    console.log('[FixedReviews] Загрузка написанных отзывов');
    
    const container = document.getElementById('organization-reviews-container');
    if (!container) {
        console.error('[FixedReviews] Контейнер для отзывов не найден');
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
    
    // Проверяем авторизацию
    const token = localStorage.getItem('authToken');
    if (!token) {
        container.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle me-2"></i>
                Необходимо авторизоваться для просмотра отзывов
            </div>
        `;
        return;
    }
    
    // Загружаем отзывы
    fetch('/api/volunteer/reviews/written', {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
    .then(async response => {
        console.log('[FixedReviews] Ответ API:', response.status);
        
        if (!response.ok) {
            throw new Error(`Ошибка сервера: ${response.status}`);
        }
        
        try {
            // Сначала получим текст ответа для диагностики
            const responseText = await response.text();
            
            // Пробуем разобрать JSON
            let reviews = [];
            try {
                if (responseText.trim()) {
                    reviews = JSON.parse(responseText);
                } else {
                    console.log('[FixedReviews] Пустой ответ от сервера');
                }
            } catch (parseError) {
                console.error('[FixedReviews] Ошибка при разборе JSON:', parseError);
                console.log('[FixedReviews] Тело ответа:', responseText.substring(0, 300) + '...');
            }
            
            return reviews;
        } catch (err) {
            console.error('[FixedReviews] Ошибка при чтении ответа:', err);
            return [];
        }
    })
    .then(reviews => {
        console.log('[FixedReviews] Загружены отзывы:', reviews);
        // Убедимся, что мы всегда передаем массив в функцию отображения
        const reviewsArray = Array.isArray(reviews) ? reviews : [];
        displayWrittenReviews(reviewsArray, container);
    })
    .catch(error => {
        console.error('[FixedReviews] Ошибка при загрузке отзывов:', error);
        
        container.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-circle me-2"></i>
                Не удалось загрузить отзывы: ${error.message}
                <button class="btn btn-sm btn-outline-danger mt-2" onclick="loadWrittenReviews()">
                    <i class="fas fa-sync-alt me-1"></i> Повторить
                </button>
            </div>
        `;
    });
}

// Отображение отзывов
function displayWrittenReviews(reviews, container) {
    console.log('[FixedReviews] Отображение отзывов');
    
    // Проверяем, есть ли отзывы
    const reviewsArray = Array.isArray(reviews) ? reviews : [];
    
    // Если отзывов нет, показываем соответствующее сообщение
    if (reviewsArray.length === 0) {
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
    
    // Если отзывы есть, формируем HTML
    let html = `
        <div class="mb-4 text-end">
            <button id="writeReviewBtn" class="btn btn-primary">
                <i class="fas fa-pen me-2"></i> Написать отзыв
            </button>
        </div>
        <div class="reviews-list">
    `;
    
    // Добавляем каждый отзыв
    reviewsArray.forEach(review => {
        const date = new Date(review.created).toLocaleDateString();
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
        
        html += `
            <div class="card mb-3 review-item" data-review-id="${review.id}">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <h5 class="card-title mb-0">${escapeHtml(review.organizationName || 'Организация')}</h5>
                        <span class="review-rating text-warning">${stars}</span>
                    </div>
                    <h6 class="card-subtitle mb-2 text-muted">
                        ${review.eventTitle ? 
                            `Мероприятие: "${escapeHtml(review.eventTitle)}"` : 
                            'Общий отзыв об организации'}
                    </h6>
                    <p class="card-text">${escapeHtml(review.comment || '')}</p>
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
    
    // Настраиваем обработчики кнопок
    container.querySelectorAll('.edit-review-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const reviewId = this.getAttribute('data-review-id');
            editReview(reviewId, reviewsArray);
        });
    });
    
    container.querySelectorAll('.delete-review-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const reviewId = this.getAttribute('data-review-id');
            deleteReview(reviewId);
        });
    });
}

// Показать форму для создания отзыва
function showReviewForm(reviewData = null) {
    console.log('[FixedReviews] Показ формы отзыва', reviewData ? 'для редактирования' : 'для создания');
    
    // Определяем, создаем новый отзыв или редактируем существующий
    const isEdit = reviewData !== null;
    
    // Удаляем существующее модальное окно, если оно есть
    const existingModal = document.getElementById('review-modal');
    if (existingModal) {
        try {
            const bsModal = bootstrap.Modal.getInstance(existingModal);
            if (bsModal) bsModal.dispose();
            existingModal.remove();
        } catch (e) {
            console.warn('[FixedReviews] Ошибка при удалении существующего модального окна:', e);
        }
    }
    
    // Создаем HTML модального окна с загрузчиками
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
                                    <option value="">Загрузка организаций...</option>
                                </select>
                                <div class="invalid-feedback">Пожалуйста, выберите организацию</div>
                            </div>
                            
                            <div class="mb-3">
                                <label for="event-select" class="form-label">Мероприятие (необязательно)</label>
                                <select class="form-select" id="event-select" ${isEdit ? 'disabled' : ''}>
                                    <option value="">Загрузка мероприятий...</option>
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
                                    <input type="hidden" id="rating-input" name="rating" value="${isEdit ? reviewData.rating : '5'}" required>
                                    <div class="invalid-feedback">Пожалуйста, поставьте оценку</div>
                                </div>
                            </div>
                            
                            <div class="mb-3">
                                <label for="comment-input" class="form-label">Комментарий</label>
                                <textarea class="form-control" id="comment-input" rows="4" required
                                    placeholder="Поделитесь своим опытом работы с организацией">${isEdit ? reviewData.comment : ''}</textarea>
                                <div class="invalid-feedback">Пожалуйста, напишите комментарий</div>
                            </div>
                            
                            ${isEdit ? `<input type="hidden" id="review-id" value="${reviewData.id}">` : ''}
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
    let modal;
    try {
        modal = new bootstrap.Modal(document.getElementById('review-modal'));
        
        // Загружаем списки организаций и мероприятий перед отображением модального окна
        Promise.all([
            loadOrganizationsForSelect(),
            loadEventsForSelect()
        ]).then(() => {
            // После загрузки данных показываем модальное окно
            modal.show();
            
            // Если редактируем, устанавливаем значения
            if (isEdit && reviewData) {
                // Устанавливаем значение организации, если можем найти в списке
                const orgSelect = document.getElementById('organization-select');
                if (orgSelect) {
                    Array.from(orgSelect.options).forEach(option => {
                        if (option.value === reviewData.organizationId.toString()) {
                            option.selected = true;
                        }
                    });
                }
                
                // Устанавливаем значение мероприятия, если есть
                if (reviewData.eventId) {
                    const eventSelect = document.getElementById('event-select');
                    if (eventSelect) {
                        Array.from(eventSelect.options).forEach(option => {
                            if (option.value === reviewData.eventId.toString()) {
                                option.selected = true;
                            }
                        });
                    }
                }
            }
        }).catch(err => {
            console.error('[FixedReviews] Ошибка при загрузке данных для формы:', err);
            showAlert('Ошибка при загрузке данных для формы', 'danger');
        });
    } catch (e) {
        console.error('[FixedReviews] Ошибка при инициализации модального окна:', e);
        showAlert('Не удалось открыть форму отзыва', 'danger');
        return;
    }
    
    // Настраиваем звездный рейтинг
    setupRatingStars();
    
    // Обработчик отправки формы
    document.getElementById('submit-review-btn').addEventListener('click', function() {
        if (validateReviewForm()) {
            if (isEdit) {
                updateReview(reviewData.id);
            } else {
                submitReview();
            }
        }
    });
    
    // Когда выбирается организация, обновляем список мероприятий
    document.getElementById('organization-select').addEventListener('change', function() {
        loadEventsForSelect(this.value);
    });
}

// Настройка звездного рейтинга
function setupRatingStars() {
    const stars = document.querySelectorAll('.rating-input .stars i');
    const ratingInput = document.getElementById('rating-input');
    
    // Маркируем звезды при загрузке
    const currentRating = ratingInput.value;
    if (currentRating) {
        stars.forEach(star => {
            if (star.dataset.rating <= currentRating) {
                star.classList.remove('far');
                star.classList.add('fas');
            } else {
                star.classList.remove('fas');
                star.classList.add('far');
            }
        });
    }
    
    // Настраиваем обработчики событий для звезд
    stars.forEach(star => {
        // Ховер - подсветка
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
        
        // Уход мыши - возврат к выбранной оценке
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
        
        // Клик - выбор оценки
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
}

// Валидация формы отзыва
function validateReviewForm() {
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
}

// Отправка нового отзыва
function submitReview() {
    console.log('[FixedReviews] Отправка нового отзыва');
    
    // Получаем данные формы
    const organizationId = document.getElementById('organization-select').value;
    const eventId = document.getElementById('event-select').value || null;
    const rating = parseInt(document.getElementById('rating-input').value);
    const comment = document.getElementById('comment-input').value.trim();
    
    // Проверяем заполненность данных перед отправкой
    if (!organizationId) {
        showAlert('Пожалуйста, выберите организацию', 'warning');
        return;
    }
    
    if (!rating || rating < 1 || rating > 5) {
        showAlert('Пожалуйста, укажите оценку от 1 до 5', 'warning');
        return;
    }
    
    if (!comment || comment.trim().length < 3) {
        showAlert('Пожалуйста, напишите комментарий (минимум 3 символа)', 'warning');
        return;
    }
    
    // Блокируем кнопку отправки
    const submitBtn = document.getElementById('submit-review-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span> Отправка...';
    
    // Получаем модальное окно
    const modalEl = document.getElementById('review-modal');
    const modal = bootstrap.Modal.getInstance(modalEl);
    
    // Получаем токен авторизации
    const token = localStorage.getItem('authToken');
    
    // Формируем данные для отправки
    const reviewData = {
        organizationId: parseInt(organizationId),
        rating: rating,
        comment: comment.trim()
    };
    
    // Добавляем eventId только если он есть и не пустой
    if (eventId && eventId !== 'null' && eventId !== '') {
        reviewData.eventId = parseInt(eventId);
    }
    
    console.log('[FixedReviews] Данные для отправки:', reviewData);
    
    // Отправляем запрос на создание отзыва
    fetch('/api/volunteer/reviews', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(reviewData)
    })
    .then(response => {
        console.log('[FixedReviews] Ответ сервера:', response.status);
        
        // Специальная обработка для конфликта (код 409)
        if (response.status === 409) {
            throw new Error("Вы уже оставили отзыв об этой организации/мероприятии");
        }
        
        if (!response.ok) {
            return response.text().then(text => {
                let errorMessage;
                try {
                    // Пробуем прочитать ответ как JSON
                    const errorJson = JSON.parse(text);
                    errorMessage = errorJson.message || `Ошибка сервера: ${response.status}`;
                } catch (e) {
                    // Если не получилось, используем текст ответа
                    errorMessage = text || `Ошибка сервера: ${response.status}`;
                }
                throw new Error(errorMessage);
            });
        }
        
        return response.text().then(text => {
            try {
                // Пробуем прочитать ответ как JSON
                return JSON.parse(text);
            } catch (e) {
                // Если не получилось, возвращаем объект с флагом успеха
                return { success: true };
            }
        });
    })
    .then(data => {
        console.log('[FixedReviews] Отзыв успешно создан:', data);
        
        // Закрываем модальное окно
        modal.hide();
        
        // Показываем сообщение об успехе
        showAlert('Отзыв успешно отправлен!', 'success');
        
        // Обновляем список отзывов
        setTimeout(loadWrittenReviews, 500);
    })
    .catch(error => {
        console.error('[FixedReviews] Ошибка при создании отзыва:', error);
        
        // Показываем сообщение об ошибке
        showAlert(`Не удалось отправить отзыв: ${error.message}`, 'danger');
        
        // Разблокируем кнопку отправки
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Отправить отзыв';
    });
}

// Обновление существующего отзыва
function updateReview(reviewId) {
    console.log('[FixedReviews] Обновление отзыва:', reviewId);
    
    // Получаем данные формы
    const rating = parseInt(document.getElementById('rating-input').value);
    const comment = document.getElementById('comment-input').value.trim();
    
    // Блокируем кнопку отправки
    const submitBtn = document.getElementById('submit-review-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span> Сохранение...';
    
    // Получаем модальное окно
    const modalEl = document.getElementById('review-modal');
    const modal = bootstrap.Modal.getInstance(modalEl);
    
    // Получаем токен авторизации
    const token = localStorage.getItem('authToken');
    
    // Отправляем запрос на обновление отзыва
    fetch(`/api/volunteer/reviews/${reviewId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            rating: rating,
            comment: comment
        })
    })
    .then(response => {
        console.log('[FixedReviews] Ответ сервера:', response.status);
        
        if (!response.ok) {
            return response.text().then(text => {
                let errorMessage;
                try {
                    // Пробуем прочитать ответ как JSON
                    const errorJson = JSON.parse(text);
                    errorMessage = errorJson.message || `Ошибка сервера: ${response.status}`;
                } catch (e) {
                    // Если не получилось, используем текст ответа
                    errorMessage = text || `Ошибка сервера: ${response.status}`;
                }
                throw new Error(errorMessage);
            });
        }
        
        return response.text().then(text => {
            try {
                // Пробуем прочитать ответ как JSON
                return JSON.parse(text);
            } catch (e) {
                // Если не получилось, возвращаем объект с флагом успеха
                return { success: true };
            }
        });
    })
    .then(data => {
        console.log('[FixedReviews] Отзыв успешно обновлен:', data);
        
        // Закрываем модальное окно
        modal.hide();
        
        // Показываем сообщение об успехе
        showAlert('Отзыв успешно обновлен!', 'success');
        
        // Обновляем список отзывов
        setTimeout(loadWrittenReviews, 500);
    })
    .catch(error => {
        console.error('[FixedReviews] Ошибка при обновлении отзыва:', error);
        
        // Показываем сообщение об ошибке
        showAlert(`Не удалось обновить отзыв: ${error.message}`, 'danger');
        
        // Разблокируем кнопку отправки
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Сохранить изменения';
    });
}

// Загрузка списка организаций для выпадающего списка
async function loadOrganizationsForSelect() {
    console.log('[FixedReviews] Загрузка организаций для выпадающего списка');
    
    const select = document.getElementById('organization-select');
    if (!select) {
        console.error('[FixedReviews] Элемент select для организаций не найден');
        return;
    }
    
    // Очищаем список, оставляя только первый пункт (заглушку)
    select.innerHTML = '<option value="">Загрузка организаций...</option>';
    
    try {
        // Получаем токен авторизации
        const token = localStorage.getItem('authToken');
        
        // Загрузим участия волонтера в мероприятиях
        const participationsResponse = await fetch('/api/volunteer/participations', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!participationsResponse.ok) {
            throw new Error(`Ошибка загрузки участий: ${participationsResponse.status}`);
        }
        
        // Получаем массив участий
        const participations = await participationsResponse.json();
        console.log('[FixedReviews] Загружены участия:', participations);
        
        // Создаем уникальный список организаций из участий
        const organizations = [];
        const orgIds = new Set();
        
        if (Array.isArray(participations) && participations.length > 0) {
            // Сначала соберем все уникальные ID организаций
            for (const participation of participations) {
                const orgId = participation.event?.organizationId || participation.organizationId;
                const orgName = participation.event?.organizationName || participation.organizationName;
                
                if (orgId && !orgIds.has(orgId) && orgName) {
                    orgIds.add(orgId);
                    organizations.push({
                        id: orgId,
                        name: orgName
                    });
                }
            }
        }
        
        // Если не нашли организации через участия, попробуем другие методы
        if (organizations.length === 0) {
            console.log('[FixedReviews] Не найдены организации через участия, пробуем через мероприятия');
            
            // Попробуем получить организации через мероприятия
            const eventsResponse = await fetch('/api/volunteer/events/available?status=approved', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (eventsResponse.ok) {
                const events = await eventsResponse.json();
                
                if (Array.isArray(events) && events.length > 0) {
                    events.forEach(event => {
                        if (event.organizationId && !orgIds.has(event.organizationId)) {
                            orgIds.add(event.organizationId);
                            organizations.push({
                                id: event.organizationId,
                                name: event.organizationName || 'Организация #' + event.organizationId
                            });
                        }
                    });
                }
            }
        }
        
        // Если все равно не нашли организации, добавим тестовую организацию
        if (organizations.length === 0) {
            console.log('[FixedReviews] Организации не найдены, загружаем тестовую организацию');
            
            try {
                const orgResponse = await fetch('/api/organizations/1', {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                
                if (orgResponse.ok) {
                    const organization = await orgResponse.json();
                    organizations.push({
                        id: organization.id, 
                        name: organization.name || 'Организация #1'
                    });
                }
            } catch (orgError) {
                console.error('[FixedReviews] Ошибка при загрузке тестовой организации:', orgError);
            }
        }
        
        // Обновляем список организаций в селекте
        select.innerHTML = '<option value="">Выберите организацию</option>';
        
        if (organizations.length === 0) {
            select.innerHTML = '<option value="">Нет доступных организаций</option>';
        } else {
            organizations.forEach(org => {
                const option = document.createElement('option');
                option.value = org.id;
                option.textContent = org.name;
                select.appendChild(option);
            });
        }
        
    } catch (error) {
        console.error('[FixedReviews] Ошибка при загрузке организаций:', error);
        select.innerHTML = '<option value="">Ошибка загрузки организаций</option>';
        
        // Пробуем загрузить тестовую организацию напрямую
        try {
            const token = localStorage.getItem('authToken');
            const orgResponse = await fetch('/api/organizations/1', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (orgResponse.ok) {
                const organization = await orgResponse.json();
                const testOption = document.createElement('option');
                testOption.value = organization.id;
                testOption.textContent = organization.name || 'Тестовая организация';
                select.appendChild(testOption);
            }
        } catch (orgError) {
            console.error('[FixedReviews] Ошибка при загрузке тестовой организации:', orgError);
        }
    }
    
    // Больше не нужно, так как обработка происходит внутри try блока
}

// Загрузка списка мероприятий для выпадающего списка
async function loadEventsForSelect(organizationId = null) {
    console.log('[FixedReviews] Загрузка мероприятий для выпадающего списка, организация:', organizationId);
    
    const select = document.getElementById('event-select');
    if (!select) {
        console.error('[FixedReviews] Элемент select для мероприятий не найден');
        return;
    }
    
    // Очищаем список
    select.innerHTML = '<option value="">Загрузка мероприятий...</option>';
    
    try {
        // Получаем токен авторизации
        const token = localStorage.getItem('authToken');
        
        // Формируем URL запроса
        const url = organizationId ? 
            `/api/volunteer/participations?organizationId=${organizationId}` : 
            '/api/volunteer/participations';
        
        // Загружаем мероприятия, в которых участвовал волонтер
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            throw new Error(`Ошибка сервера: ${response.status}`);
        }
        
        const participations = await response.json();
        console.log('[FixedReviews] Загружены участия:', participations);
        
        // Проверяем, есть ли участия
        if (!Array.isArray(participations) || participations.length === 0) {
            console.log('[FixedReviews] Не найдены участия в мероприятиях');
            select.innerHTML = '<option value="">Без привязки к мероприятию</option>';
            return;
        }
        
        // Очищаем список для загрузки новых данных
        select.innerHTML = '<option value="">Без привязки к мероприятию</option>';
        
        // Добавляем мероприятия в выпадающий список
        participations.forEach(participation => {
            // Проверяем, подходит ли мероприятие по организации, если указан фильтр
            if (!organizationId || participation.organizationId == organizationId) {
                const option = document.createElement('option');
                option.value = participation.eventId;
                option.textContent = participation.eventTitle;
                select.appendChild(option);
            }
        });
    } catch (error) {
        console.error('[FixedReviews] Ошибка при загрузке мероприятий:', error);
        select.innerHTML = '<option value="">Ошибка загрузки</option>';
        
        // Добавляем тестовое мероприятие для отладки
        const testOption = document.createElement('option');
        testOption.value = '1';
        testOption.textContent = 'Тестовое мероприятие';
        select.appendChild(testOption);
    }
}

// Удаление отзыва
function deleteReview(reviewId) {
    console.log('[FixedReviews] Удаление отзыва:', reviewId);
    
    // Запрашиваем подтверждение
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
        console.log('[FixedReviews] Ответ сервера:', response.status);
        
        if (!response.ok) {
            throw new Error(`Ошибка сервера: ${response.status}`);
        }
        
        // Показываем сообщение об успехе
        showAlert('Отзыв успешно удален!', 'success');
        
        // Обновляем список отзывов
        loadWrittenReviews();
    })
    .catch(error => {
        console.error('[FixedReviews] Ошибка при удалении отзыва:', error);
        
        // Показываем сообщение об ошибке
        showAlert(`Не удалось удалить отзыв: ${error.message}`, 'danger');
    });
}

// Редактирование отзыва
function editReview(reviewId, reviewsArray) {
    console.log('[FixedReviews] Редактирование отзыва:', reviewId);
    
    // Ищем отзыв в массиве
    const review = reviewsArray.find(r => r.id == reviewId);
    
    if (!review) {
        console.error('[FixedReviews] Отзыв не найден');
        showAlert('Отзыв не найден', 'danger');
        return;
    }
    
    // Показываем форму редактирования
    showReviewForm(review);
}

// Экранирование HTML
function escapeHtml(str) {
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