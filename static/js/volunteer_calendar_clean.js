/**
 * Модуль календаря для волонтера - полностью очищенная версия.
 * Эта версия не использует тестовые мероприятия и загружает данные только из реальных API.
 */

// Глобальные переменные календаря - всегда инициализируем новые значения
window.calendarState = {
    view: 'month',
    currentDate: new Date(),
    selectedDate: null,
    isInitialized: false,
    lastRenderedMonth: null, // Для отслеживания изменений месяца
    eventsLoaded: false      // Флаг загрузки событий
};

// Массивы для хранения событий календаря - всегда работаем с глобальным массивом
// Не объявляем новую переменную, только работаем с window.calendarEvents
if (!window.calendarEvents) {
    window.calendarEvents = [];
}

/**
 * Переключение вида календаря
 * @param {string} view - Вид календаря ('month' или 'week')
 */
function showCalendarView(view) {
    console.log('Переключение вида календаря на', view);
    window.calendarState.view = view;
    displayCalendarClean(view);
}

/**
 * Загрузка мероприятий для календаря волонтера
 * @param {boolean} forceReload - Принудительная перезагрузка
 */
async function loadEventsForCalendar(forceReload = false) {
    console.log('Загрузка мероприятий для календаря...');
    
    try {
        // Показываем индикатор загрузки, если необходимо
        if (forceReload) {
            const calendarContainer = document.getElementById('calendar-container');
            if (calendarContainer) {
                calendarContainer.innerHTML = `
                    <div class="text-center my-4 py-4">
                        <div class="spinner-border text-primary" role="status">
                            <span class="visually-hidden">Загрузка...</span>
                        </div>
                        <p class="mt-2">Загрузка данных календаря...</p>
                    </div>
                `;
            }
        }
        
        // Загружаем ВСЕ участия волонтера в мероприятиях из API
        const participations = await apiRequest('/api/volunteer/participations');
        console.log('Ответ API participations:', participations);
        
        // Загружаем также доступные мероприятия с подтвержденным статусом
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const availableEvents = await apiRequest(`/api/volunteer/events/available?status=approved&minDate=${dateStr}`);
        console.log('Ответ API available events:', availableEvents);
        
        // Массив для всех событий
        let allEvents = [];
        
        // Обрабатываем участия волонтера
        if (Array.isArray(participations) && participations.length > 0) {
            console.log('Загружено из API participations:', participations.length, 'мероприятий');
            
            // Преобразуем в формат для календаря
            const formattedParticipations = participations.map(event => {
                return {
                    id: event.id || event.eventId,
                    title: event.title || event.eventTitle || 'Без названия',
                    description: event.description || '',
                    location: event.location || 'Не указано',
                    startDate: new Date(event.startDate || event.eventDate || event.date || new Date()),
                    endDate: new Date(event.endDate || event.startDate || event.eventDate || event.date || new Date()),
                    date: new Date(event.startDate || event.eventDate || event.date || new Date()),
                    status: event.status || 'pending',
                    organizationName: event.organizationName || 'Не указана',
                    organizationId: event.organizationId
                };
            });
            
            allEvents = [...formattedParticipations];
        }
        
        // Обрабатываем доступные мероприятия
        if (Array.isArray(availableEvents) && availableEvents.length > 0) {
            console.log('Загружено из API available events:', availableEvents.length, 'мероприятий');
            
            // Преобразуем в формат для календаря
            const formattedAvailableEvents = availableEvents.map(event => {
                return {
                    id: event.id,
                    title: event.title || 'Без названия',
                    description: event.description || '',
                    location: event.location || 'Не указано',
                    startDate: new Date(event.startDate || event.date || new Date()),
                    endDate: new Date(event.endDate || event.startDate || event.date || new Date()),
                    date: new Date(event.startDate || event.date || new Date()),
                    status: 'approved', // эти события уже одобрены
                    organizationName: event.organizationName || 'Не указана',
                    organizationId: event.organizationId
                };
            });
            
            // Добавляем уникальные события (по ID)
            formattedAvailableEvents.forEach(availEvent => {
                // Проверяем, нет ли уже такого события в массиве
                const exists = allEvents.some(event => event.id === availEvent.id);
                if (!exists) {
                    allEvents.push(availEvent);
                }
            });
        }
        
        // Удаляем все события без дат или с неверными датами
        allEvents = allEvents.filter(event => {
            try {
                return event.startDate instanceof Date && !isNaN(event.startDate) && 
                       event.endDate instanceof Date && !isNaN(event.endDate);
            } catch (e) {
                console.error('Ошибка с датой события:', e, event);
                return false;
            }
        });
        
        // Сортируем события по дате начала
        allEvents.sort((a, b) => a.startDate - b.startDate);
        
        // Добавляем события в массив
        window.calendarEvents = allEvents;
        console.log('Календарь обновлен с', allEvents.length, 'мероприятиями:', window.calendarEvents);
        
        // Устанавливаем флаг загрузки данных
        window.calendarState.eventsLoaded = true;
        
        return allEvents;
    } catch (error) {
        console.error('Ошибка при загрузке мероприятий для календаря:', error);
        
        // В случае ошибки очищаем массив событий, если это принудительная загрузка
        if (forceReload) {
            window.calendarEvents = [];
            showAlert('Ошибка загрузки данных календаря', 'danger');
        }
        
        return [];
    }
}

