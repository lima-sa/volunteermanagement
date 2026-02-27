/**
 * Модуль календаря для отображения мероприятий волонтера
 * 
 * Предоставляет функциональность просмотра мероприятий волонтера 
 * в календарной сетке по месяцам и неделям
 */

// Текущая дата для календаря
let currentCalendarDate = new Date();

// Текущий вид календаря ('month' или 'week')
let currentCalendarView = 'month';

// Выбранное мероприятие
let selectedEventId = null;

// Загруженные мероприятия
let calendarEvents = [];

/**
 * Выполнить аутентифицированный запрос к API
 * Дублируем функцию из auth.js для работы календаря
 * @param {string} url - URL эндпоинта API
 * @param {Object} options - Опции fetch (method, body и т.д.)
 * @returns {Promise} Promise с ответом запроса
 */
async function apiRequest(url, options = {}) {
    // Получаем токен из localStorage
    const token = localStorage.getItem('authToken');
    
    // Устанавливаем заголовки по умолчанию
    const defaultHeaders = {
        'Content-Type': 'application/json',
    };
    
    // Если есть токен, добавляем его в заголовок Authorization
    if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
    }
    
    // Объединяем заголовки по умолчанию с переданными опциями
    const requestOptions = {
        ...options,
        headers: {
            ...defaultHeaders,
            ...(options.headers || {}),
        },
    };
    
    // Выполняем запрос
    const response = await fetch(url, requestOptions);
    
    // Если статус ответа не 2xx, выбрасываем ошибку
    if (!response.ok) {
        throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    // Если ответ пустой, возвращаем null
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
        return null;
    }
    
    // Иначе возвращаем распарсенный JSON
    return await response.json();
}

/**
 * Инициализация календаря волонтера
 */
function initCalendar() {
    console.log('Инициализация календаря волонтера');
    
    // Устанавливаем обработчики для кнопок переключения вида календаря
    document.getElementById('view-month').addEventListener('click', () => {
        currentCalendarView = 'month';
        renderCalendar();
    });
    
    document.getElementById('view-week').addEventListener('click', () => {
        currentCalendarView = 'week';
        renderCalendar();
    });
    
    // Устанавливаем обработчики для кнопок навигации
    document.getElementById('prev-period').addEventListener('click', () => {
        navigateCalendar('prev');
    });
    
    document.getElementById('next-period').addEventListener('click', () => {
        navigateCalendar('next');
    });
    
    // Рендерим календарь при первой загрузке
    renderCalendar();
}

/**
 * Отображение календаря в соответствии с текущими настройками
 */
