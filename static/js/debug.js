/**
 * Debug utilities for the volunteering platform
 */

/**
 * Enable debug mode
 */
const DEBUG_MODE = true;

/**
 * Log debug message to the console
 * @param {string} message - The message to log
 * @param {*} data - Optional data to log
 */
function debugLog(message, data = null) {
    if (DEBUG_MODE) {
        if (data) {
            console.log(`[DEBUG] ${message}`, data);
        } else {
            console.log(`[DEBUG] ${message}`);
        }
    }
}

/**
 * Track function execution time
 * @param {string} functionName - The name of the function being timed
 * @param {Function} fn - The function to execute
 * @param {Array} args - Arguments to pass to the function
 * @returns {*} - The result of the function
 */
async function timeFunction(functionName, fn, ...args) {
    if (!DEBUG_MODE) {
        return fn(...args);
    }

    const start = performance.now();
    try {
        const result = await fn(...args);
        const end = performance.now();
        console.log(`[DEBUG] Function ${functionName} executed in ${(end - start).toFixed(2)}ms`);
        return result;
    } catch (error) {
        const end = performance.now();
        console.error(`[DEBUG] Function ${functionName} failed after ${(end - start).toFixed(2)}ms`, error);
        throw error;
    }
}

/**
 * Add a debug element to the page
 * @param {string} containerId - The ID of the container to add the debug element to
 * @param {string} message - The debug message
 */
function addDebugElement(containerId, message) {
    if (!DEBUG_MODE) return;

    let container = document.getElementById(containerId);
    if (!container) {
        // Если контейнер не найден, добавляем в debug-container
        container = document.getElementById('debug-container');
    }

    if (!container) {
        // Если debug-container тоже не найден, и мы включены в странице организации,
        // создаем его в chats-tab
        if (document.getElementById('chats-tab')) {
            container = document.createElement('div');
            container.id = 'debug-container';
            container.className = 'debug-container position-fixed bottom-0 end-0 m-3 p-3 bg-dark text-light rounded';
            container.style.maxWidth = '400px';
            container.style.maxHeight = '300px';
            container.style.overflowY = 'auto';
            container.style.zIndex = '1050';
            container.style.opacity = '0.9';
            container.style.fontSize = '0.8rem';
            document.getElementById('chats-tab').appendChild(container);
        } else {
            // Возвращаемся, если никакой контейнер не найден
            return; 
        }
    }

    const now = new Date();
    const timestamp = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

    const debugElement = document.createElement('div');
    debugElement.className = 'debug-element';
    debugElement.style.fontSize = '0.8rem';
    debugElement.style.padding = '0.3rem';
    debugElement.style.marginBottom = '0.3rem';
    debugElement.style.borderLeft = '3px solid #ffc107';
    debugElement.style.paddingLeft = '0.5rem';
    debugElement.innerHTML = `<span class="text-muted">[${timestamp}]</span> ${message}`;

    // Используем возможность выбора, куда добавлять элемент
    if (container.id === 'debug-container') {
        container.appendChild(debugElement); // Добавляем в конец для debug-container

        // Прокручиваем до последнего элемента
        container.scrollTop = container.scrollHeight;
    } else {
        container.prepend(debugElement); // Добавляем в начало для других контейнеров

        // Auto-remove after 10 seconds для стандартных контейнеров
        setTimeout(() => {
            if (debugElement.parentNode) {
                debugElement.remove();
            }
        }, 10000);
    }

    return debugElement;
}