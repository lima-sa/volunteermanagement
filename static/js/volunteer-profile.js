/**
 * volunteer-profile.js - Модуль для работы с профилем волонтера
 * Предоставляет функции для отображения информации о волонтере для организаций
 * и интеграцию с системой отзывов
 * Версия: 1.0
 */

/**
 * Инициализация профиля волонтера
 * @param {number} volunteerId - ID волонтера
 */
async function initVolunteerProfile(volunteerId) {
    try {
        debugLog('Инициализация профиля волонтера:', volunteerId);
        
        // Загружаем данные профиля волонтера
        const volunteerData = await loadVolunteerProfile(volunteerId);
        
        // Загружаем отзывы об этом волонтере
        await loadVolunteerReviews(volunteerId);
        
        // Настраиваем обработчики событий
        setupVolunteerProfileHandlers(volunteerId);
        
        return volunteerData;
    } catch (error) {
        console.error('Ошибка при инициализации профиля волонтера:', error);
        showAlert('Не удалось загрузить профиль волонтера. Пожалуйста, попробуйте позже.', 'danger');
        return null;
    }
}

/**
 * Загрузка данных профиля волонтера
 * @param {number} volunteerId - ID волонтера
 * @returns {Promise<Object>} Данные профиля волонтера
 */
async function loadVolunteerProfile(volunteerId) {
    try {
        // Загружаем данные профиля волонтера
        const volunteerData = await apiRequest(`/api/volunteers/${volunteerId}`);
        
        // Отображаем профиль волонтера
        displayVolunteerProfile(volunteerData);
        
        return volunteerData;
    } catch (error) {
        console.error('Ошибка при загрузке профиля волонтера:', error);
        const profileContainer = document.getElementById('volunteer-profile-container');
        if (profileContainer) {
            profileContainer.innerHTML = `
                <div class="alert alert-danger">
                    Не удалось загрузить профиль волонтера. Пожалуйста, попробуйте позже.
                </div>
            `;
        }
        throw error;
    }
}

/**
 * Отображение профиля волонтера
 * @param {Object} volunteerData - Данные профиля волонтера
 */
function displayVolunteerProfile(volunteerData) {
    const profileContainer = document.getElementById('volunteer-profile-container');
    if (!profileContainer) {
        console.error('Контейнер профиля волонтера не найден');
        return;
    }
    
    // Форматируем дату регистрации
    const registrationDate = new Date(volunteerData.registrationDate || volunteerData.created).toLocaleDateString('ru-RU');
    
    // Форматируем список навыков
    const skills = volunteerData.skills ? volunteerData.skills.split(',').map(skill => 
        `<span class="badge bg-info me-1">${escapeHtml(skill.trim())}</span>`
    ).join(' ') : '<em>Нет указанных навыков</em>';
    
    // Форматируем список интересов
    const interests = volunteerData.interests ? volunteerData.interests.split(',').map(interest => 
        `<span class="badge bg-secondary me-1">${escapeHtml(interest.trim())}</span>`
    ).join(' ') : '<em>Нет указанных интересов</em>';
    
    // Собираем HTML профиля
    profileContainer.innerHTML = `
        <div class="volunteer-profile-card">
            <div class="row">
                <div class="col-md-4">
                    <div class="volunteer-avatar text-center mb-3">
                        <img src="${volunteerData.avatar || '/static/img/default-avatar.png'}" alt="${escapeHtml(volunteerData.firstName)} ${escapeHtml(volunteerData.lastName)}" class="img-fluid rounded-circle" style="max-width: 150px;">
                    </div>
                </div>
                <div class="col-md-8">
                    <h3>${escapeHtml(volunteerData.firstName)} ${escapeHtml(volunteerData.lastName)}</h3>
                    <div class="volunteer-details">
                        <p><i class="fas fa-map-marker-alt text-danger"></i> ${escapeHtml(volunteerData.location || 'Не указано')}</p>
                        <p><i class="fas fa-calendar-alt text-primary"></i> На платформе с ${registrationDate}</p>
                        ${volunteerData.about ? `<p class="volunteer-about">${escapeHtml(volunteerData.about)}</p>` : ''}
                    </div>
                </div>
            </div>
            
            <div class="row mt-4">
                <div class="col-md-6">
                    <div class="volunteer-section">
                        <h4>Навыки</h4>
                        <div class="volunteer-skills">${skills}</div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="volunteer-section">
                        <h4>Интересы</h4>
                        <div class="volunteer-interests">${interests}</div>
                    </div>
                </div>
            </div>
            
            <div class="row mt-4">
                <div class="col-md-12">
                    <div class="volunteer-section">
                        <h4>Статистика</h4>
                        <div class="volunteer-stats d-flex flex-wrap">
                            <div class="stat-item me-4">
                                <span class="stat-value">${volunteerData.eventsParticipated || 0}</span>
                                <span class="stat-label">мероприятий</span>
                            </div>
                            <div class="stat-item me-4">
                                <span class="stat-value">${volunteerData.hoursVolunteered || 0}</span>
                                <span class="stat-label">часов</span>
                            </div>
                            <div class="stat-item me-4">
                                <span class="stat-value">${volunteerData.averageRating ? volunteerData.averageRating.toFixed(1) : '-'}</span>
                                <span class="stat-label">рейтинг</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value">${volunteerData.reviewsCount || 0}</span>
                                <span class="stat-label">отзывов</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="row mt-4">
                <div class="col-md-12 text-end">
                    <button id="write-review-btn" class="btn btn-primary" data-volunteer-id="${volunteerData.id}">
                        <i class="fas fa-star"></i> Написать отзыв
                    </button>
                    <button id="contact-volunteer-btn" class="btn btn-outline-primary" data-volunteer-id="${volunteerData.id}">
                        <i class="fas fa-envelope"></i> Связаться
                    </button>
                </div>
            </div>
        </div>
    `;
}