async function renderCalendar() {
    console.log(`Отрисовка календаря: вид=${currentCalendarView}, дата=${currentCalendarDate.toISOString().slice(0, 10)}`);
    
    try {
        // Загружаем мероприятия волонтера, если они еще не загружены
        if (!window.myEvents || window.myEvents.length === 0) {
            console.log('Загрузка мероприятий для календаря...');
            // Передаем функцию из volunteer.js в глобальную область
            if (typeof loadMyEvents === 'function') {
                await loadMyEvents();
                console.log('Данные мероприятий загружены через loadMyEvents()');
            } else {
                console.error('Функция loadMyEvents не найдена!');
                // Если функция не найдена, пробуем загрузить напрямую через API
                try {
                    const events = await apiRequest('/api/volunteer/participations');
                    console.log('Загружено мероприятий напрямую:', events.length);
                    window.myEvents = events;
                } catch (apiError) {
                    console.error('Ошибка при прямой загрузке мероприятий:', apiError);
                }
            }
        }
        
        // Если мероприятия не загрузились, показываем сообщение
        if (!window.myEvents || window.myEvents.length === 0) {
            document.getElementById('calendar-container').innerHTML = `
                <div class="alert alert-info">
                    <i class="fas fa-info-circle me-2"></i> 
                    У вас нет мероприятий для отображения в календаре. 
                    Перейдите на вкладку "Поиск возможностей", чтобы найти интересные мероприятия.
                </div>
            `;
            return;
        }
        
        // Выводим отладочную информацию
        console.log('window.myEvents содержит:', window.myEvents.length, 'мероприятий');
        console.log('Примеры данных:', window.myEvents.slice(0, 2));
        
        // Преобразуем мероприятия в формат для календаря
        calendarEvents = window.myEvents.map(event => {
            // Обеспечиваем наличие поля startDate или используем другие поля
            const eventDate = event.startDate || event.eventDate || event.date || new Date().toISOString();
            
            return {
                id: event.id || event.eventId,
                title: event.title || event.eventTitle,
                date: new Date(eventDate), // Преобразуем строку в объект Date
                status: event.status,
                location: event.location || event.eventLocation,
                organization: event.organizationName
            };
        });
        
        console.log(`Загружено ${calendarEvents.length} мероприятий для календаря`);
    } catch (error) {
        console.error('Ошибка при загрузке мероприятий для календаря:', error);
        document.getElementById('calendar-container').innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-triangle me-2"></i> 
                Не удалось загрузить мероприятия для календаря. 
                Пожалуйста, попробуйте обновить страницу.
            </div>
        `;
        return;
    }
    
    // Обновляем заголовок календаря
    updateCalendarHeader();
    
    // Отображаем календарь в соответствии с выбранным видом
    if (currentCalendarView === 'month') {
        renderMonthCalendar();
    } else {
        renderWeekCalendar();
    }
}

/**
 * Обновление заголовка календаря в соответствии с текущей датой и видом
 */
function updateCalendarHeader() {
    const monthNames = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    
    let headerText = '';
    
    if (currentCalendarView === 'month') {
        headerText = `${monthNames[month]} ${year}`;
    } else {
        // Для недельного вида находим начало и конец недели
        const weekStart = new Date(currentCalendarDate);
        const dayOfWeek = weekStart.getDay();
        const diff = weekStart.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Корректировка для недели, начинающейся с понедельника
        
        weekStart.setDate(diff);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        
        // Если неделя находится в пределах одного месяца
        if (weekStart.getMonth() === weekEnd.getMonth()) {
            headerText = `${weekStart.getDate()} - ${weekEnd.getDate()} ${monthNames[weekStart.getMonth()]} ${year}`;
        } else if (weekStart.getFullYear() === weekEnd.getFullYear()) {
            // Если неделя находится на стыке двух месяцев, но в пределах одного года
            headerText = `${weekStart.getDate()} ${monthNames[weekStart.getMonth()]} - ${weekEnd.getDate()} ${monthNames[weekEnd.getMonth()]} ${year}`;
        } else {
            // Если неделя находится на стыке двух лет
            headerText = `${weekStart.getDate()} ${monthNames[weekStart.getMonth()]} ${weekStart.getFullYear()} - ${weekEnd.getDate()} ${monthNames[weekEnd.getMonth()]} ${weekEnd.getFullYear()}`;
        }
    }
    
    document.getElementById('calendar-header').textContent = headerText;
}

/**
 * Отображение календаря в месячном виде
 */
function renderMonthCalendar() {
    const calendarContainer = document.getElementById('calendar-container');
    
    // Получаем первый день месяца
    const firstDay = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth(), 1);
    // Получаем последний день месяца
    const lastDay = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + 1, 0);
    
    // Получаем день недели для первого дня месяца (0 - воскресенье, 1 - понедельник, и т.д.)
    let firstDayOfWeek = firstDay.getDay();
    // Корректируем для недели, начинающейся с понедельника (0 - понедельник, 6 - воскресенье)
    firstDayOfWeek = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    
    // Получаем текущую дату для выделения сегодняшнего дня
    const today = new Date();
    
    // Создаем HTML для месячного календаря
    let html = '<div class="month-calendar">';
    
    // Дни недели
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    html += '<div class="calendar-weekdays">';
    weekdays.forEach(day => {
        html += `<div class="weekday">${day}</div>`;
    });
    html += '</div>';
    
    // Дни месяца
    html += '<div class="calendar-days">';
    
    // Добавляем пустые ячейки для дней до начала месяца
    for (let i = 0; i < firstDayOfWeek; i++) {
        html += '<div class="calendar-day empty"></div>';
    }
    
    // Добавляем дни месяца
    for (let day = 1; day <= lastDay.getDate(); day++) {
        const date = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth(), day);
        const isToday = date.getDate() === today.getDate() && 
                        date.getMonth() === today.getMonth() && 
                        date.getFullYear() === today.getFullYear();
        
        // Получаем мероприятия для текущего дня
        const dayEvents = calendarEvents.filter(event => {
            // Проверяем, что event.date существует и является объектом Date
            if (!event.date || !(event.date instanceof Date) || isNaN(event.date)) {
                console.warn('Некорректная дата мероприятия:', event);
                return false;
            }
            
            // Сравнивание дат (исключаем временную часть)
            return event.date.getDate() === day && 
                   event.date.getMonth() === currentCalendarDate.getMonth() && 
                   event.date.getFullYear() === currentCalendarDate.getFullYear();
        });
        console.log(`День ${day}, мероприятий: ${dayEvents.length}`);
        
        // Проверяем, есть ли одобренные мероприятия в этот день
        const hasApprovedEvents = dayEvents.some(event => event.status === 'approved');
        
        // Добавляем соответствующие классы для дня
        let dayClass = 'calendar-day';
        if (isToday) dayClass += ' today';
        if (hasApprovedEvents) dayClass += ' has-approved-events';
        
        html += `<div class="${dayClass}" data-date="${date.toISOString().slice(0, 10)}">`;
        html += `<div class="day-header">${day}</div>`;
        html += '<div class="day-events">';
        
        // Отображаем максимум 3 мероприятия
        const displayedEvents = dayEvents.slice(0, 3);
        
        displayedEvents.forEach(event => {
            html += `
                <div class="calendar-event ${event.status}" 
                     data-event-id="${event.id}" 
                     title="${event.title} ${event.location ? '| ' + event.location : ''}">
                    ${event.title}
                </div>
            `;
        });
        
        // Если есть еще мероприятия, показываем "+X еще"
        if (dayEvents.length > 3) {
            html += `<div class="more-events">+${dayEvents.length - 3} еще</div>`;
        }
        
        html += '</div>'; // Закрываем .day-events
        html += '</div>'; // Закрываем .calendar-day
    }
    
    // Добавляем пустые ячейки для дней после окончания месяца, чтобы заполнить сетку
    const totalDays = firstDayOfWeek + lastDay.getDate();
    const rowSize = 7;
    const rows = Math.ceil(totalDays / rowSize);
    const totalCells = rows * rowSize;
    
    for (let i = totalDays; i < totalCells; i++) {
        html += '<div class="calendar-day empty"></div>';
    }
    
    html += '</div>'; // Закрываем .calendar-days
    html += '</div>'; // Закрываем .month-calendar
    
    // Вставляем HTML в контейнер
    calendarContainer.innerHTML = html;
    
    // Добавляем обработчики событий для дней и мероприятий
    setupCalendarEventHandlers();
}

/**
 * Отображение календаря в недельном виде
 */
function renderWeekCalendar() {
    const calendarContainer = document.getElementById('calendar-container');
    
    // Получаем начало текущей недели (понедельник)
    const weekStart = new Date(currentCalendarDate);
    const dayOfWeek = weekStart.getDay();
    // Корректируем для недели, начинающейся с понедельника
    const diff = weekStart.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    weekStart.setDate(diff);
    
    // Получаем текущую дату для выделения сегодняшнего дня
    const today = new Date();
    
    // Создаем HTML для недельного календаря
    let html = '<div class="week-calendar">';
    
    // Дни недели
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    
    // Заголовок с днями недели
    html += '<div class="week-header">';
    html += '<div class="week-time-header">Время</div>';
    
    for (let i = 0; i < 7; i++) {
        const dayDate = new Date(weekStart);
        dayDate.setDate(weekStart.getDate() + i);
        
        const isToday = dayDate.getDate() === today.getDate() && 
                        dayDate.getMonth() === today.getMonth() && 
                        dayDate.getFullYear() === today.getFullYear();
        
        const dayClass = isToday ? 'week-day-header today' : 'week-day-header';
        
        html += `<div class="${dayClass}">
                    <div>${weekdays[i]}</div>
                    <div>${dayDate.getDate()}/${dayDate.getMonth() + 1}</div>
                 </div>`;
    }
    
    html += '</div>'; // Закрываем .week-header
    
    // Тело недельного календаря с часами
    html += '<div class="week-body">';
    
    // Создаем строки для каждого часа с 8:00 до 20:00
    for (let hour = 8; hour < 21; hour++) {
        html += '<div class="week-row">';
        html += `<div class="week-hour">${hour}:00</div>`;
        
        // Ячейки для каждого дня недели
        for (let day = 0; day < 7; day++) {
            const dayDate = new Date(weekStart);
            dayDate.setDate(weekStart.getDate() + day);
            
            // Получаем мероприятия для текущего дня и часа
            const hourEvents = calendarEvents.filter(event => {
                // Проверяем, что event.date существует и является объектом Date
                if (!event.date || !(event.date instanceof Date) || isNaN(event.date)) {
                    console.warn('Некорректная дата мероприятия в недельном представлении:', event);
                    return false;
                }
                
                // Сравниваем даты и час
                const eventHour = event.date.getHours();
                
                const sameDayMatch = event.date.getDate() === dayDate.getDate() && 
                                    event.date.getMonth() === dayDate.getMonth() && 
                                    event.date.getFullYear() === dayDate.getFullYear();
                                    
                // Для отладки, логируем совпадения дат
                if (sameDayMatch) {
                    console.log(`Совпадение дня для мероприятия '${event.title}', час=${eventHour}, ожидаемый час=${hour}`);
                }
                
                return sameDayMatch && eventHour === hour;
            });
            
            const cellClass = hourEvents.length > 0 ? 'week-cell has-events' : 'week-cell';
            
            html += `<div class="${cellClass}" data-date="${dayDate.toISOString().slice(0, 10)}" data-hour="${hour}">`;
            
            // Отображаем мероприятия для этого часа
            hourEvents.forEach(event => {
                html += `
                    <div class="calendar-event ${event.status}" 
                         data-event-id="${event.id}" 
                         title="${event.title} ${event.location ? '| ' + event.location : ''}">
                        ${event.title}
                    </div>
                `;
            });
            
            html += '</div>'; // Закрываем .week-cell
        }
        
        html += '</div>'; // Закрываем .week-row
    }
    
    html += '</div>'; // Закрываем .week-body
    html += '</div>'; // Закрываем .week-calendar
    
    // Вставляем HTML в контейнер
    calendarContainer.innerHTML = html;
    
    // Добавляем обработчики событий для ячеек и мероприятий
    setupCalendarEventHandlers();
}

/**
 * Настройка обработчиков событий для элементов календаря
 */
function setupCalendarEventHandlers() {
    // Обработчики для мероприятий
    document.querySelectorAll('.calendar-event').forEach(eventEl => {
        eventEl.addEventListener('click', (e) => {
            e.stopPropagation(); // Предотвращаем всплытие события
            
            const eventId = parseInt(eventEl.getAttribute('data-event-id'));
            showEventDetails(eventId);
        });
    });
    
    // Обработчики для дней в месячном представлении
    document.querySelectorAll('.calendar-day:not(.empty)').forEach(dayEl => {
        dayEl.addEventListener('click', () => {
            const dateStr = dayEl.getAttribute('data-date');
            showDayEvents(dateStr);
        });
    });
    
    // Обработчики для ячеек в недельном представлении
    document.querySelectorAll('.week-cell').forEach(cellEl => {
        cellEl.addEventListener('click', () => {
            const dateStr = cellEl.getAttribute('data-date');
            const hour = cellEl.getAttribute('data-hour');
            showDayEvents(dateStr, hour);
        });
    });
}

/**
 * Отображение деталей мероприятия
 * @param {number} eventId - ID мероприятия
 */
function showEventDetails(eventId) {
    console.log(`Отображение деталей мероприятия с ID ${eventId}`);
    
    // Находим мероприятие по ID
    const event = window.myEvents.find(e => e.id === eventId);
    
    if (!event) {
        console.error(`Мероприятие с ID ${eventId} не найдено`);
        return;
    }
    
    selectedEventId = eventId;
    
    // Обновляем содержимое контейнера деталей мероприятия
    const detailsContainer = document.getElementById('event-details-container');
    const detailsTitle = document.getElementById('selected-event-title');
    const detailsContent = document.getElementById('selected-event-details');
    
    // Устанавливаем заголовок
    detailsTitle.textContent = event.title;
    
    // Форматируем дату
    const eventDate = new Date(event.startDate);
    const formattedDate = eventDate.toLocaleDateString('ru-RU', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    // Определяем класс и текст статуса
    let statusClass = '';
    let statusText = '';
    
    switch (event.status) {
        case 'pending':
            statusClass = 'warning';
            statusText = 'Ожидает подтверждения';
            break;
        case 'approved':
            statusClass = 'success';
            statusText = 'Подтверждено';
            break;
        case 'rejected':
            statusClass = 'danger';
            statusText = 'Отклонено';
            break;
        case 'completed':
            statusClass = 'info';
            statusText = 'Завершено';
            break;
        default:
            statusClass = 'secondary';
            statusText = event.status;
    }
    
    // Создаем HTML с деталями мероприятия
    let detailsHtml = `
        <div class="card-text">
            <div class="mb-3">
                <span class="badge bg-${statusClass}">${statusText}</span>
                <span class="ms-2 text-muted">${formattedDate}</span>
            </div>
            
            <p><strong>Организация:</strong> ${event.organizationName || 'Не указано'}</p>
            
            ${event.location ? `<p><strong>Место проведения:</strong> ${event.location}</p>` : ''}
            
            ${event.description ? `
                <div class="mb-3">
                    <h6>Описание:</h6>
                    <p>${event.description}</p>
                </div>
            ` : ''}
            
            ${event.contactInfo ? `
                <div class="mb-3">
                    <h6>Контактная информация:</h6>
                    <p>${event.contactInfo}</p>
                </div>
            ` : ''}
            
            <div class="mt-4">
                <button class="btn btn-primary btn-sm" onclick="document.getElementById('my-events-tab-button').click()">
                    Перейти к мероприятиям
                </button>
            </div>
        </div>
    `;
    
    // Обновляем содержимое и показываем контейнер
    detailsContent.innerHTML = detailsHtml;
    detailsContainer.style.display = 'block';
}

/**
 * Отображение мероприятий для выбранного дня
 * @param {string} dateStr - Дата в формате YYYY-MM-DD
 * @param {number} hour - Час (опционально, для недельного представления)
 */
function showDayEvents(dateStr, hour = null) {
    console.log(`Отображение мероприятий для даты ${dateStr}${hour ? `, час: ${hour}` : ''}`);
    
    // Парсим дату из строки
    const date = new Date(dateStr);
    
    // Фильтруем мероприятия для выбранного дня
    let dayEvents = calendarEvents.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate.getDate() === date.getDate() && 
               eventDate.getMonth() === date.getMonth() && 
               eventDate.getFullYear() === date.getFullYear();
    });
    
    // Если указан час, фильтруем мероприятия для этого часа
    if (hour !== null) {
        dayEvents = dayEvents.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate.getHours() === parseInt(hour);
        });
    }
    
    // Если нет мероприятий для этого дня, показываем сообщение
    if (dayEvents.length === 0) {
        document.getElementById('event-details-container').style.display = 'none';
        showAlert('Нет мероприятий на выбранную дату.', 'info');
        return;
    }
    
    // Если есть только одно мероприятие, показываем его детали
    if (dayEvents.length === 1) {
        showEventDetails(dayEvents[0].id);
        return;
    }
    
    // Если есть несколько мероприятий, показываем список
    const detailsContainer = document.getElementById('event-details-container');
    const detailsTitle = document.getElementById('selected-event-title');
    const detailsContent = document.getElementById('selected-event-details');
    
    // Форматируем дату для заголовка
    const formattedDate = date.toLocaleDateString('ru-RU', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric'
    });
    
    // Устанавливаем заголовок
    detailsTitle.textContent = `Мероприятия на ${formattedDate}`;
    
    // Создаем HTML со списком мероприятий
    let listHtml = '<div class="list-group">';
    
    dayEvents.forEach(event => {
        const eventTime = new Date(event.date).toLocaleTimeString('ru-RU', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        
        // Определяем класс для статуса
        let statusClass = '';
        switch (event.status) {
            case 'pending': statusClass = 'warning'; break;
            case 'approved': statusClass = 'success'; break;
            case 'rejected': statusClass = 'danger'; break;
            case 'completed': statusClass = 'info'; break;
            default: statusClass = 'secondary';
        }
        
        listHtml += `
            <a href="#" class="list-group-item list-group-item-action" 
               onclick="showEventDetails(${event.id}); return false;">
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1">${event.title}</h6>
                    <small>${eventTime}</small>
                </div>
                <div class="d-flex w-100 justify-content-between align-items-center">
                    <small>${event.organization || 'Организация не указана'}</small>
                    <span class="badge bg-${statusClass} rounded-pill">&nbsp;</span>
                </div>
            </a>
        `;
    });
    
    listHtml += '</div>';
    
    // Обновляем содержимое и показываем контейнер
    detailsContent.innerHTML = listHtml;
    detailsContainer.style.display = 'block';
}

/**
 * Навигация по календарю (вперед или назад)
 * @param {string} direction - Направление навигации ('prev' или 'next')
 */
function navigateCalendar(direction) {
    if (currentCalendarView === 'month') {
        // Для месячного представления - переход на месяц вперед или назад
        if (direction === 'prev') {
            currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
        } else {
            currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
        }
    } else {
        // Для недельного представления - переход на неделю вперед или назад
        const days = direction === 'prev' ? -7 : 7;
        currentCalendarDate.setDate(currentCalendarDate.getDate() + days);
    }
    
    // Перерисовываем календарь
    renderCalendar();
}

/**
 * Показать уведомление
 * @param {string} message - Текст уведомления
 * @param {string} type - Тип уведомления (success, danger, warning, info)
 */
function showAlert(message, type = 'info') {
    const alertsContainer = document.createElement('div');
    alertsContainer.className = 'position-fixed top-0 end-0 p-3';
    alertsContainer.style.zIndex = '5000';
    alertsContainer.id = 'calendar-alerts-container';
    
    if (!document.getElementById('calendar-alerts-container')) {
        document.body.appendChild(alertsContainer);
    }
    
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    
    document.getElementById('calendar-alerts-container').appendChild(alert);
    
    // Автоматически скрываем уведомление через 5 секунд
    setTimeout(() => {
        alert.classList.remove('show');
        setTimeout(() => {
            alert.remove();
        }, 300);
    }, 5000);
}

// Экспортируем функции
window.initCalendar = initCalendar;
window.renderCalendar = renderCalendar;
window.showEventDetails = showEventDetails;