/**
 * Общие служебные функции для всей платформы волонтерства
 * Common utility functions shared across the volunteering platform
 */

/**
 * Показать оповещение пользователю
 * @param {string} message - Сообщение для отображения
 * @param {string} type - Тип оповещения (success, danger, warning, info)
 * @param {number} duration - Продолжительность показа оповещения (в мс), по умолчанию 5000мс
 * 
 * Show an alert message to the user
 * @param {string} message - The message to display
 * @param {string} type - Alert type (success, danger, warning, info)
 * @param {number} duration - How long to show the alert (in ms), default 5000ms
 */
function showAlert(message, type = 'info', duration = 5000) {
    console.log('Showing alert:', message, type);
    
    // Создаем контейнер для оповещений, если он не существует
    // Create alert container if it doesn't exist
    let alertContainer = document.getElementById('alert-container');

    if (!alertContainer) {
        alertContainer = document.createElement('div');
        alertContainer.id = 'alert-container';
        alertContainer.style.position = 'fixed';
        alertContainer.style.top = '20px';
        alertContainer.style.right = '20px';
        alertContainer.style.zIndex = '9999';
        alertContainer.style.maxWidth = '350px';
        document.body.appendChild(alertContainer);
        console.log('Alert container created');
    }

    // Создаем элемент оповещения
    // Create the alert element
    const alertEl = document.createElement('div');
    alertEl.className = `alert alert-${type} alert-dismissible fade show`;
    alertEl.role = 'alert';

    alertEl.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;

    // Добавляем оповещение в контейнер
    // Add the alert to the container
    alertContainer.appendChild(alertEl);

    // Автоматически скрываем оповещение после указанной задержки
    // Auto-dismiss after the specified duration
    if (duration > 0) {
        setTimeout(() => {
            alertEl.classList.remove('show');
            setTimeout(() => {
                alertEl.remove();
            }, 250);
        }, duration);
    }
    
    console.log('Alert element added to container:', alertEl);
    
    // Для отладки: явно проверяем что алерт добавлен в DOM
    setTimeout(() => {
        if (document.contains(alertEl)) {
            console.log('Alert is in the DOM');
        } else {
            console.warn('Alert is NOT in the DOM!');
        }
    }, 100);
}

/**
 * Format a date for display
 * @param {string} dateString - ISO date string
 * @param {boolean} includeTime - Whether to include time
 * @param {string} locale - The locale to use for formatting (default is Russian)
 * @returns {string} Formatted date string
 */
function formatDate(dateString, includeTime = false, locale = 'ru-RU') {
    if (!dateString) return 'Нет даты';

    // Try to parse the date string
    const date = new Date(dateString);
    
    // Check if the result is a valid date
    if (isNaN(date.getTime())) {
        console.warn('Invalid date string:', dateString);
        return 'Некорректная дата';
    }
    
    // Configuration for date formatting
    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    };

    if (includeTime) {
        options.hour = '2-digit';
        options.minute = '2-digit';
    }

    try {
        return date.toLocaleDateString(locale, options);
    } catch (error) {
        console.error('Error formatting date:', error);
        // Fallback to a simple format in case of errors
        return date.toISOString().split('T')[0];
    }
}

/**
 * Безопасное форматирование даты и времени
 * @param {string} dateString - Строка с датой в любом формате
 * @param {boolean} includeTime - Включать ли время
 * @returns {string} Отформатированная дата
 *
 * Safe date and time formatting
 * @param {string} dateString - Date string in any format
 * @param {boolean} includeTime - Whether to include time
 * @returns {string} Formatted date
 */
function safeFormatDate(dateString, includeTime = false) {
    if (!dateString) return 'Нет даты';
    
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) {
            return 'Некорректная дата';
        }
        
        // Format date in Russian locale
        const dateOptions = { year: 'numeric', month: 'long', day: 'numeric' };
        let formatted = date.toLocaleDateString('ru-RU', dateOptions);
        
        // Add time if requested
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
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
function escapeHtml(str) {
    if (!str) return '';

    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

/**
 * Get query parameters from the URL
 * @param {string} param - Parameter name to retrieve
 * @returns {string|null} Parameter value or null if not found
 */
function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

/**
 * Create a debounced function
 * @param {Function} func - Function to debounce
 * @param {number} wait - Debounce wait time in ms
 * @returns {Function} Debounced function
 */
function debounce(func, wait = 300) {
    let timeout;

    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };

        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Format a price or number with commas
 * @param {number} number - Number to format
 * @returns {string} Formatted number
 */
function formatNumber(number) {
    return new Intl.NumberFormat('en-US').format(number);
}

/**
 * Truncate text to a certain length and add ellipsis
 * @param {string} text - Text to truncate
 * @param {number} length - Maximum length
 * @returns {string} Truncated text
 */
function truncateText(text, length = 100) {
    if (!text) return '';
    if (text.length <= length) return text;

    return text.substring(0, length) + '...';
}

/**
 * Capitalize first letter of each word
 * @param {string} str - String to capitalize
 * @returns {string} Capitalized string
 */
function capitalizeWords(str) {
    if (!str) return '';

    return str.replace(/\b\w/g, char => char.toUpperCase());
}

/**
 * Check if a string is a valid email
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid email
 */
function isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

/**
 * Check if a string is a valid URL
 * @param {string} url - URL to validate
 * @returns {boolean} True if valid URL
 */
function isValidUrl(url) {
    if (!url) return false;

    try {
        new URL(url);
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * Get today's date in YYYY-MM-DD format for input fields
 * @returns {string} Today's date in YYYY-MM-DD format
 */
function getTodayFormatted() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

/**
 * Get a date X days in the future in YYYY-MM-DD format
 * @param {number} days - Number of days in the future
 * @returns {string} Future date in YYYY-MM-DD format
 */
function getFutureDateFormatted(days = 30) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    const year = futureDate.getFullYear();
    const month = String(futureDate.getMonth() + 1).padStart(2, '0');
    const day = String(futureDate.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

/**
 * Check if the user's device is mobile
 * @returns {boolean} True if mobile device
 */
function isMobileDevice() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

// Document ready handler
document.addEventListener('DOMContentLoaded', function() {
    // Check for URL parameters that might need to trigger alerts
    const errorMessage = getQueryParam('error');
    if (errorMessage) {
        showAlert(decodeURIComponent(errorMessage), 'danger');
    }

    const successMessage = getQueryParam('success');
    if (successMessage) {
        showAlert(decodeURIComponent(successMessage), 'success');
    }

    // Check for expired session parameter
    const expired = getQueryParam('expired');
    if (expired === 'true') {
        showAlert('Your session has expired. Please login again.', 'warning');
    }

    // Initialize any tooltips
    if (typeof bootstrap !== 'undefined' && bootstrap.Tooltip) {
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        tooltipTriggerList.map(function(tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }
});
