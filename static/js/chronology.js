/**
 * chronology.js - Модуль хронологии мероприятий для волонтерской платформы
 * Работа с фактическими данными по проведенным мероприятиям,
 * отметка посещаемости волонтеров и написание отзывов о них
 */

// Состояние приложения
let completedEvents = []; // Список завершенных мероприятий
let currentEvent = null; // Текущее выбранное мероприятие
let currentChronology = null; // Текущая хронология
let eventParticipants = []; // Участники выбранного мероприятия

/**
 * Инициализация модуля хронологии
 */
function initChronology() {
    console.log('Initializing chronology module');
    
    // Делаем функцию showChronologyForm доступной глобально
    window.showChronologyForm = showChronologyForm;
    console.log('Exported showChronologyForm to global scope');
    
    // Загружаем одобренные мероприятия
    loadApprovedEvents();
    
    // Настраиваем обработчики событий
    setupChronologyEventHandlers();
}

/**
 * Настройка обработчиков событий для хронологии
 */
function setupChronologyEventHandlers() {
    // Обработчик отмены формы хронологии
    document.getElementById('chronology-cancel-btn').addEventListener('click', () => {
        document.getElementById('chronology-form-container').style.display = 'none';
    });
    
    // Обработчик отправки формы хронологии
    document.getElementById('chronology-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        try {
            debugLog('Сохранение хронологии...');
            const savedChronology = await saveChronology();
            debugLog('Хронология успешно сохранена:', savedChronology);
            
            // Если мы успешно сохранили хронологию, обновляем текущую хронологию
            if (savedChronology && savedChronology.id) {
                debugLog('Обновляем текущие данные и интерфейс после сохранения');
                currentChronology = savedChronology;
                
                // Обновляем ID хронологии в скрытом поле формы
                const chronologyIdField = document.getElementById('chronology-id');
                if (chronologyIdField) {
                    chronologyIdField.value = savedChronology.id;
                }
                
                // ВАЖНО: После сохранения перезагружаем данные о хронологии и участниках заново
                // для обновления UI с актуальными данными о посещаемости
                debugLog('Перезагружаем данные о хронологии и участниках после сохранения');
                const eventId = parseInt(document.getElementById('chronology-event-id').value);
                
                // Загружаем обновленную информацию из сервера
                await loadChronologyEventParticipants(eventId);
                
                // Перерисовываем список волонтеров с обновленными данными о посещаемости
                displayChronologyVolunteersList();
                
                // Обновляем флаг hasChronology в списке мероприятий, если мы находимся на странице организации
                if (typeof organizationEvents !== 'undefined' && organizationEvents) {
                    const eventInList = organizationEvents.find(e => e.id === currentEvent.id);
                    if (eventInList) {
                        eventInList.hasChronology = true;
                        // Обновляем отображение кнопки в списке мероприятий
                        const chronologyBtn = document.querySelector(`.view-chronology[data-id="${currentEvent.id}"]`);
                        if (chronologyBtn) {
                            chronologyBtn.classList.remove('btn-outline-success');
                            chronologyBtn.classList.add('btn-success');
                            chronologyBtn.innerHTML = '<i class="fas fa-history"></i> Просмотр хронологии';
                        }
                    }
                }
            }
            
            // НЕ скрываем форму, чтобы можно было оставить отзывы волонтерам
            // Только меняем надпись на кнопке
            let submitBtn = document.getElementById('chronology-submit-btn');
            if (submitBtn) {
                submitBtn.textContent = 'Обновить хронологию';
                submitBtn.classList.remove('btn-primary');
                submitBtn.classList.add('btn-success');
            }
            
            // Добавляем небольшое уведомление в форму
            const alertDiv = document.createElement('div');
            alertDiv.className = 'alert alert-success mt-3';
            alertDiv.innerHTML = `
                <i class="fas fa-check-circle"></i> Хронология сохранена. 
                Теперь вы можете отметить присутствие волонтеров и оставить им отзывы.
            `;
            
            // Находим куда вставить это уведомление
            const formElement = document.getElementById('chronology-form');
            if (formElement) {
                // Ищем ближайший родительский элемент .card-body
                const cardBody = formElement.closest('.card-body');
                if (cardBody) {
                    cardBody.appendChild(alertDiv);
                } else {
                    // Вставляем в начало формы, если не нашли .card-body
                    formElement.prepend(alertDiv);
                }
            }
            
            // Также обновляем список мероприятий, но не скрываем форму
            loadApprovedEvents();
            
            showAlert('Хронология мероприятия успешно сохранена', 'success');
        } catch (error) {
            console.error('Error saving chronology:', error);
            showAlert('Не удалось сохранить хронологию: ' + error.message, 'danger');
        }
    });
    
    // Добавляем обработчик кнопки отправки отзыва
    document.getElementById('submit-review-btn').addEventListener('click', async (e) => {
        // Предотвращаем стандартное поведение кнопки
        e.preventDefault();
        
        try {
            console.log('Отправка отзыва о волонтере из хронологии...');
            
            // Используем функцию submitChronologyVolunteerReview для отправки отзыва
            const response = await submitChronologyVolunteerReview();
            console.log('Отзыв успешно отправлен:', response);
            
            // Закрываем модальное окно и обновляем список участников
            const reviewModal = document.getElementById('review-modal');
            if (reviewModal) {
                const modal = bootstrap.Modal.getInstance(reviewModal);
                if (modal) {
                    modal.hide();
                } else {
                    console.warn('Could not get modal instance');
                    reviewModal.style.display = 'none';
                }
            }
            
            if (currentEvent && currentEvent.id) {
                await loadChronologyEventParticipants(currentEvent.id);
                displayChronologyVolunteersList();
            }
            
            showAlert('Отзыв о волонтере успешно отправлен', 'success');
        } catch (error) {
            console.error('Error submitting volunteer review:', error);
            showAlert('Не удалось отправить отзыв: ' + error.message, 'danger');
        }
    });
}