/**
 * Загрузка отзывов о волонтере
 * @param {number} volunteerId - ID волонтера
 */
async function loadVolunteerReviews(volunteerId) {
    try {
        const reviewsContainer = document.getElementById('volunteer-reviews-container');
        if (!reviewsContainer) {
            console.error('Контейнер отзывов о волонтере не найден');
            return;
        }
        
        // Показываем спиннер
        reviewsContainer.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка отзывов...</span>
                </div>
            </div>
        `;
        
        // Загружаем отзывы
        const reviews = await apiRequest(`/api/volunteers/${volunteerId}/reviews`);
        
        // Отображаем отзывы
        displayVolunteerReviews(reviews, reviewsContainer);
    } catch (error) {
        console.error('Ошибка при загрузке отзывов о волонтере:', error);
        const reviewsContainer = document.getElementById('volunteer-reviews-container');
        if (reviewsContainer) {
            reviewsContainer.innerHTML = `
                <div class="alert alert-danger">
                    Не удалось загрузить отзывы о волонтере. Пожалуйста, попробуйте позже.
                </div>
            `;
        }
    }
}

/**
 * Отображение отзывов о волонтере
 * @param {Array} reviews - Массив отзывов
 * @param {HTMLElement} container - Контейнер для отображения
 */
function displayVolunteerReviews(reviews, container) {
    if (!reviews || reviews.length === 0) {
        container.innerHTML = `
            <div class="alert alert-info">
                У этого волонтера пока нет отзывов.
            </div>
        `;
        return;
    }
    
    // Рассчитываем средний рейтинг
    const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
    const averageRating = totalRating / reviews.length;
    
    // Собираем HTML отзывов
    let html = `
        <div class="volunteer-reviews-header d-flex justify-content-between align-items-center mb-4">
            <div class="d-flex align-items-center">
                <div class="average-rating me-3">
                    <span class="rating-value">${averageRating.toFixed(1)}</span>
                </div>
                <div class="stars">
                    ${generateStarsHtml(averageRating)}
                </div>
            </div>
            <div class="reviews-count">
                <span>${reviews.length} ${formatReviewsCountLabel(reviews.length)}</span>
            </div>
        </div>
        
        <div class="volunteer-reviews-list">
    `;
    
    // Добавляем отзывы
    reviews.forEach(review => {
        const date = new Date(review.created).toLocaleDateString('ru-RU', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        html += `
            <div class="review-item">
                <div class="review-header">
                    <div class="reviewer-info">
                        <span class="organization-name">${escapeHtml(review.organizationName || 'Организация')}</span>
                        ${review.eventTitle ? 
                            `<span class="review-event">Мероприятие: "${escapeHtml(review.eventTitle)}"</span>` : ''}
                    </div>
                    <div class="review-rating">
                        ${generateStarsHtml(review.rating)}
                    </div>
                </div>
                <div class="review-date">${date}</div>
                <div class="review-content">${escapeHtml(review.comment)}</div>
            </div>
        `;
    });
    
    html += '</div>';
    container.innerHTML = html;
}

/**
 * Настройка обработчиков событий профиля волонтера
 * @param {number} volunteerId - ID волонтера
 */
function setupVolunteerProfileHandlers(volunteerId) {
    // Обработчик кнопки "Написать отзыв"
    const writeReviewBtn = document.getElementById('write-review-btn');
    if (writeReviewBtn) {
        writeReviewBtn.addEventListener('click', () => {
            showVolunteerReviewModal(volunteerId);
        });
    }
    
    // Обработчик кнопки "Связаться"
    const contactVolunteerBtn = document.getElementById('contact-volunteer-btn');
    if (contactVolunteerBtn) {
        contactVolunteerBtn.addEventListener('click', () => {
            createChatWithVolunteer(volunteerId);
        });
    }
}

/**
 * Показ модального окна для написания отзыва о волонтере
 * @param {number} volunteerId - ID волонтера
 */
function showVolunteerReviewModal(volunteerId) {
    // Проверяем, есть ли уже модальное окно на странице
    let reviewModal = document.getElementById('write-volunteer-review-modal');
    
    if (!reviewModal) {
        // Создаем модальное окно, если его еще нет
        const modalHtml = `
            <div class="modal fade" id="write-volunteer-review-modal" tabindex="-1" aria-labelledby="reviewModalLabel" aria-hidden="true">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title" id="reviewModalLabel">Написать отзыв о волонтере</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body">
                            <form id="volunteer-review-form">
                                <input type="hidden" id="volunteer-id-input" value="${volunteerId}">
                                
                                <div class="mb-3">
                                    <label for="event-select" class="form-label">Мероприятие</label>
                                    <select class="form-select" id="event-select" required>
                                        <option value="">-- Выберите мероприятие --</option>
                                    </select>
                                    <div class="form-text">Выберите мероприятие, в котором участвовал волонтер</div>
                                </div>
                                
                                <div class="mb-3">
                                    <label class="form-label">Оценка</label>
                                    <div class="rating-input">
                                        <div class="stars">
                                            <i class="far fa-star" data-rating="1"></i>
                                            <i class="far fa-star" data-rating="2"></i>
                                            <i class="far fa-star" data-rating="3"></i>
                                            <i class="far fa-star" data-rating="4"></i>
                                            <i class="far fa-star" data-rating="5"></i>
                                        </div>
                                        <input type="hidden" id="rating-input" name="rating" required>
                                        <div class="invalid-feedback">Пожалуйста, поставьте оценку</div>
                                    </div>
                                </div>
                                
                                <div class="mb-3">
                                    <label for="comment-input" class="form-label">Комментарий</label>
                                    <textarea class="form-control" id="comment-input" rows="4" required placeholder="Опишите опыт работы с этим волонтером..."></textarea>
                                    <div class="invalid-feedback">Пожалуйста, напишите комментарий</div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Отмена</button>
                            <button type="button" class="btn btn-primary" id="submit-volunteer-review-btn">Отправить отзыв</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Добавляем модальное окно на страницу
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer);
        
        // Получаем ссылку на модальное окно
        reviewModal = document.getElementById('write-volunteer-review-modal');
    }
    
    // Сбрасываем форму
    const form = document.getElementById('volunteer-review-form');
    if (form) {
        form.reset();
    }
    
    // Загружаем список мероприятий с участием волонтера
    loadVolunteerEvents(volunteerId);
    
    // Настраиваем выбор оценки
    setupReviewRatingInput();
    
    // Настраиваем обработчик отправки формы
    setupReviewSubmitHandler(volunteerId);
    
    // Показываем модальное окно
    const modal = new bootstrap.Modal(reviewModal);
    modal.show();
}

