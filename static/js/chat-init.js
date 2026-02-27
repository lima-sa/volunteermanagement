/**
 * Скрипт для инициализации и соединения функциональности чата между разными js-файлами
 */

// Объявляем глобальный объект чата
window.ChatModule = {
    // Инициализирует чат для указанной комнаты
    init: function(chatRoomId) {
        console.log(`Инициализация чата для комнаты: ${chatRoomId}`);
        if (typeof debugLog === 'function') {
            debugLog(`Инициализация чата: ${chatRoomId}`);
        }

        // Сохраняем ID текущей комнаты в глобальной переменной
        window.currentChatRoomId = chatRoomId;

        try {
            // Загружаем историю сообщений
            this.loadHistory(chatRoomId);

            // Получаем информацию о чат-комнате
            this.loadRoomInfo(chatRoomId);

            // Инициализируем WebSocket соединение
            this.connectWebSocket(chatRoomId);

            // Настраиваем обработчики событий интерфейса
            this.setupChatUI();

            if (typeof debugLog === 'function') {
                debugLog('Чат успешно инициализирован');
            }
        } catch (error) {
            console.error('Ошибка при инициализации чата:', error);
            if (typeof debugLog === 'function') {
                debugLog(`Ошибка инициализации чата: ${error.message}`);
            }
            const chatContainer = document.querySelector('.chat-container');
            if (chatContainer) {
                chatContainer.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <h5><i class="fas fa-exclamation-triangle"></i> Ошибка инициализации чата</h5>
                        <p>${error.message}</p>
                        <button class="btn btn-sm btn-danger mt-2" onclick="location.reload()">
                            <i class="fas fa-sync-alt"></i> Перезагрузить страницу
                        </button>
                    </div>
                `;
            }
        }
    },

    // Загружает историю сообщений для чата
    loadHistory: function(chatRoomId) {
        console.log(`Загрузка истории чата для комнаты ${chatRoomId}`);

        // Временное сообщение загрузки
        document.getElementById('chat-messages').innerHTML = `
            <div class="text-center p-3">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка сообщений...</span>
                </div>
                <p class="mt-2">Загрузка истории сообщений...</p>
            </div>
        `;

        // В реальной реализации здесь будет асинхронный запрос к API
        // Для примера просто эмулируем загрузку
        setTimeout(() => {
            document.getElementById('chat-messages').innerHTML = `
                <div class="chat-message">
                    <div class="message-header">
                        <span class="message-username">Система</span>
                        <span class="message-time">${new Date().toLocaleTimeString()}</span>
                    </div>
                    <div class="message-content">
                        Добро пожаловать в чат! Здесь будет отображаться история сообщений.
                    </div>
                </div>
            `;
        }, 1000);
    },

    // Загружает информацию о чат-комнате
    loadRoomInfo: function(chatRoomId) {
        console.log(`Загрузка информации о комнате ${chatRoomId}`);
        // Здесь будет асинхронный запрос к API для получения информации о комнате
    },

    // Устанавливает WebSocket соединение
    connectWebSocket: function(chatRoomId) {
        console.log(`Установка WebSocket соединения для комнаты ${chatRoomId}`);
        // Здесь будет код для установки WebSocket соединения
    },

    // Настраивает UI элементы чата
    setupChatUI: function() {
        console.log('Настройка интерфейса чата');
        const messageForm = document.getElementById('chat-message-form');
        if (messageForm) {
            messageForm.addEventListener('submit', function(e) {
                e.preventDefault();
                const messageInput = document.getElementById('chat-message-input');
                const message = messageInput.value.trim();
                if (message) {
                    // Здесь будет код отправки сообщения
                    console.log('Отправка сообщения:', message);

                    // Очищаем поле ввода
                    messageInput.value = '';
                }
            });
        }
    },

    // Удаляет чат-комнату
    deleteRoom: function(roomId) {
        if (!confirm('Вы уверены, что хотите удалить этот чат? Это действие нельзя отменить.')) {
            return;
        }

        console.log(`Удаление чат-комнаты ${roomId}`);
        // Здесь будет код для удаления чат-комнаты через API

        // Для примера просто перезагружаем страницу
        setTimeout(() => {
            window.location.reload();
        }, 1000);
    }
};

console.log('ChatModule инициализирован:', window.ChatModule);

// Обработчики событий, которые должны быть доступны через глобальную область видимости
window.selectChat = function(roomId) {
    console.log(`Выбор чата с ID ${roomId}`);
    window.ChatModule.init(roomId);
};

window.deleteChat = function(roomId) {
    console.log(`Удаление чата с ID ${roomId}`);
    window.ChatModule.deleteRoom(roomId);
};