/**
 * Загрузка одобренных мероприятий из API
 */
async function loadApprovedEvents() {
    try {
        console.log('Загрузка одобренных мероприятий');
        const response = await apiRequest('/api/organization/events?status=approved');
        completedEvents = response || [];
        
        // Проверяем наличие хронологии для каждого мероприятия
        for (const event of completedEvents) {
            try {
                const chronology = await apiRequest(`/api/organization/events/${event.id}/chronology`);
                event.hasChronology = !!chronology && chronology.id;
                console.log(`Мероприятие ${event.id}: ${event.title}, хронология ${event.hasChronology ? 'есть' : 'отсутствует'}`);
            } catch (error) {
                event.hasChronology = false;
                console.log(`Ошибка при проверке хронологии для мероприятия ${event.id}:`, error.message);
            }
        }
        
        displayCompletedEvents();
    } catch (error) {
        console.error('Error loading approved events:', error);
        showAlert('Не удалось загрузить мероприятия', 'danger');
    }
}

/**
 * Отображение списка завершенных мероприятий
 */
function displayCompletedEvents() {
    const eventsContainer = document.getElementById('completed-events-list');
    
    if (!completedEvents || completedEvents.length === 0) {
        eventsContainer.innerHTML = '<div class="alert alert-info">Нет завершенных мероприятий.</div>';
        return;
    }
    
    // Сортируем по дате начала (от новых к старым)
    completedEvents.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
    
    let html = '<div class="list-group">';
    
    completedEvents.forEach(event => {
        const startDate = formatDate(event.startDate);
        const hasChronology = !!event.hasChronology; // Используем флаг, который мы установили при проверке
        
        html += `
            <div class="list-group-item list-group-item-action d-flex justify-content-between align-items-center">
                <div>
                    <h5 class="mb-1">${escapeHtml(event.title)}</h5>
                    <p class="mb-1">Дата: ${startDate}</p>
                    <p class="mb-1">Место: ${escapeHtml(event.location)}</p>
                    <small>${hasChronology ? 
                        '<span class="badge bg-success">Хронология заполнена</span>' : 
                        '<span class="badge bg-warning text-dark">Хронология не заполнена</span>'}</small>
                </div>
                <div>
                    <button class="btn ${hasChronology ? 'btn-success' : 'btn-primary'} btn-sm add-chronology-btn" 
                        data-event-id="${event.id}" 
                        data-event-title="${escapeHtml(event.title)}">
                        <i class="fas fa-${hasChronology ? 'edit' : 'plus-circle'}"></i> ${hasChronology ? 'Редактировать' : 'Добавить хронологию'}
                    </button>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    eventsContainer.innerHTML = html;
    
    // Добавляем обработчики кнопок
    document.querySelectorAll('.add-chronology-btn').forEach(button => {
        button.addEventListener('click', async function() {
            const eventId = parseInt(this.getAttribute('data-event-id'));
            const eventTitle = this.getAttribute('data-event-title');
            
            await showChronologyForm(eventId, eventTitle);
        });
    });
}

/**
 * Показ формы для добавления/редактирования хронологии мероприятия
 * @param {number} eventId - ID мероприятия
 * @param {string} eventTitle - Название мероприятия
 */
async function showChronologyForm(eventId, eventTitle) {
    console.log('Show chronology form for event:', { id: eventId, title: eventTitle });
    
    // Ensure eventId is a number
    eventId = parseInt(eventId);
    
    // Показать контейнер с формой
    const formContainer = document.getElementById('chronology-form-container');
    if (!formContainer) {
        console.error('Chronology form container not found!');
        showAlert('Ошибка: контейнер формы хронологии не найден', 'danger');
        return;
    }
    formContainer.style.display = 'block';
    
    // Прокрутить к форме
    formContainer.scrollIntoView({ behavior: 'smooth' });
    
    // Найти мероприятие
    if (completedEvents && completedEvents.length > 0) {
        currentEvent = completedEvents.find(e => parseInt(e.id) === eventId);
    }
    
    // If not found in completedEvents or completedEvents is not loaded, create a temporary event object
    if (!currentEvent) {
        console.log('Event not found in completedEvents array, creating temporary object');
        currentEvent = { 
            id: eventId,
            title: eventTitle || 'Мероприятие #' + eventId
        };
    }
    
    console.log('Current event:', currentEvent);
    
    try {
        // Загружаем существующую хронологию, если есть
        const chronology = await loadChronologyByEventId(eventId);
        currentChronology = chronology;
        
        console.log('=== ВАЖНО: Загружаем участников мероприятия ===');
        // Загружаем участников мероприятия
        await loadChronologyEventParticipants(eventId);
        console.log('=== ВАЖНО: Участники загружены ===');
        
        // Заполняем форму данными
        document.getElementById('chronology-form-title').textContent = 
            `Хронология мероприятия: ${eventTitle}`;
        
        document.getElementById('chronology-event-id').value = eventId;
        
        const today = getTodayFormatted();
        
        if (chronology && chronology.id) {
            // Заполняем форму существующими данными
            document.getElementById('chronology-id').value = chronology.id;
            
            const startDate = chronology.actualStartDate ? 
                formatDateForInput(chronology.actualStartDate) : today;
                
            const endDate = chronology.actualEndDate ? 
                formatDateForInput(chronology.actualEndDate) : today;
                
            const startTime = chronology.actualStartTime ? 
                formatTimeForInput(chronology.actualStartTime) : '09:00';
                
            const endTime = chronology.actualEndTime ? 
                formatTimeForInput(chronology.actualEndTime) : '18:00';
            
            document.getElementById('chronology-actual-start-date').value = startDate;
            document.getElementById('chronology-actual-end-date').value = endDate;
            document.getElementById('chronology-actual-start-time').value = startTime;
            document.getElementById('chronology-actual-end-time').value = endTime;
            document.getElementById('chronology-actual-volunteers-count').value = 
                chronology.actualVolunteersCount || 0;
            document.getElementById('chronology-status').value = chronology.status || 'completed';
            document.getElementById('chronology-notes').value = chronology.notes || '';
        } else {
            // Заполняем форму данными по умолчанию
            document.getElementById('chronology-id').value = '';
            
            // Используем планируемую дату мероприятия или сегодня
            const defaultStartDate = currentEvent.startDate ? 
                formatDateForInput(currentEvent.startDate) : today;
                
            const defaultEndDate = currentEvent.endDate ? 
                formatDateForInput(currentEvent.endDate) : today;
            
            document.getElementById('chronology-actual-start-date').value = defaultStartDate;
            document.getElementById('chronology-actual-end-date').value = defaultEndDate;
            document.getElementById('chronology-actual-start-time').value = '09:00';
            document.getElementById('chronology-actual-end-time').value = '18:00';
            document.getElementById('chronology-actual-volunteers-count').value = 0;
            document.getElementById('chronology-status').value = 'completed';
            document.getElementById('chronology-notes').value = '';
        }
        
        // Отображаем список волонтеров, участвовавших в мероприятии
        displayChronologyVolunteersList();
        
        // Показываем форму
        document.getElementById('chronology-form-container').style.display = 'block';
        
        // Прокручиваем к форме
        document.getElementById('chronology-form-container').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('Error showing chronology form:', error);
        showAlert('Не удалось загрузить данные хронологии', 'danger');
    }
}

/**
 * Отображение списка волонтеров для отметки присутствия
 */
function displayChronologyVolunteersList() {
    console.log('=== DEBUG: displayChronologyVolunteersList начал выполнение ===');
    
    const volunteersContainer = document.getElementById('chronology-volunteers-list');
    if (!volunteersContainer) {
        console.error('=== ERROR: Element with ID chronology-volunteers-list not found! ===');
        return;
    }
    
    console.log('Displaying chronology volunteers list. eventParticipants:', eventParticipants);
    
    // Добавляем подробную отладочную информацию
    const debugInfo = typeof eventParticipants === 'object' ? 
        `Type: ${Array.isArray(eventParticipants) ? 'Array' : 'Object'}, Length: ${Array.isArray(eventParticipants) ? eventParticipants.length : 'N/A'}, Keys: ${Object.keys(eventParticipants || {})}` :
        `Type: ${typeof eventParticipants}`;
    console.log('Debug info for eventParticipants:', debugInfo);
    
    if (!eventParticipants || eventParticipants.length === 0) {
        console.warn('No event participants to display');
        volunteersContainer.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle me-2"></i> Нет заявок от волонтеров на это мероприятие.
            </div>
        `;
        return;
    }
    
    console.log('Event participants to display:', eventParticipants);
    
    // Формируем html со списком волонтеров и чекбоксами
    let html = '<div class="table-responsive"><table class="table table-hover">';
    html += `
        <thead>
            <tr>
                <th>Присутствовал</th>
                <th>Имя волонтера</th>
                <th>Отзыв</th>
            </tr>
        </thead>
        <tbody>
    `;
    
    eventParticipants.forEach(participant => {
        const volunteerName = participant.volunteerName || participant.volunteerUsername || 'Волонтер';
        const isChecked = participant.attended ? 'checked' : '';
        
        html += `
            <tr>
                <td>
                    <div class="form-check">
                        <input class="form-check-input volunteer-attended-checkbox" type="checkbox" 
                            value="${participant.volunteerId}" id="volunteer-${participant.volunteerId}" ${isChecked}>
                    </div>
                </td>
                <td>${escapeHtml(volunteerName)}</td>
                <td>
                    ${participant.hasReview ? 
                        '<span class="badge bg-success">Отзыв оставлен</span>' : 
                        `<button class="btn btn-outline-primary btn-sm review-volunteer-btn" 
                            data-volunteer-id="${participant.volunteerId}" 
                            data-volunteer-name="${escapeHtml(volunteerName)}">
                            Оставить отзыв
                        </button>`
                    }
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table></div>';
    volunteersContainer.innerHTML = html;
    
    // Добавляем обработчики кнопок отзывов
    document.querySelectorAll('.review-volunteer-btn').forEach(button => {
        button.addEventListener('click', function() {
            const volunteerId = parseInt(this.getAttribute('data-volunteer-id'));
            const volunteerName = this.getAttribute('data-volunteer-name');
            
            showReviewVolunteerModal(volunteerId, volunteerName);
        });
    });
}

/**
 * Показ модального окна для добавления отзыва о волонтере
 * @param {number} volunteerId - ID волонтера
 * @param {string} volunteerName - Имя волонтера
 */
function showReviewVolunteerModal(volunteerId, volunteerName) {
    console.log(`Показываем модальное окно для волонтера: ${volunteerName} (ID: ${volunteerId}) и мероприятия ID: ${currentEvent ? currentEvent.id : 'undefined'}`);
    
    if (!volunteerId) {
        console.error('showReviewVolunteerModal вызван без указания ID волонтера');
        showAlert('Ошибка: волонтер не выбран', 'danger');
        return;
    }
    
    if (!currentEvent || !currentEvent.id) {
        console.error('showReviewVolunteerModal вызван без выбора текущего мероприятия');
        showAlert('Ошибка: мероприятие не выбрано', 'danger');
        return;
    }
    
    // Проверяем наличие всех необходимых элементов формы
    const volunteerIdField = document.getElementById('review-volunteer-id');
    const eventIdField = document.getElementById('review-event-id');
    const volunteerNameField = document.getElementById('review-volunteer-name');
    const ratingSelect = document.getElementById('review-rating');
    const commentField = document.getElementById('review-comment');
    
    if (!volunteerIdField || !eventIdField || !volunteerNameField || !ratingSelect || !commentField) {
        console.error('Некоторые элементы формы отзыва не найдены в DOM:', {
            volunteerIdField: !!volunteerIdField,
            eventIdField: !!eventIdField,
            volunteerNameField: !!volunteerNameField,
            ratingSelect: !!ratingSelect,
            commentField: !!commentField
        });
        showAlert('Ошибка: форма отзыва не может быть загружена', 'danger');
        return;
    }
    
    // Заполняем данные
    volunteerIdField.value = volunteerId;
    eventIdField.value = currentEvent.id;
    volunteerNameField.textContent = volunteerName;
    
    // Явно задаем рейтинг
    ratingSelect.value = '5'; // Выбираем конкретное значение 5
    
    // Проверяем, что значение действительно установлено
    if (ratingSelect.value !== '5') {
        console.warn('Не удалось установить значение рейтинга по умолчанию');
        
        // Пробуем установить через опции и selectedIndex
        if (ratingSelect.options && ratingSelect.options.length > 1) {
            // Ищем опцию со значением 5
            for (let i = 0; i < ratingSelect.options.length; i++) {
                if (ratingSelect.options[i].value === '5') {
                    ratingSelect.selectedIndex = i;
                    break;
                }
            }
        }
    }
    
    // Очищаем комментарий
    commentField.value = '';
    
    // Выводим результат заполнения
    console.log('Заполненные поля формы отзыва:', {
        'volunteerId': volunteerIdField.value,
        'eventId': eventIdField.value,
        'volunteerName': volunteerNameField.textContent,
        'rating': ratingSelect.value,
        'selectedIndex': ratingSelect.selectedIndex,
        'comment': commentField.value
    });
    
    // Показываем модальное окно
    const reviewModal = document.getElementById('review-modal');
    if (reviewModal) {
        const modal = new bootstrap.Modal(reviewModal);
        modal.show();
    } else {
        console.error('Модальное окно review-modal не найдено в DOM');
        showAlert('Ошибка: модальное окно отзыва не может быть отображено', 'danger');
    }
}

/**
 * Загрузка хронологии мероприятия по ID мероприятия
 * @param {number} eventId - ID мероприятия
 * @returns {Promise<Object>} - Объект хронологии или null
 */
async function loadChronologyByEventId(eventId) {
    debugLog(`Загрузка хронологии мероприятия ID: ${eventId}`);
    try {
        const response = await apiRequest(`/api/organization/events/${eventId}/chronology`);
        
        // Добавляем подробный лог полученной хронологии
        debugLog('Получен ответ хронологии:', response);
        
        // Проверяем данные о посещаемости
        if (response && response.attendances && Array.isArray(response.attendances)) {
            debugLog(`Получены данные о посещаемости: ${response.attendances.length} записей`);
            
            // Логируем каждую запись о посещаемости отдельно
            response.attendances.forEach(attendance => {
                debugLog(`Посещаемость волонтера ID ${attendance.volunteerId}: ${attendance.attended ? 'присутствовал' : 'отсутствовал'}`);
            });
        } else {
            debugLog('Данные о посещаемости отсутствуют в ответе');
        }
        
        return response || null;
    } catch (error) {
        console.error('Error loading chronology:', error);
        // Если хронологии нет, это не ошибка для нас
        if (error.response && error.response.status === 404) {
            return null;
        }
        throw error;
    }
}

/**
 * Загрузка участников мероприятия для хронологии
 * @param {number} eventId - ID мероприятия
 */
async function loadChronologyEventParticipants(eventId) {
    debugLog('=== DEBUG: loadChronologyEventParticipants начал выполнение ===');
    
    try {
        debugLog(`Загрузка участников мероприятия с ID: ${eventId}`);
        
        // Получаем данные о участниках мероприятия из API
        const response = await apiRequest(`/api/organization/events/${eventId}/participants`);
        debugLog('Ответ о участниках:', response);
        
        // Если у нас нет ответа или ответ не является массивом, устанавливаем пустой массив
        if (!response || !Array.isArray(response)) {
            debugLog('Ответ не является массивом или пуст');
            eventParticipants = [];
            return;
        }
        
        // Получаем хронологию, чтобы проверить статус присутствия
        const chronology = await loadChronologyByEventId(eventId);
        debugLog('Загружена хронология для проверки присутствия:', chronology);
        
        // Получаем статусы посещаемости из хронологии
        const attendanceMap = {};
        if (chronology && chronology.attendances && Array.isArray(chronology.attendances)) {
            chronology.attendances.forEach(attendance => {
                attendanceMap[attendance.volunteerId] = attendance.attended;
                debugLog(`Статус присутствия для волонтера ${attendance.volunteerId}: ${attendance.attended}`);
            });
        }
        
        // Преобразуем каждого участника в нужный формат, добавляя недостающие поля
        // и правильно устанавливая статус присутствия
        eventParticipants = response.map(p => {
            // Ищем статус заявки
            const status = p.status || p.applicationStatus || p.eventStatus || 'unknown';
            
            // Ищем ID волонтера из разных полей
            const volunteerId = p.volunteerId || p.userId || p.id || 0;
            
            // Имя волонтера может быть в разных полях
            const volunteerName = p.volunteerName || p.userName || p.name || p.volunteerUsername || 'Волонтер';
            
            // Проверяем статус присутствия в карте attendanceMap
            // Если есть запись и attended=true, то волонтер присутствовал
            const attended = attendanceMap[volunteerId] === true;
            
            debugLog(`Участник ${volunteerName} (ID: ${volunteerId}): статус присутствия = ${attended ? 'присутствовал' : 'отсутствовал'}`);
            
            return {
                volunteerId: volunteerId,
                volunteerName: volunteerName,
                volunteerUsername: p.volunteerUsername || p.username || '',
                status: status,
                attended: attended,
                hasReview: p.hasReview || false
            };
        });
        
        debugLog('Преобразованные данные участников:', eventParticipants);
    } catch (error) {
        console.error('Error loading event participants:', error);
        eventParticipants = [];
        throw error;
    }
}

/**
 * Сохранение хронологии мероприятия
 */
async function saveChronology() {
    debugLog('=== DEBUG: saveChronology начал выполнение ===');
    try {
        // Собираем данные из формы
        const eventId = parseInt(document.getElementById('chronology-event-id').value);
        const chronologyId = document.getElementById('chronology-id').value;
        
        const actualStartDate = document.getElementById('chronology-actual-start-date').value;
        const actualEndDate = document.getElementById('chronology-actual-end-date').value;
        const actualStartTime = document.getElementById('chronology-actual-start-time').value;
        const actualEndTime = document.getElementById('chronology-actual-end-time').value;
        const actualVolunteersCount = parseInt(document.getElementById('chronology-actual-volunteers-count').value);
        const status = document.getElementById('chronology-status').value;
        const notes = document.getElementById('chronology-notes').value;
        
        // Проверка валидности введенного времени
        const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
        
        if (!timePattern.test(actualStartTime)) {
            showAlert('Неверный формат времени начала (должно быть ЧЧ:ММ)', 'danger');
            return null;
        }
        
        if (!timePattern.test(actualEndTime)) {
            showAlert('Неверный формат времени окончания (должно быть ЧЧ:ММ)', 'danger');
            return null;
        }
        
        // Собираем ID волонтеров, которые присутствовали
        const attendances = [];
        const checkboxes = document.querySelectorAll('.volunteer-attended-checkbox');
        const checkedBoxes = document.querySelectorAll('.volunteer-attended-checkbox:checked');
        
        debugLog(`Всего чекбоксов: ${checkboxes.length}, отмечено: ${checkedBoxes.length}`);
        
        checkedBoxes.forEach(checkbox => {
            const volunteerId = parseInt(checkbox.value);
            attendances.push(volunteerId);
            debugLog(`Отмечен волонтер с ID: ${volunteerId}`);
        });
        
        // Формируем объект для отправки
        const chronologyData = {
            eventId,
            actualStartDate,
            actualEndDate,
            actualStartTime,
            actualEndTime,
            actualVolunteersCount,
            status,
            notes,
            attendances
        };
        
        debugLog('Отправляем данные хронологии:', chronologyData);
        
        console.log('Сохраняем хронологию с данными:', chronologyData);
        
        let response;
        
        if (chronologyId) {
            // Обновляем существующую хронологию
            console.log(`Обновляем существующую хронологию с ID ${chronologyId}`);
            response = await apiRequest(`/api/organization/chronology/${chronologyId}`, {
                method: 'PUT',
                body: JSON.stringify(chronologyData)
            });
        } else {
            // Создаем новую хронологию
            console.log(`Создаем новую хронологию для мероприятия ${eventId}`);
            response = await apiRequest(`/api/organization/events/${eventId}/chronology`, {
                method: 'POST',
                body: JSON.stringify(chronologyData)
            });
        }
        
        console.log('Ответ от сервера после сохранения хронологии:', response);
        
        // Обновляем данные хронологии и участников после сохранения, чтобы отобразить правильные чекбоксы
        if (response && response.id) {
            debugLog('Получен ответ, обновляем состояние на фронтенде');
            
            // Сохраняем ID хронологии, если это новая хронология
            if (!chronologyId) {
                document.getElementById('chronology-id').value = response.id;
            }
            
            // Обновляем eventParticipants сразу при наличии данных о посещаемости в ответе
            if (response.attendances && Array.isArray(response.attendances)) {
                debugLog('В ответе есть данные о посещаемости, обновляем eventParticipants');
                
                // Заполняем поле attended в eventParticipants из ответа 
                eventParticipants.forEach(participant => {
                    // Ищем участника в ответе по ID
                    const attendance = response.attendances.find(a => 
                        parseInt(a.volunteerId) === parseInt(participant.volunteerId));
                    
                    if (attendance) {
                        debugLog(`Найден участник ${participant.volunteerName} (ID:${participant.volunteerId}) с attended=${attendance.attended}`);
                        participant.attended = attendance.attended;
                    } else {
                        debugLog(`Не найден участник ${participant.volunteerName} (ID:${participant.volunteerId}) в данных о посещаемости`);
                        participant.attended = false;
                    }
                });
                
                // Перерисовываем список волонтеров с обновленными данными
                displayChronologyVolunteersList();
            }
            
            showAlert('Хронология успешно сохранена', 'success');
        }
        
        return response;
    } catch (error) {
        console.error('Ошибка при сохранении хронологии:', error);
        showAlert('Произошла ошибка при сохранении хронологии', 'danger');
        return null;
    }
}

/**
 * Отправка отзыва о волонтере из хронологии
 */
async function submitChronologyVolunteerReview() {
    console.log('Начало функции submitChronologyVolunteerReview');
    
    // Собираем данные из формы отзыва
    const volunteerId = document.getElementById('review-volunteer-id').value;
    const eventId = document.getElementById('review-event-id').value;
    const rating = document.getElementById('review-rating').value;
    const comment = document.getElementById('review-comment').value;
    
    console.log('Данные из формы:', { 
        volunteerId, 
        eventId, 
        rating, 
        comment,
        'review-volunteer-id элемент': document.getElementById('review-volunteer-id'),
        'review-event-id элемент': document.getElementById('review-event-id'),
        'review-rating элемент': document.getElementById('review-rating'),
        'review-comment элемент': document.getElementById('review-comment')
    });
    
    // Проверяем обязательные поля
    if (!volunteerId) {
        console.error('Отсутствует ID волонтера');
        throw new Error('Пожалуйста, выберите волонтера');
    }
    
    if (!eventId) {
        console.error('Отсутствует ID мероприятия');
        throw new Error('Пожалуйста, выберите мероприятие');
    }
    
    if (!rating) {
        console.error('Отсутствует рейтинг');
        throw new Error('Пожалуйста, выберите рейтинг');
    }
    
    // Комментарий не обязателен
    
    // Подготавливаем данные для запроса
    const requestData = {
        rating: parseInt(rating),
        comment: comment || '',
        eventId: parseInt(eventId),
        EventId: parseInt(eventId) // Добавляем поле с большой буквы (как в бэкенде)
    };
    
    console.log('Отправляемые данные:', requestData);
    console.log(`Отправка на URL: /api/organization/volunteers/${volunteerId}/review`);
    
    // Отправляем отзыв на правильный URL
    const response = await apiRequest(`/api/organization/volunteers/${volunteerId}/review`, {
        method: 'POST',
        body: JSON.stringify(requestData)
    });
    
    console.log('Ответ от сервера после отправки отзыва:', response);
    return response;
}

/**
 * Форматирование даты для отображения
 * @param {string} dateString - Строка с датой
 * @returns {string} Отформатированная дата
 */
function formatDate(dateString) {
    if (!dateString) return 'Не указана';
    
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

/**
 * Форматирование даты для поля ввода
 * @param {string} dateString - Строка с датой
 * @returns {string} Дата в формате YYYY-MM-DD
 */
function formatDateForInput(dateString) {
    if (!dateString) return '';
    
    console.log('formatDateForInput input:', dateString);
    
    try {
        const date = new Date(dateString);
        
        // Проверяем, что дата валидна
        if (isNaN(date.getTime())) {
            console.log('Invalid date from dateString:', dateString);
            
            // Если передана строка с дефисами, возможно это уже формат YYYY-MM-DD
            if (typeof dateString === 'string' && dateString.includes('-') && dateString.length >= 10) {
                return dateString.substring(0, 10);
            }
            
            // Возвращаем текущую дату в случае некорректного ввода
            return new Date().toISOString().split('T')[0];
        }
        
        // Форматируем дату как YYYY-MM-DD
        const formattedDate = date.toISOString().split('T')[0];
        console.log('Formatted date:', formattedDate);
        return formattedDate;
    } catch (e) {
        console.error('Error formatting date:', e);
        // Возвращаем текущую дату в случае ошибки
        return new Date().toISOString().split('T')[0];
    }
}

/**
 * Форматирование времени для поля ввода
 * @param {string} timeString - Строка с временем
 * @returns {string} Время в формате HH:MM
 */
function formatTimeForInput(timeString) {
    if (!timeString) return '';
    
    console.log('formatTimeForInput input:', timeString);
    
    // Если время уже в формате HH:MM, просто возвращаем его
    if (typeof timeString === 'string') {
        // Если это формат HH:MM:SS, обрезаем до HH:MM
        if (timeString.match(/^\d{2}:\d{2}:\d{2}$/)) {
            return timeString.substring(0, 5);
        }
        
        // Если это формат HH:MM, возвращаем как есть
        if (timeString.match(/^\d{2}:\d{2}$/)) {
            return timeString;
        }
        
        // Если строка содержит 'T', это может быть ISO формат
        if (timeString.includes('T')) {
            const timePart = timeString.split('T')[1];
            if (timePart) {
                // Возвращаем первые 5 символов времени (HH:MM)
                return timePart.substring(0, 5);
            }
        }
    }
    
    try {
        // Попытка распарсить время через Date
        if (typeof timeString === 'string' && timeString.includes(':')) {
            // Разбираем строку напрямую
            const parts = timeString.split(':');
            if (parts.length >= 2) {
                const hours = parts[0].padStart(2, '0');
                const minutes = parts[1].padStart(2, '0');
                return `${hours}:${minutes}`;
            }
        }
        
        // Если ничего не сработало, пробуем через Date
        const date = new Date(timeString);
        
        if (!isNaN(date.getTime())) {
            const hours = date.getHours().toString().padStart(2, '0');
            const minutes = date.getMinutes().toString().padStart(2, '0');
            const formattedTime = `${hours}:${minutes}`;
            console.log('Formatted time using Date:', formattedTime);
            return formattedTime;
        }
        
        // Если дата невалидна, но есть двоеточие, пробуем извлечь время напрямую
        if (typeof timeString === 'string' && timeString.includes(':')) {
            const timePart = timeString.split('T')[1] || timeString;
            return timePart.substring(0, 5);
        }
        
        console.log('Could not parse time:', timeString);
        return '00:00'; // Время по умолчанию
    } catch (e) {
        console.error('Error formatting time:', e);
        return '00:00'; // Возвращаем время по умолчанию в случае ошибки
    }
}

// Немедленно делаем функцию initChronology доступной глобально
// Это должно выполняться до того, как будут настроены другие обработчики
window.initChronology = initChronology;
console.log('Функция initChronology объявлена в глобальной области видимости');

// Автоматически инициализируем модуль при загрузке DOM
document.addEventListener('DOMContentLoaded', function() {
    console.log('Автоматическая инициализация модуля хронологии при загрузке страницы');
    if (!window.chronologyInitialized && typeof window.initChronology === 'function') {
        try {
            window.initChronology();
            window.chronologyInitialized = true;
            console.log('Модуль хронологии успешно инициализирован автоматически');
        } catch (error) {
            console.error('Ошибка при автоматической инициализации модуля хронологии:', error);
        }
    }
});

// Экспортируем функцию инициализации для использования в модульной системе, если нужно
if (typeof module !== 'undefined') {
    module.exports = { initChronology };
}