/**
 * Загрузка списка мероприятий с участием волонтера
 * @param {number} volunteerId - ID волонтера
 */
async function loadVolunteerEvents(volunteerId) {
    try {
        const eventSelect = document.getElementById('event-select');
        if (!eventSelect) return;
        
        // Очищаем список
        eventSelect.innerHTML = '<option value="">-- Загрузка мероприятий... --</option>';
        
        // Загружаем мероприятия, в которых участвовал волонтер в нашей организации
        const events = await apiRequest(`/api/organization/volunteers/${volunteerId}/events`);
        
        // Обновляем список
        eventSelect.innerHTML = '<option value="">-- Выберите мероприятие --</option>';
        
        if (events && events.length > 0) {
            events.forEach(event => {
                const option = document.createElement('option');
                option.value = event.id;
                option.textContent = event.title;
                eventSelect.appendChild(option);
            });
        } else {
            const option = document.createElement('option');
            option.disabled = true;
            option.textContent = 'Нет доступных мероприятий с этим волонтером';
            eventSelect.appendChild(option);
        }
    } catch (error) {
        console.error('Ошибка при загрузке мероприятий:', error);
        const eventSelect = document.getElementById('event-select');
        if (eventSelect) {
            eventSelect.innerHTML = '<option value="">-- Ошибка загрузки мероприятий --</option>';
        }
    }
}

/**
 * Настройка интерактивного выбора оценки звездами
 */