/**
 * Отображение календаря в соответствии с выбранным видом
 * @param {string} view - Вид календаря ('month' или 'week')
 */
async function displayCalendarClean(view = 'month') {
    console.log('Отображение календаря в виде', view);
    
    // Устанавливаем активную кнопку вида календаря
    document.querySelectorAll('#view-month, #view-week').forEach(btn => {
        btn.classList.remove('active', 'btn-primary');
        btn.classList.add('btn-outline-primary');
    });
    
    const activeButton = document.getElementById(`view-${view}`);
    if (activeButton) {
        activeButton.classList.remove('btn-outline-primary');
        activeButton.classList.add('active', 'btn-primary');
    }
    
    // Отображаем календарь в соответствии с выбранным видом
    if (view === 'month') {
        renderMonthView();
    } else if (view === 'week') {
        renderWeekView();
    } else {
        console.error('Неизвестный вид календаря:', view);
        renderMonthView(); // По умолчанию показываем месячный вид
    }
    
    // Подсвечиваем ячейки с одобренными мероприятиями
    highlightApprovedEventCells();
    
    // Инициализируем всплывающие подсказки Bootstrap
    try {
        const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        if (tooltipTriggerList.length > 0) {
            const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
            console.log(`Инициализировано ${tooltipList.length} всплывающих подсказок в календаре`);
        }
    } catch (error) {
        console.error('Ошибка при инициализации всплывающих подсказок:', error);
    }
    
    // Настраиваем обработчики событий для календаря
    setupCalendarEventHandlers();
}

/**
 * Отображение календаря в месячном представлении
 */
