/**
 * date_utils.js - Утилиты для работы с датами в платформе волонтерства
 * Date utility functions for the volunteering platform
 */

/**
 * Безопасное форматирование даты и времени
 * @param {string|Date} dateInput - Строка с датой в любом формате или объект Date
 * @param {boolean} includeTime - Включать ли время в результат
 * @returns {string} Отформатированная дата
 * 
 * Safe date and time formatting
 * @param {string|Date} dateInput - Date string in any format or Date object
 * @param {boolean} includeTime - Whether to include time in the result
 * @returns {string} Formatted date
 */
function formatDate(dateInput, includeTime = false) {
    if (!dateInput) {
        return 'Нет даты';
    }
    
    try {
        // Если передан объект Date, используем его, иначе создаем новый
        const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
        
        // Проверяем, что дата валидна
        if (isNaN(date.getTime())) {
            console.warn('Некорректная дата:', dateInput);
            return 'Некорректная дата';
        }
        
        // Настройки форматирования даты
        const dateOptions = { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        
        // Форматируем дату
        let formatted = date.toLocaleDateString('ru-RU', dateOptions);
        
        // Если нужно, добавляем время
        if (includeTime) {
            const timeOptions = { hour: '2-digit', minute: '2-digit' };
            formatted += ' ' + date.toLocaleTimeString('ru-RU', timeOptions);
        }
        
        return formatted;
    } catch (error) {
        console.error('Ошибка при форматировании даты:', error);
        return 'Ошибка даты';
    }
}

/**
 * Получить дату в формате YYYY-MM-DD для полей ввода
 * @param {Date|string} dateInput - Дата как строка или объект Date
 * @returns {string} Дата в формате YYYY-MM-DD
 * 
 * Get date in YYYY-MM-DD format for input fields
 * @param {Date|string} dateInput - Date as a string or Date object
 * @returns {string} Date in YYYY-MM-DD format
 */
function formatDateForInput(dateInput) {
    if (!dateInput) {
        return '';
    }
    
    try {
        const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
        
        if (isNaN(date.getTime())) {
            return '';
        }
        
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        
        return `${year}-${month}-${day}`;
    } catch (error) {
        console.error('Ошибка при форматировании даты для ввода:', error);
        return '';
    }
}

/**
 * Получить текущую дату
 * @returns {Date} Текущая дата
 * 
 * Get current date
 * @returns {Date} Current date
 */
function getCurrentDate() {
    return new Date();
}

/**
 * Проверить, является ли дата прошедшей
 * @param {Date|string} dateInput - Дата как строка или объект Date
 * @returns {boolean} true если дата в прошлом, иначе false
 * 
 * Check if a date is in the past
 * @param {Date|string} dateInput - Date as a string or Date object
 * @returns {boolean} true if date is in the past, false otherwise
 */
function isDateInPast(dateInput) {
    if (!dateInput) {
        return false;
    }
    
    try {
        const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
        const now = new Date();
        
        return date < now;
    } catch (error) {
        console.error('Ошибка при проверке даты:', error);
        return false;
    }
}

/**
 * Получить относительную дату (например, "2 дня назад")
 * @param {Date|string} dateInput - Дата как строка или объект Date
 * @returns {string} Относительная дата
 * 
 * Get relative date (e.g., "2 days ago")
 * @param {Date|string} dateInput - Date as a string or Date object
 * @returns {string} Relative date
 */
function getRelativeDate(dateInput) {
    if (!dateInput) {
        return 'Нет даты';
    }
    
    try {
        const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
        const now = new Date();
        
        if (isNaN(date.getTime())) {
            return 'Некорректная дата';
        }
        
        const diffTime = Math.abs(now - date);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) {
            return 'Сегодня';
        } else if (diffDays === 1) {
            return date < now ? 'Вчера' : 'Завтра';
        } else if (diffDays < 7) {
            return date < now ? `${diffDays} дн. назад` : `Через ${diffDays} дн.`;
        } else {
            return formatDate(date);
        }
    } catch (error) {
        console.error('Ошибка при получении относительной даты:', error);
        return 'Ошибка даты';
    }
}

// Глобальные функции для доступа из других файлов
window.formatDate = formatDate;
window.formatDateForInput = formatDateForInput;
window.getCurrentDate = getCurrentDate;
window.isDateInPast = isDateInPast;
window.getRelativeDate = getRelativeDate;