function setupReviewRatingInput() {
    const stars = document.querySelectorAll('.rating-input .stars i');
    const ratingInput = document.getElementById('rating-input');
    
    stars.forEach(star => {
        star.addEventListener('mouseover', function() {
            const rating = this.dataset.rating;
            
            // Подсветка звезд при наведении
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
        
        star.addEventListener('mouseout', function() {
            // Возвращаем исходный вид при убирании курсора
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
        
        star.addEventListener('click', function() {
            const rating = this.dataset.rating;
            ratingInput.value = rating;
            
            // Устанавливаем выбранные звезды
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

/**
 * Настройка обработчика отправки отзыва
 * @param {number} volunteerId - ID волонтера
 */
function setupReviewSubmitHandler(volunteerId) {
    const submitBtn = document.getElementById('submit-volunteer-review-btn');
    if (!submitBtn) return;
    
    submitBtn.addEventListener('click', async () => {
        // Проверяем валидность формы
        const eventSelect = document.getElementById('event-select');
        const ratingInput = document.getElementById('rating-input');
        const commentInput = document.getElementById('comment-input');
        
        let isValid = true;
        
        if (!eventSelect.value) {
            eventSelect.classList.add('is-invalid');
            isValid = false;
        } else {
            eventSelect.classList.remove('is-invalid');
        }
        
        if (!ratingInput.value) {
            ratingInput.nextElementSibling.style.display = 'block';
            isValid = false;
        } else {
            ratingInput.nextElementSibling.style.display = 'none';
        }
        
        if (!commentInput.value.trim()) {
            commentInput.classList.add('is-invalid');
            isValid = false;
        } else {
            commentInput.classList.remove('is-invalid');
        }
        
        if (!isValid) return;
        
        // Отправляем отзыв
        try {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Отправка...';
            
            const reviewData = {
                volunteerId: volunteerId,
                eventId: parseInt(eventSelect.value),
                rating: parseInt(ratingInput.value),
                comment: commentInput.value.trim()
            };
            
            const response = await apiRequest('/api/organization/volunteers/reviews', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(reviewData)
            });
            
            // Закрываем модальное окно
            const modal = bootstrap.Modal.getInstance(document.getElementById('write-volunteer-review-modal'));
            modal.hide();
            
            // Показываем сообщение об успехе
            showAlert('Отзыв успешно отправлен', 'success');
            
            // Обновляем список отзывов
            await loadVolunteerReviews(volunteerId);
        } catch (error) {
            console.error('Ошибка при отправке отзыва:', error);
            showAlert('Не удалось отправить отзыв: ' + (error.message || 'Неизвестная ошибка'), 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Отправить отзыв';
        }
    });
}

/**
 * Создание чата с волонтером
 * @param {number} volunteerId - ID волонтера
 */
async function createChatWithVolunteer(volunteerId) {
    try {
        // Проверяем, есть ли уже чат с этим волонтером
        const chatRooms = await apiRequest('/api/organization/chat-rooms');
        
        let existingChat = chatRooms.find(chat => {
            return chat.participants.some(participant => {
                return participant.userType === 'volunteer' && participant.userId === volunteerId;
            });
        });
        
        if (existingChat) {
            // Если чат уже существует, перенаправляем на него
            window.location.href = `/organization?tab=chats&chatId=${existingChat.id}`;
            return;
        }
        
        // Если чата нет, создаем новый
        const response = await apiRequest('/api/chat-rooms', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                volunteerId: volunteerId,
                message: 'Здравствуйте! Хотел бы обсудить с вами возможное сотрудничество.'
            })
        });
        
        // Перенаправляем на новый чат
        window.location.href = `/organization?tab=chats&chatId=${response.id}`;
    } catch (error) {
        console.error('Ошибка при создании чата с волонтером:', error);
        showAlert('Не удалось создать чат с волонтером: ' + (error.message || 'Неизвестная ошибка'), 'danger');
    }
}

/**
 * Генерирует HTML-код звездочек рейтинга
 * @param {number} rating - Рейтинг (от 1 до 5)
 * @returns {string} HTML-код звездочек
 */
function generateStarsHtml(rating) {
    let starsHtml = '';
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5;
    
    // Полные звезды
    for (let i = 0; i < fullStars; i++) {
        starsHtml += '<i class="fas fa-star"></i>';
    }
    
    // Половина звезды
    if (halfStar) {
        starsHtml += '<i class="fas fa-star-half-alt"></i>';
    }
    
    // Пустые звезды
    const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
    for (let i = 0; i < emptyStars; i++) {
        starsHtml += '<i class="far fa-star"></i>';
    }
    
    return starsHtml;
}

/**
 * Форматирует подпись для количества отзывов
 * @param {number} count - Количество отзывов
 * @returns {string} Отформатированная подпись
 */
function formatReviewsCountLabel(count) {
    if (count === 0) {
        return 'отзывов';
    }
    
    if (count % 10 === 1 && count % 100 !== 11) {
        return 'отзыв';
    }
    
    if ([2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100)) {
        return 'отзыва';
    }
    
    return 'отзывов';
}