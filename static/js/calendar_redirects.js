/**
 * Файл с перенаправлениями для календаря
 * Содержит заглушки функций, которые перенаправляют на новую реализацию в volunteer_calendar_clean.js
 * Это позволяет обеспечить обратную совместимость со старым кодом
 */

/**
 * Функция инициализации календаря
 * @deprecated Используйте window.initCleanCalendar
 */
function initCalendar() {
    console.log('Перенаправление: initCalendar -> window.initCleanCalendar');
    if (typeof window.initCleanCalendar === 'function') {
        window.initCleanCalendar();
    } else {
        console.error('Функция window.initCleanCalendar не найдена');
    }
}

/**
 * Отображение календаря
 * @param {string} view - Вид календаря ('month' или 'week')
 * @deprecated Используйте window.displayCalendarClean
 */
function displayCalendar(view) {
    console.log('Перенаправление: displayCalendar -> window.displayCalendarClean');
    if (typeof window.displayCalendarClean === 'function') {
        window.displayCalendarClean(view);
    } else {
        console.error('Функция window.displayCalendarClean не найдена');
    }
}

/**
 * Отображение месячного календаря
 * @deprecated Используйте window.displayCalendarClean с параметром 'month'
 */
function displayMonthCalendar() {
    console.log('Перенаправление: displayMonthCalendar -> window.displayCalendarClean("month")');
    if (typeof window.displayCalendarClean === 'function') {
        window.displayCalendarClean('month');
    } else {
        console.error('Функция window.displayCalendarClean не найдена');
    }
}

/**
 * Отображение недельного календаря
 * @deprecated Используйте window.displayCalendarClean с параметром 'week'
 */
function displayWeekCalendar() {
    console.log('Перенаправление: displayWeekCalendar -> window.displayCalendarClean("week")');
    if (typeof window.displayCalendarClean === 'function') {
        window.displayCalendarClean('week');
    } else {
        console.error('Функция window.displayCalendarClean не найдена');
    }
}

/**
 * Навигация по календарю
 * @param {string} direction - Направление навигации ('prev' или 'next')
 * @deprecated Используйте window.navigateCalendar
 */
function navigateCalendar(direction) {
    console.log('Перенаправление: navigateCalendar -> window.navigateCalendar');
    if (typeof window.navigateCalendar === 'function') {
        window.navigateCalendar(direction);
    } else {
        console.error('Функция window.navigateCalendar не найдена');
    }
}

/**
 * Добавление тестовых событий в календарь
 * @deprecated Функция больше не используется
 */
function addTestEvents() {
    console.log('Функция addTestEvents устарела и не делает ничего');
    return; // Не делаем ничего
}

/**
 * Подсветка ячеек календаря с одобренными событиями
 * @deprecated Функционал перенесен в volunteer_calendar_clean.js
 */
function highlightApprovedEventCells() {
    console.log('Перенаправление функционала подсветки ячеек в новую реализацию');
    return; // Не делаем ничего
}

console.log('Загружены перенаправления функций календаря');