function renderMonthView() {
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) {
        console.error('Не найден контейнер календаря');
        return;
    }
    
    // Устанавливаем вид календаря в глобальное состояние
    window.calendarState.view = 'month';
    
    // Получаем данные о текущем месяце
    const currentDate = window.calendarState.currentDate;
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Обновляем заголовок календаря
    const monthNames = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    document.getElementById('calendar-header').textContent = `${monthNames[month]} ${year}`;
    
    // Получаем первый и последний день месяца
    const firstDay = new Date(year, month, 1);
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
        
        // Находим события для этого дня
        const dayEvents = window.calendarEvents.filter(event => {
            // Проверяем, что event.startDate и event.endDate определены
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
        const hasApprovedEvents = dayEvents.some(event => String(event.status).trim().toLowerCase() === 'approved');
        
        // Добавляем логирование для отладки
        if (hasApprovedEvents) {
            console.log(`День ${day} имеет одобренные мероприятия:`, dayEvents.filter(event => 
                String(event.status).trim().toLowerCase() === 'approved'));
        }
        
        // Создаем CSS класс с параметрами в соответствии с количеством мероприятий
        const eventCountClass = dayEvents.length > 0 ? 'has-events-' + Math.min(dayEvents.length, 3) : '';
        
        html += `
        <div class="calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${hasApprovedEvents ? 'has-approved-events' : ''} ${eventCountClass}" data-date="${date.toISOString()}">
            <div class="day-header">${day}</div>
            <div class="day-events">
        `;
        
        // Выводим не более 3 событий для этого дня
        const maxEventsToShow = 3;
        const visibleEvents = dayEvents.slice(0, maxEventsToShow);
        const hiddenEvents = dayEvents.length > maxEventsToShow ? dayEvents.length - maxEventsToShow : 0;
        
        visibleEvents.forEach(event => {
            // Добавляем видимую информацию о мероприятии с расширенными данными
            const status = String(event.status || 'pending').toLowerCase();
            const eventTitle = escapeHtml(event.title || 'Без названия');
            const orgName = escapeHtml(event.organizationName || 'Не указана организация');
            const location = escapeHtml(event.location || 'Не указано');
            
            // Добавляем больше логирования для отладки
            console.log(`Отображаем событие в календаре:`, {
                id: event.id,
                title: eventTitle,
                status: status,
                organization: orgName,
                location: location
            });
            
            html += `
            <div class="calendar-event ${status}" data-event-id="${event.id}">
                <div class="event-title">${truncateText(eventTitle, 18)}</div>
                <div class="event-details">
                    <small><i class="fas fa-building"></i> ${truncateText(orgName, 15)}</small>
                    <small><i class="fas fa-map-marker-alt"></i> ${truncateText(location, 15)}</small>
                    <small><i class="fas fa-check-circle"></i> ${getStatusLabel(status)}</small>
                </div>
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
    
    // Обновляем содержимое контейнера календаря
    calendarContainer.innerHTML = html;
    
    // Добавляем обработчики для дней календаря
    setupCalendarDayHandlers();
}

/**
 * Отображение календаря в недельном представлении
 */
function renderWeekView() {
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) {
        console.error('Не найден контейнер календаря');
        return;
    }
    
    // Устанавливаем вид календаря в глобальное состояние
    window.calendarState.view = 'week';
    
    // Текущая дата из состояния календаря
    const currentDate = window.calendarState.currentDate;
    
    // Находим начало недели (понедельник)
    const weekStart = new Date(currentDate);
    const day = weekStart.getDay();
    const diff = weekStart.getDate() - day + (day === 0 ? -6 : 1);
    weekStart.setDate(diff);
    
    // Конец недели (воскресенье)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    
    // Обновляем заголовок календаря
    const dateFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
    const weekRangeText = `${weekStart.toLocaleDateString('ru-RU', dateFormatOptions)} - ${weekEnd.toLocaleDateString('ru-RU', dateFormatOptions)}`;
    document.getElementById('calendar-header').textContent = weekRangeText;
    
    // Шаблон для дней недели
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    
    // Создаем HTML для календаря
    let html = `
    <div class="week-calendar">
        <div class="calendar-weekdays-hours">
            <div class="weekday-hour-header"></div>
    `;
    
    // Добавляем заголовки дней недели
    for (let i = 0; i < 7; i++) {
        const dayDate = new Date(weekStart);
        dayDate.setDate(weekStart.getDate() + i);
        const isToday = dayDate.toDateString() === new Date().toDateString();
        
        html += `
            <div class="weekday-header ${isToday ? 'today' : ''}">
                <div class="weekday-name">${weekdays[i]}</div>
                <div class="weekday-date">${dayDate.getDate()}</div>
            </div>
        `;
    }
    
    html += `
        </div>
        <div class="calendar-week-container">
    `;
    
    // Добавляем часы (с 8 до 20)
    for (let hour = 8; hour <= 20; hour++) {
        html += `
        <div class="calendar-week-row">
            <div class="hour-cell">${hour}:00</div>
        `;
        
        // Добавляем ячейки для каждого дня недели
        for (let i = 0; i < 7; i++) {
            const dayDate = new Date(weekStart);
            dayDate.setDate(weekStart.getDate() + i);
            dayDate.setHours(hour, 0, 0, 0);
            
            // Находим события для этого дня и часа
            const hourEvents = window.calendarEvents.filter(event => {
                if (!event.startDate || !event.endDate) return false;
                
                const eventStart = new Date(event.startDate);
                const eventEnd = new Date(event.endDate);
                
                // Проверяем, что час входит в диапазон времени события
                return dayDate >= eventStart && dayDate <= eventEnd;
            });
            
            // Проверяем, есть ли одобренные мероприятия в этот час
            const hasApprovedEvents = hourEvents.some(event => 
                String(event.status || '').trim().toLowerCase() === 'approved'
            );
            
            const dateStr = dayDate.toISOString();
            
            html += `
            <div class="day-hour-cell ${hasApprovedEvents ? 'has-approved-events' : ''}" data-date="${dateStr}" data-hour="${hour}">
            `;
            
            // Выводим не более 2 событий для этого часа (иначе может быть слишком много)
            const maxEventsToShow = 2;
            const visibleEvents = hourEvents.slice(0, maxEventsToShow);
            const hiddenEvents = hourEvents.length > maxEventsToShow ? hourEvents.length - maxEventsToShow : 0;
            
            visibleEvents.forEach(event => {
                const status = String(event.status || 'pending').toLowerCase();
                const eventTitle = escapeHtml(event.title || 'Без названия');
                
                html += `
                <div class="calendar-event mini ${status}" data-event-id="${event.id}">
                    <div class="event-title">${truncateText(eventTitle, 15)}</div>
                </div>
                `;
            });
            
            if (hiddenEvents > 0) {
                html += `<div class="more-events">+ еще ${hiddenEvents}</div>`;
            }
            
            html += `
            </div>
            `;
        }
        
        html += `
        </div>
        `;
    }
    
    html += `
        </div>
    </div>
    `;
    
    // Обновляем содержимое контейнера календаря
    calendarContainer.innerHTML = html;
    
    // Добавляем обработчики событий для ячеек часов
    const hourCells = document.querySelectorAll('.day-hour-cell');
    hourCells.forEach(cell => {
        cell.addEventListener('click', () => {
            const dateStr = cell.getAttribute('data-date');
            const hour = cell.getAttribute('data-hour');
            showDayEvents(dateStr, parseInt(hour));
        });
    });
}

/**
 * Настройка обработчиков событий для ячеек календаря
 */
function setupCalendarDayHandlers() {
    // Обработчик для дней календаря
    const calendarDays = document.querySelectorAll('.calendar-day:not(.empty)');
    calendarDays.forEach(dayElement => {
        dayElement.addEventListener('click', () => {
            // Выделение выбранного дня
            document.querySelectorAll('.calendar-day').forEach(day => {
                day.classList.remove('selected');
            });
            dayElement.classList.add('selected');
            
            // Обновляем выбранную дату в состоянии календаря
            const dateStr = dayElement.getAttribute('data-date');
            window.calendarState.selectedDate = new Date(dateStr);
            
            // Показываем события для выбранного дня
            showDayEvents(dateStr);
        });
    });
    
    // Обработчик для событий календаря
    const calendarEvents = document.querySelectorAll('.calendar-event');
    calendarEvents.forEach(eventElement => {
        eventElement.addEventListener('click', (e) => {
            e.stopPropagation(); // Предотвращаем всплытие события на родительский элемент
            
            const eventId = eventElement.getAttribute('data-event-id');
            showEventDetails(eventId);
        });
    });
}

/**
 * Подсветка ячеек с одобренными мероприятиями
 */
function highlightApprovedEventCells() {
    const calendarDays = document.querySelectorAll('.calendar-day');
    
    calendarDays.forEach(day => {
        const eventElements = day.querySelectorAll('.calendar-event');
        const hasApprovedEvents = Array.from(eventElements).some(
            event => event.classList.contains('approved')
        );
        
        if (hasApprovedEvents) {
            day.classList.add('has-approved-events');
        }
    });
}

/**
 * Показать подробности мероприятия
 * @param {string} eventId - ID мероприятия
 */
function showEventDetails(eventId) {
    console.log('Показываем детали мероприятия с ID:', eventId);
    
    // Находим мероприятие по ID
    const event = window.calendarEvents.find(event => String(event.id) === String(eventId));
    
    if (!event) {
        console.error('Мероприятие с ID', eventId, 'не найдено');
        return;
    }
    
    // Отображаем детали мероприятия в модальном окне
    showEventDetailsModal(event);
}

/**
 * Отображение деталей мероприятия в модальном окне
 * @param {Object} event - Объект мероприятия
 */
function showEventDetailsModal(event) {
    // Создаем контейнер для модального окна, если его нет
    let modalContainer = document.getElementById('eventDetailsModalContainer');
    if (!modalContainer) {
        modalContainer = document.createElement('div');
        modalContainer.id = 'eventDetailsModalContainer';
        document.body.appendChild(modalContainer);
    }
    
    // Определяем стиль бейджа для статуса
    const statusBadgeClass = getStatusBadgeClass(event.status);
    const statusLabel = getStatusLabel(event.status);
    
    // Форматируем даты
    const dateRange = formatDateRange(event.startDate, event.endDate);
    
    // HTML для модального окна
    const modalHtml = `
    <div class="modal fade" id="eventDetailsModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">${escapeHtml(event.title || 'Без названия')}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Закрыть"></button>
                </div>
                <div class="modal-body">
                    <div class="mb-3">
                        <span class="badge bg-${statusBadgeClass}">${statusLabel}</span>
                    </div>
                    <div class="event-details-item mb-2">
                        <i class="fas fa-calendar-alt me-2"></i>
                        <strong>Дата:</strong> ${dateRange}
                    </div>
                    <div class="event-details-item mb-2">
                        <i class="fas fa-building me-2"></i>
                        <strong>Организатор:</strong> ${escapeHtml(event.organizationName || 'Не указано')}
                    </div>
                    <div class="event-details-item mb-2">
                        <i class="fas fa-map-marker-alt me-2"></i>
                        <strong>Место проведения:</strong> ${escapeHtml(event.location || 'Не указано')}
                    </div>
                    <div class="event-details-item mb-3">
                        <i class="fas fa-clipboard-list me-2"></i>
                        <strong>Описание:</strong>
                        <div class="mt-2">${escapeHtml(event.description || 'Описание отсутствует')}</div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Закрыть</button>
                </div>
            </div>
        </div>
    </div>
    `;
    
    // Устанавливаем HTML в контейнер
    modalContainer.innerHTML = modalHtml;
    
    // Инициализируем и показываем модальное окно
    const modalElement = document.getElementById('eventDetailsModal');
    const modal = new bootstrap.Modal(modalElement);
    modal.show();
    
    // Добавляем обработчик для удаления модального окна после закрытия
    document.getElementById('eventDetailsModal').addEventListener('hidden.bs.modal', function () {
        document.body.removeChild(modalContainer);
    });
}

/**
 * Показать события для выбранного дня
 * @param {string} dateStr - Дата в формате ISO
 * @param {number} hour - Час (опционально, для недельного представления)
 */
function showDayEvents(dateStr, hour = null) {
    // Конвертируем строку с датой в объект Date
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
        console.error('Недействительная дата:', dateStr);
        return;
    }
    
    // Находим события для этого дня
    let dayEvents = window.calendarEvents.filter(event => {
        if (!event.startDate || !event.endDate) return false;
        
        const eventStart = new Date(event.startDate);
        const eventEnd = new Date(event.endDate);
        
        // Дата без времени для корректного сравнения
        const dayDate = new Date(date);
        dayDate.setHours(0, 0, 0, 0);
        
        const eventStartDay = new Date(eventStart);
        eventStartDay.setHours(0, 0, 0, 0);
        
        const eventEndDay = new Date(eventEnd);
        eventEndDay.setHours(0, 0, 0, 0);
        
        return dayDate >= eventStartDay && dayDate <= eventEndDay;
    });
    
    // Если указан час, фильтруем события для этого часа
    if (hour !== null) {
        dayEvents = dayEvents.filter(event => {
            const eventStart = new Date(event.startDate);
            const eventEnd = new Date(event.endDate);
            
            // Проверяем, входит ли указанный час в диапазон события
            const hourDate = new Date(date);
            hourDate.setHours(parseInt(hour), 0, 0, 0);
            
            const nextHourDate = new Date(hourDate);
            nextHourDate.setHours(hourDate.getHours() + 1);
            
            // Событие попадает в этот час, если оно начинается до следующего часа и заканчивается после текущего
            return eventStart < nextHourDate && eventEnd >= hourDate;
        });
    }
    
    // Если есть события, показываем их в подробном всплывающем окне
    if (dayEvents.length > 0) {
        // Форматируем дату для отображения
        const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        const formattedDate = dateFormatter.format(date);
        
        // Создаем всплывающее окно с информацией о событиях
        let dayEventsHtml = `
        <div class="modal fade" id="dayEventsModal" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">События на ${formattedDate}</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Закрыть"></button>
                    </div>
                    <div class="modal-body">
                        <ul class="list-group">
        `;
        
        // Сортируем события по времени начала
        dayEvents.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
        
        // Добавляем каждое событие в список
        dayEvents.forEach(event => {
            const startTime = new Date(event.startDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
            const endTime = new Date(event.endDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
            const statusBadgeClass = getStatusBadgeClass(event.status);
            const statusLabel = getStatusLabel(event.status);
            
            dayEventsHtml += `
            <li class="list-group-item d-flex justify-content-between align-items-start">
                <div class="ms-2 me-auto">
                    <div class="fw-bold">${escapeHtml(event.title || 'Без названия')}</div>
                    <div>
                        <i class="fas fa-clock me-1"></i> ${startTime} - ${endTime}
                    </div>
                    <div>
                        <i class="fas fa-building me-1"></i> ${escapeHtml(event.organizationName || 'Не указано')}
                    </div>
                    <div>
                        <i class="fas fa-map-marker-alt me-1"></i> ${escapeHtml(event.location || 'Не указано')}
                    </div>
                </div>
                <span class="badge bg-${statusBadgeClass} rounded-pill ms-2">${statusLabel}</span>
            </li>
            `;
        });
        
        dayEventsHtml += `
                        </ul>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Закрыть</button>
                    </div>
                </div>
            </div>
        </div>
        `;
        
        // Добавляем всплывающее окно в DOM
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = dayEventsHtml;
        document.body.appendChild(modalContainer);
        
        // Инициализируем и показываем модальное окно
        const modalElement = document.getElementById('dayEventsModal');
        const modal = new bootstrap.Modal(modalElement);
        modal.show();
        
        // Добавляем обработчик для удаления модального окна после закрытия
        modalElement.addEventListener('hidden.bs.modal', function () {
            document.body.removeChild(modalContainer);
        });
    } else {
        // Если событий нет, показываем сообщение
        showAlert(`Нет событий на выбранную дату ${date.toLocaleDateString('ru-RU')}`, 'info');
    }
}

/**
 * Навигация по календарю (вперед или назад)
 * @param {string} direction - Направление навигации ('prev' или 'next')
 */
function navigateCalendar(direction) {
    const currentDate = window.calendarState.currentDate;
    const view = window.calendarState.view;
    
    if (view === 'month') {
        // Для месячного представления перемещаемся на месяц вперед или назад
        if (direction === 'prev') {
            currentDate.setMonth(currentDate.getMonth() - 1);
        } else if (direction === 'next') {
            currentDate.setMonth(currentDate.getMonth() + 1);
        }
    } else if (view === 'week') {
        // Для недельного представления перемещаемся на неделю вперед или назад
        if (direction === 'prev') {
            currentDate.setDate(currentDate.getDate() - 7);
        } else if (direction === 'next') {
            currentDate.setDate(currentDate.getDate() + 7);
        }
    }
    
    // Обновляем текущую дату в состоянии календаря
    window.calendarState.currentDate = currentDate;
    
    // Принудительно перезагружаем данные и обновляем представление календаря
    loadEventsForCalendar(true).then(() => {
        displayCalendarClean(view);
    });
}

/**
 * Получение стиля бейджа для статуса мероприятия
 * @param {string} status - Статус мероприятия
 * @returns {string} Класс бейджа Bootstrap
 */
function getStatusBadgeClass(status) {
    switch (String(status).trim().toLowerCase()) {
        case 'approved':
            return 'success';
        case 'pending':
            return 'warning';
        case 'rejected':
            return 'danger';
        case 'completed':
            return 'info';
        default:
            return 'secondary';
    }
}

/**
 * Получение русского названия статуса мероприятия
 * @param {string} status - Статус мероприятия
 * @returns {string} Русское название статуса
 */
function getStatusLabel(status) {
    switch (String(status).trim().toLowerCase()) {
        case 'approved':
            return 'Одобрено';
        case 'pending':
            return 'На рассмотрении';
        case 'rejected':
            return 'Отклонено';
        case 'completed':
            return 'Завершено';
        default:
            return 'Неизвестный статус';
    }
}

/**
 * Форматирование диапазона дат для отображения
 * @param {string|Date} startDate - Дата начала
 * @param {string|Date} endDate - Дата окончания
 * @returns {string} Отформатированный диапазон дат
 */
function formatDateRange(startDate, endDate) {
    // Преобразуем аргументы в объекты Date, если они не являются таковыми
    const start = startDate instanceof Date ? startDate : new Date(startDate);
    const end = endDate instanceof Date ? endDate : new Date(endDate);
    
    // Форматируем дату
    const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
    
    // Форматируем время
    const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    // Проверяем, совпадают ли даты (без учета времени)
    const sameDay = start.getDate() === end.getDate() &&
                   start.getMonth() === end.getMonth() &&
                   start.getFullYear() === end.getFullYear();
    
    if (sameDay) {
        // Если даты совпадают, показываем только одну дату и диапазон времени
        return `${dateFormatter.format(start)}, ${timeFormatter.format(start)} - ${timeFormatter.format(end)}`;
    } else {
        // Если даты разные, показываем полный диапазон дат и времени
        return `${dateFormatter.format(start)}, ${timeFormatter.format(start)} - ${dateFormatter.format(end)}, ${timeFormatter.format(end)}`;
    }
}

/**
 * Безопасное экранирование HTML
 * @param {string} text - Текст для экранирования
 * @returns {string} Экранированный текст
 */
function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Усечение текста до указанной длины
 * @param {string} text - Исходный текст
 * @param {number} maxLength - Максимальная длина
 * @returns {string} Усеченный текст
 */
function truncateText(text, maxLength) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

/**
 * Показать уведомление пользователю
 * @param {string} message - Текст уведомления
 * @param {string} type - Тип уведомления ('success', 'danger', 'warning', 'info')
 */
function showAlert(message, type = 'info') {
    const alertContainer = document.createElement('div');
    alertContainer.className = `alert alert-${type} alert-dismissible fade show position-fixed bottom-0 end-0 m-3`;
    alertContainer.setAttribute('role', 'alert');
    alertContainer.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Закрыть"></button>
    `;
    
    document.body.appendChild(alertContainer);
    
    // Автоматически скрываем уведомление через 5 секунд
    setTimeout(() => {
        alertContainer.classList.remove('show');
        setTimeout(() => {
            document.body.removeChild(alertContainer);
        }, 150);
    }, 5000);
}

/**
 * Инициализация календаря волонтера
 */
function initCleanCalendar() {
    console.log('Инициализация чистого календаря волонтера...');
    
    // Проверяем наличие необходимых элементов
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) {
        console.error('Не найден контейнер календаря #calendar-container');
        return;
    }
    
    // Предотвращаем повторную инициализацию
    if (window.calendarState.isInitialized) {
        console.log('Календарь уже инициализирован, обновляем данные...');
        loadEventsForCalendar(true).then(() => {
            displayCalendarClean(window.calendarState.view);
        });
        return;
    }
    
    // Отображаем загрузочный индикатор
    calendarContainer.innerHTML = `
        <div class="text-center my-5">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Загрузка...</span>
            </div>
            <p class="mt-2">Загрузка данных календаря...</p>
        </div>
    `;
    
    // Загружаем мероприятия для календаря
    loadEventsForCalendar(true).then(() => {
        // Отмечаем данные как загруженные
        window.calendarState.eventsLoaded = true;
        
        const prevButton = document.getElementById('prev-period');
        if (prevButton) {
            prevButton.addEventListener('click', () => navigateCalendar('prev'));
        }
        
        const nextButton = document.getElementById('next-period');
        if (nextButton) {
            nextButton.addEventListener('click', () => navigateCalendar('next'));
        }
        
        // Устанавливаем обработчики для кнопок смены вида
        const monthButton = document.getElementById('view-month');
        if (monthButton) {
            monthButton.addEventListener('click', () => showCalendarView('month'));
        }
        
        const weekButton = document.getElementById('view-week');
        if (weekButton) {
            weekButton.addEventListener('click', () => showCalendarView('week'));
        }
        
        // Отмечаем календарь как инициализированный
        window.calendarState.isInitialized = true;
        console.log('Календарь волонтера инициализирован успешно');
        
        // Отмечаем текущий месяц как отрендеренный
        const currentMonth = window.calendarState.currentDate.getMonth();
        window.calendarState.lastRenderedMonth = currentMonth;
        
        // Отображаем календарь в месячном виде по умолчанию
        displayCalendarClean('month');
    }).catch(error => {
        console.error('Ошибка при инициализации календаря:', error);
        calendarContainer.innerHTML = `
            <div class="alert alert-danger my-3">
                <i class="fas fa-exclamation-triangle me-2"></i>
                Ошибка загрузки данных календаря. Пожалуйста, обновите страницу.
            </div>
        `;
    });
}

// Экспортируем функции через глобальный объект window
window.initCleanCalendar = initCleanCalendar;
window.displayCalendarClean = displayCalendarClean;
window.loadEventsForCalendar = loadEventsForCalendar;

// Экспортируем функцию showCalendarView
window.showCalendarView = function(view) {
    console.log('Переключение вида календаря на', view);
    window.calendarState.view = view;
    
    // Активируем соответствующую кнопку и деактивируем другую
    const monthButton = document.getElementById('view-month');
    const weekButton = document.getElementById('view-week');
    
    if (monthButton && weekButton) {
        if (view === 'month') {
            monthButton.classList.add('active');
            weekButton.classList.remove('active');
        } else {
            monthButton.classList.remove('active');
            weekButton.classList.add('active');
        }
    }
    
    // Принудительно перезагружаем данные перед отображением календаря
    loadEventsForCalendar(true).then(() => {
        displayCalendarClean(view);
    });
};

// Экспортируем функцию navigateCalendar
window.navigateCalendar = navigateCalendar;

console.log('Модуль календаря волонтера (clean) загружен');