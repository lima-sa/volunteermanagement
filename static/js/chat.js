/**
 * chat.js - Модуль чата для волонтерской платформы
 * Простая реализация чата между волонтерами и организациями
 * Версия: 4.0
 */
console.log('chat.js v4.0 загружен успешно!');

// Очистка любых существующих обработчиков и объектов перед реинициализацией
if (window.ChatModule) {
    console.warn('Удаление старого ChatModule');
    delete window.ChatModule;
}

// Экспортируем функции в глобальную область видимости сразу
window.initChat = initChat;
window.deleteChat = deleteChat;

// Глобальные переменные для хранения состояния чата
let chatWebSocket = null;        // Соединение WebSocket
let currentChatId = null;        // ID текущего открытого чата
let chatMessages = [];           // Сообщения в текущем чате
let currentUserId = null;        // ID текущего пользователя
let chatParticipants = [];       // Участники текущего чата
let chatInitialized = false;     // Флаг инициализации чата

/**
 * Инициализация чата
 * @param {number} chatId - ID чата для загрузки
 * 
 * Initialize chat
 * @param {number} chatId - Chat ID to load
 */
function initChat(chatId) {
    console.log('Инициализация чата:', chatId);

    try {
        if (!chatId) {
            throw new Error('ID чата не указан');
        }

        // Преобразуем chatId в число, если он был передан как строка
        const numericChatId = parseInt(chatId);
        if (isNaN(numericChatId)) {
            console.error('Некорректный формат ID чата:', chatId);
            throw new Error('Некорректный формат ID чата');
        }

        const role = getUserRole();
        if (!role) {
            throw new Error('Пользователь не авторизован');
        }

        // Убедимся, что токены синхронизированы
        const authToken = localStorage.getItem('authToken');
        if (authToken && !localStorage.getItem('token')) {
            localStorage.setItem('token', authToken);
            console.log('Синхронизирован token с authToken для WebSocket');
        }

        // Сохраняем ID текущего чата
        currentChatId = numericChatId;

        // Проверяем доступность контейнеров чата
        const chatContainer = document.querySelector('.chat-container');

        // Безопасно активируем контейнер чата
        if (chatContainer) {
            // Безопасно устанавливаем display
            try {
                chatContainer.style.display = 'block';
                console.log('Контейнер чата отображен при инициализации');
            } catch (err) {
                console.error('Ошибка при отображении контейнера чата:', err);
            }
        } else {
            console.error('Контейнер чата не найден при инициализации');

            // Если контейнер не найден, это критическая ошибка
            showAlert('Ошибка при инициализации чата: не найден контейнер', 'danger');
            throw new Error('Контейнер чата не найден при инициализации');
        }

        // Загружаем сообщения и информацию о чате (с показом спиннера)
        // Перед вызовом setupChatForm(), так как в loadChatData() обновляется DOM
        loadChatData(numericChatId, true);

        // Настраиваем обработчики событий формы - только после загрузки данных
        setTimeout(() => {
            setupChatForm();
        }, 100);

        // Подключаемся к WebSocket
        connectWebSocket(numericChatId);

        // Настраиваем периодическое обновление сообщений (каждые 10 секунд)
        if (window.chatUpdateInterval) {
            clearInterval(window.chatUpdateInterval);
        }

        window.chatUpdateInterval = setInterval(() => {
            console.log('Автоматическое обновление сообщений чата');
            loadChatData(numericChatId);
        }, 10000);

    } catch (error) {
        console.error('Ошибка при инициализации чата:', error);
        showAlert('Ошибка при загрузке чата: ' + error.message, 'danger');
    }
}

/**
 * Загрузка данных чата (сообщения, информация о чате)
 * @param {number} chatId - ID чата
 * @param {boolean} isInitialLoad - Если true, то это первичная загрузка с показом спиннера
 */
async function loadChatData(chatId, isInitialLoad = false) {
    try {
        // Сначала проверяем доступность контейнера чата
        const chatContainer = document.querySelector('.chat-container');
        if (chatContainer) {
            try {
                chatContainer.style.display = 'block';
                console.log('Контейнер чата активирован при загрузке данных');
            } catch (err) {
                console.error('Ошибка при отображении контейнера чата:', err);
            }
        } else {
            console.error('Контейнер чата не найден при загрузке данных');
            return; // Выходим, так как без контейнера чата невозможно отобразить сообщения
        }

        const role = getUserRole();
        if (!role) {
            throw new Error('Пользователь не авторизован');
        }

        // Показываем загрузку только при первичной загрузке
        if (isInitialLoad) {
            const messagesContainer = document.getElementById('chat-messages');
            if (messagesContainer) {
                messagesContainer.innerHTML = '<div class="text-center my-3"><div class="spinner-border text-primary"></div></div>';
            }
        }

        // Загружаем информацию о чате
        const chatInfo = await apiRequest(`/api/${role}/chats/${chatId}`);
        console.log('Информация о чате:', chatInfo);

        // Получаем ID текущего пользователя, если он еще не установлен
        if (!currentUserId) {
            const userProfile = await apiRequest(`/api/${role}/profile`);
            currentUserId = userProfile.id || userProfile.userId;
            console.log('ID текущего пользователя:', currentUserId);
        }

        // Сохраняем участников чата
        chatParticipants = chatInfo.participants || [];

        // Загружаем сообщения, используя новую функцию
        await loadChatMessages(chatId);
        console.log('Загружено сообщений:', chatMessages.length);

        // Отображаем информацию о чате (шапка)
        try {
            displayChatInfo(chatInfo);
        } catch (err) {
            console.error('Ошибка при отображении информации о чате:', err);
        }

        // Отображаем сообщения
        try {
            displayChatMessages();
        } catch (err) {
            console.error('Ошибка при отображении сообщений:', err);
        }

        // Прокрутка к последнему сообщению
        try {
            const messagesContainer = document.getElementById('chat-messages');
            if (messagesContainer) {
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
        } catch (err) {
            console.error('Ошибка при прокрутке к последнему сообщению:', err);
        }

        // Убедимся, что форма отображается и инициализирована
        setTimeout(() => {
            try {
                const formCard = document.getElementById('chat-form-card');
                if (formCard) {
                    formCard.style.display = 'block';
                    console.log('Форма отображается после загрузки данных');
                } else {
                    console.error('Карточка формы ввода сообщений не найдена после загрузки данных');
                }

                setupChatForm();
            } catch (err) {
                console.error('Ошибка при настройке формы отправки сообщений:', err);
            }

            // Помечаем чат как инициализированный
            chatInitialized = true;
        }, 100);

    } catch (error) {
        console.error('Ошибка при загрузке данных чата:', error);
        showAlert('Не удалось загрузить данные чата: ' + error.message, 'danger');
    }
}

/**
 * Отображение информации о чате в заголовке
 * @param {Object} chatInfo - Информация о чате
 */
function displayChatInfo(chatInfo) {
    const headerElement = document.getElementById('chat-header');
    if (!headerElement) {
        console.error('Не найден элемент заголовка чата (#chat-header)');
        return;
    }

    const participantsCount = chatInfo.participants ? chatInfo.participants.length : 0;

    // Обновляем только содержимое заголовка, не затрагивая другие элементы
    headerElement.innerHTML = `
        <div class="d-flex justify-content-between align-items-center p-3">
            <div>
                <h5 class="mb-0">${escapeHtml(chatInfo.name)}</h5>
                ${chatInfo.eventTitle ? `<small class="text-muted">Мероприятие: ${escapeHtml(chatInfo.eventTitle)}</small>` : ''}
            </div>
            <div>
                <span class="badge bg-primary rounded-pill me-2" id="chat-participants-count">
                    <i class="fas fa-users"></i> ${participantsCount}
                </span>
                <button type="button" class="btn btn-danger" onclick="deleteChat(${chatInfo.id})">
                    <i class="fas fa-trash"></i> Удалить чат
                </button>
            </div>
        </div>
    `;

    // Проверяем, что форма отправки сообщений видима
    const formCard = document.getElementById('chat-form-card');
    if (formCard) {
        formCard.style.display = 'block';
    } else {
        console.error('Не найдена карточка формы отправки сообщений (#chat-form-card)');
    }

    // Отображаем список участников, если есть сайдбар
    const sidebarElement = document.querySelector('.chat-sidebar');
    if (sidebarElement && chatInfo.participants) {
        let html = `<h6 class="chat-participants-title">Участники (${participantsCount})</h6>`;

        chatInfo.participants.forEach(participant => {
            html += `
                <div class="chat-participant" data-user-id="${participant.id}">
                    <div class="participant-name">${escapeHtml(participant.username)}</div>
                    <span class="badge ${getRoleBadgeClass(participant.role)}">${getRoleLabel(participant.role)}</span>
                </div>
            `;
        });

        sidebarElement.innerHTML = html;
    }

    // Проверяем и настраиваем форму отправки сообщений
    setupChatForm();
}

/**
 * Отображение сообщений чата
 */
function displayChatMessages() {
    const messagesContainer = document.getElementById('chat-messages');
    if (!messagesContainer) {
        console.error('Не найден контейнер сообщений');
        return;
    }

    // Если чат еще не инициализирован, проверим и настроим форму
    if (!chatInitialized) {
        console.log('Первая инициализация чата, настраиваем форму');
        setupChatForm();
    }

    // Проверяем, что форма все еще существует (для диагностики)
    const messageForm = document.getElementById('chat-message-form');
    const messageInput = document.getElementById('chat-message-input');
    const formCard = document.getElementById('chat-form-card');

    console.log('Статус элементов формы:', {
        messageForm: messageForm ? 'найден' : 'не найден',
        messageInput: messageInput ? 'найден' : 'не найден',
        formCard: formCard ? 'найден' : 'не найден',
        formCardVisible: formCard ? formCard.style.display : 'н/д'
    });

    // Показываем сообщение, если нет сообщений
    if (!chatMessages || chatMessages.length === 0) {
        messagesContainer.innerHTML = '<div class="text-center my-5 text-muted">В этом чате еще нет сообщений</div>';
        return;
    }

    // Очистим от дубликатов по ID
    const uniqueMessagesMap = new Map();

    // Для каждого сообщения добавляем его в Map, используя ID как ключ
    chatMessages.forEach(message => {
        const id = message.id || message.Id || `temp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        uniqueMessagesMap.set(id.toString(), message);
    });

    // Преобразуем обратно в массив
    const uniqueMessages = Array.from(uniqueMessagesMap.values());

    // Сортируем сообщения по времени создания (от старых к новым)
    const sortedMessages = uniqueMessages.sort((a, b) => {
        const timeA = new Date(a.created || a.createdAt || a.Created || a.CreatedAt || 0);
        const timeB = new Date(b.created || b.createdAt || b.Created || b.CreatedAt || 0);
        return timeA - timeB; // От старых к новым (снизу вверх)
    });

    let html = '';

    sortedMessages.forEach(message => {
        // Проверка на существование userId и правильное сравнение с currentUserId
        const userId = message.userId || message.user_id || message.UserID;
        const isOwnMessage = userId && (userId.toString() === currentUserId.toString());
        const messageClass = isOwnMessage ? 'chat-message chat-message-own' : 'chat-message';

        // Получаем ID сообщения или создаем временный, если его нет
        const messageId = message.id || message.Id || `temp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

        // Извлекаем содержимое сообщения (поле может называться message или content)
        const messageContent = message.content || message.message || message.Message || '';

        // Извлекаем дату создания (поле может называться createdAt или created)
        const createdDate = message.createdAt || message.created || message.Created || message.CreatedAt || new Date().toISOString();

        console.log('Отображение сообщения:', {
            id: messageId,
            content: messageContent,
            created: createdDate,
            username: message.username || 'Неизвестный'
        });

        html += `
            <div class="${messageClass}" data-message-id="${messageId}">
                <div class="message-header">
                    <div class="message-author">${escapeHtml(message.username || 'Неизвестный')}</div>
                    <span class="badge ${getRoleBadgeClass(message.userRole)}">${getRoleLabel(message.userRole)}</span>
                    <div class="message-time">${formatDate(createdDate, true)}</div>
                </div>
                <div class="message-content">${formatMessageText(messageContent)}</div>
            </div>
        `;
    });

    // Создаем временный контейнер для сообщений
    const tempContainer = document.createElement('div');
    tempContainer.innerHTML = html;

    // Очищаем существующий контейнер сообщений и добавляем новые сообщения
    messagesContainer.innerHTML = '';
    while (tempContainer.firstChild) {
        messagesContainer.appendChild(tempContainer.firstChild);
    }

    // Прокручиваем к последнему сообщению
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    // Отмечаем сообщения как прочитанные
    const lastMessage = sortedMessages[sortedMessages.length - 1];
    if (lastMessage && lastMessage.id) {
        markMessagesAsRead(lastMessage.id);
    }
}

/**
 * Настройка обработчиков формы отправки сообщений
 * @return {boolean} true если форма инициализирована успешно, false в противном случае
 */
function setupChatForm() {
    // Ищем форму и поле ввода
    const messageForm = document.getElementById('chat-message-form');
    const messageInput = document.getElementById('chat-message-input');
    const formCard = document.getElementById('chat-form-card');

    // Проверяем, что все нужные элементы существуют
    if (!messageForm || !messageInput || !formCard) {
        console.error('Не удалось найти все необходимые элементы формы', {
            messageForm: messageForm ? 'найден' : 'не найден',
            messageInput: messageInput ? 'найден' : 'не найден',
            formCard: formCard ? 'найден' : 'не найден'
        });
        return false;
    }

    // Если форма уже была инициализирована, пропускаем
    if (messageForm.getAttribute('data-initialized') === 'true') {
        console.log('Форма уже инициализирована, пропускаем настройку');
        return true;
    }

    console.log('Настройка обработчиков формы отправки сообщений');

    // Проверяем видимость карточки формы
    formCard.style.display = 'block';

    // Настраиваем обработчик отправки формы
    messageForm.addEventListener('submit', function(e) {
        e.preventDefault();
        sendChatMessage();
    });

    // Настраиваем обработчик Ctrl+Enter для отправки
    messageInput.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 'Enter') {
            e.preventDefault();
            sendChatMessage();
        }
    });

    // Автоматическое изменение высоты поля ввода
    messageInput.addEventListener('input', function() {
        this.style.height = 'auto';
        const newHeight = Math.min(this.scrollHeight, 100);
        this.style.height = newHeight + 'px';
    });

    // Помечаем форму как инициализированную
    messageForm.setAttribute('data-initialized', 'true');
    console.log('Форма отправки сообщений успешно инициализирована');

    return true;
}

/**
 * Отправка сообщения в чат
 */
async function sendChatMessage() {
    const messageInput = document.getElementById('chat-message-input');
    if (!messageInput) {
        console.error('Поле ввода сообщения не найдено');
        return;
    }

    const messageText = messageInput.value.trim();
    if (!messageText) return;

    if (!currentChatId) {
        showAlert('Ошибка: ID чата не определен', 'danger');
        return;
    }

    // Преобразуем ID чата в число
    const chatRoomId = parseInt(currentChatId);
    const role = getUserRole();
    const username = localStorage.getItem('username') || 'Текущий пользователь';
    
    console.log(`Отправка сообщения в чат ${chatRoomId}, роль: ${role}, текст: ${messageText.substring(0, 20)}...`);

    // Сначала очищаем поле ввода для лучшего UX
    messageInput.value = '';
    messageInput.style.height = 'auto';
    
    try {
        messageInput.focus();
    } catch (e) {
        console.error('Ошибка при восстановлении фокуса:', e);
    }

    // Создаем временное сообщение для отображения
    const tempId = `temp-${Date.now()}`;
    const tempMessage = {
        id: tempId,
        userId: currentUserId,
        chatRoomId: chatRoomId,
        message: messageText,
        content: messageText,
        created: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        username: username,
        userRole: role,
        isTemp: true
    };

    // Добавляем временное сообщение
    chatMessages.push(tempMessage);
    displayChatMessages();
    
    // Используем только HTTP API для надежности
    try {
        console.log(`Отправка через HTTP: /api/${role}/chats/${chatRoomId}/messages`);
        
        const authToken = localStorage.getItem('authToken');
        const response = await fetch(`/api/${role}/chats/${chatRoomId}/messages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                message: messageText
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error(`Ошибка HTTP ${response.status}: ${errorText}`);
            throw new Error(`Ошибка сервера: ${response.status}`);
        }
        
        // Получаем результат отправки
        const result = await response.json();
        console.log('Сообщение успешно отправлено, ответ сервера:', result);
        
        // Заменяем временное сообщение постоянным
        if (result && result.id) {
            // Находим временное сообщение и удаляем его
            const tempIndex = chatMessages.findIndex(msg => msg.id === tempId);
            if (tempIndex !== -1) {
                chatMessages.splice(tempIndex, 1);
            }
            
            // Добавляем настоящее сообщение от сервера
            chatMessages.push({
                id: result.id,
                userId: currentUserId,
                chatRoomId: chatRoomId,
                message: messageText,
                content: messageText,
                created: result.created || result.createdAt || new Date().toISOString(),
                username: username,
                userRole: role
            });
            
            // Обновляем отображение
            displayChatMessages();
        }
        
        // Перезагружаем сообщения чата для синхронизации
        setTimeout(() => {
            if (currentChatId === chatRoomId) {
                loadChatMessages(chatRoomId);
            }
        }, 1000);
        
    } catch (error) {
        console.error('Ошибка при отправке сообщения:', error);
        showAlert(`Ошибка при отправке сообщения: ${error.message}`, 'danger');
        
        // Помечаем временное сообщение как ошибочное
        const tempIndex = chatMessages.findIndex(msg => msg.id === tempId);
        if (tempIndex !== -1) {
            chatMessages[tempIndex].error = true;
            chatMessages[tempIndex].message += ' (ошибка отправки)';
            displayChatMessages();
        }
    }
}

/**
 * Загрузка сообщений чата с сервера
 * @param {number} chatId - ID чата
 * @returns {Promise<Array>} Массив сообщений
 */
async function loadChatMessages(chatId) {
    if (!chatId) {
        console.error('ID чата не указан для загрузки сообщений');
        return [];
    }
    
    const role = getUserRole();
    if (!role) {
        console.error('Роль пользователя не определена');
        return [];
    }
    
    try {
        console.log(`Загрузка сообщений чата ${chatId}...`);
        
        // Получаем сообщения напрямую через fetch для большей надежности
        const authToken = localStorage.getItem('authToken');
        const response = await fetch(`/api/${role}/chats/${chatId}/messages`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`Ошибка HTTP ${response.status} при загрузке сообщений`);
        }
        
        const messages = await response.json();
        console.log(`Получено ${messages.length} сообщений от сервера`);
        
        // Обновляем список сообщений
        if (chatMessages.length > 0) {
            // Сохраняем временные сообщения
            const tempMessages = chatMessages.filter(msg => msg.isTemp);
            
            // Создаем Map для удаления дубликатов
            const messageMap = new Map();
            
            // Добавляем сообщения с сервера в Map
            messages.forEach(msg => {
                if (msg.id) {
                    messageMap.set(msg.id.toString(), msg);
                }
            });
            
            // Добавляем временные сообщения обратно, если они еще не отображены на сервере
            tempMessages.forEach(tempMsg => {
                messageMap.set(tempMsg.id, tempMsg);
            });
            
            // Конвертируем Map обратно в массив и сортируем
            chatMessages = Array.from(messageMap.values())
                .sort((a, b) => {
                    const timeA = new Date(a.created || a.createdAt || 0);
                    const timeB = new Date(b.created || b.createdAt || 0);
                    return timeA - timeB;
                });
        } else {
            // Если у нас еще нет сообщений, просто устанавливаем новые
            chatMessages = messages;
        }
        
        return chatMessages;
    } catch (error) {
        console.error('Ошибка при загрузке сообщений чата:', error);
        return chatMessages; // Возвращаем существующие сообщения в случае ошибки
    }
}

/**
 * Подключение к серверу через WebSocket
 * @param {number} chatId - ID чата
 */
function connectWebSocket(chatId) {
    try {
        // Закрываем предыдущее соединение, если оно есть
        if (chatWebSocket) {
            chatWebSocket.close();
        }

        // Используем authToken из localStorage - такой же как для REST API
        const token = localStorage.getItem('authToken');
        const role = getUserRole();

        console.log('Попытка подключения с токеном:', token);
        console.log('Роль пользователя:', role);

        if (!token || !role) {
            console.error('Ошибка авторизации: токен или роль не найдены');
            console.log('localStorage содержит:', Object.keys(localStorage));
            throw new Error('Ошибка авторизации: отсутствует токен или роль пользователя');
        }

        // Преобразуем chatId в число, если он передан как строка
        // Это нужно, потому что сервер ожидает числовой ID
        const numericChatId = parseInt(chatId);
        if (isNaN(numericChatId)) {
            console.error('Некорректный ID чата:', chatId);
            throw new Error('Некорректный ID чата');
        }

        // Определяем протокол WebSocket на основе текущего протокола страницы
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        // Формируем правильный URL для WebSocket, который соответствует маршрутизации в API
        // Добавляем token в URL в качестве параметра запроса
        const wsUrl = `${wsProtocol}//${window.location.host}/api/${role}/chats/${numericChatId}/ws?token=${token}`;

        console.log('Подключение к WebSocket:', wsUrl);

        // Создаем WebSocket с параметрами авторизации в URL
        chatWebSocket = new WebSocket(wsUrl);

        // Обработчики событий WebSocket
        chatWebSocket.onopen = function() {
            console.log('WebSocket подключен');
        };

        chatWebSocket.onmessage = function(event) {
            console.log('WebSocket получил данные (raw):', event.data);

            let data;
            try {
                data = JSON.parse(event.data);
                console.log('Получено сообщение WebSocket (распарсено):', data);
                console.log('Тип сообщения:', data.type, 'Payload:', data.payload);

                // Убедимся, что данные не пустые
                if (!data) {
                    console.error('Получены пустые данные в WebSocket');
                    return;
                }

                // Проверка наличия поля message в данных, если тип new_message
                if (data.type === 'new_message' && data.payload) {
                    console.log('Получено новое сообщение через WebSocket:');
                    console.log('- ID сообщения:', data.payload.id);
                    console.log('- Текст сообщения:', data.payload.message || data.payload.Message || data.payload.content || '(пусто)');
                    console.log('- От пользователя:', data.payload.username || data.payload.Username);
                    console.log('- ID пользователя:', data.payload.userId || data.payload.UserID || data.payload.user_id);
                    console.log('- Дата создания:', data.payload.created || data.payload.Created || data.payload.createdAt);
                }

                // Обработка сообщения
                handleWebSocketMessage(data);
            } catch (error) {
                console.error('Ошибка при разборе данных WebSocket:', error, event.data);
            }
        };

        chatWebSocket.onclose = function(event) {
            console.log('WebSocket соединение закрыто:', event.code, event.reason);

            // Автоматическое переподключение через 5 секунд, если соединение разорвано не намеренно
            if (!event.wasClean && currentChatId === chatId) {
                setTimeout(() => {
                    console.log('Повторное подключение к WebSocket...');
                    connectWebSocket(chatId);
                }, 5000);
            }
        };

        chatWebSocket.onerror = function(error) {
            console.error('Ошибка WebSocket:', error);
        };

    } catch (error) {
        console.error('Ошибка при подключении к WebSocket:', error);
    }
}

/**
 * Обработка сообщений, полученных через WebSocket
 * @param {Object} data - Данные сообщения
 */
function handleWebSocketMessage(data) {
    console.log('Обработка сообщения WebSocket:', data);
    console.log('WebSocket readyState:', chatWebSocket ? chatWebSocket.readyState : 'не подключен');
    console.log('WebSocket URL:', chatWebSocket ? chatWebSocket.url : 'не подключен');

    try {
        // Проверяем, есть ли у полученного объекта поле type
        if (!data || !data.type) {
            console.warn('Получено сообщение без поля type:', data);
            return;
        }

        switch (data.type) {
            case 'new_message':
                // Добавляем новое сообщение в список и обновляем отображение
                console.log('Получено новое сообщение через WebSocket:');
                console.log('- Содержимое:', data.payload);
                console.log('- Комната:', data.chatRoomId, 'Текущая комната:', currentChatId);

                // Проверяем, что сообщение относится к текущей комнате
                const messageRoomId = data.chatRoomId || (data.payload && data.payload.chatRoomId);
                const currentChatIdNum = parseInt(currentChatId);

                if (messageRoomId && messageRoomId !== currentChatIdNum) {
                    console.log('Сообщение предназначено для другой комнаты, игнорируем');
                    return;
                }

                // Проверяем, есть ли payload и является ли он корректным объектом сообщения
                if (!data.payload || typeof data.payload !== 'object') {
                    console.error('Некорректный формат payload для нового сообщения:', data.payload);
                    return;
                }

                // Преобразуем поля к правильному виду
                // В WebSocket API поля могут прийти как userId или user_id
                let message = data.payload;

                // Преобразование каждого поля и приведение к нужным типам
                const normalizedMessage = {
                    id: message.id || message.Id || null,
                    userId: message.userId || message.user_id || message.UserID || null,
                    chatRoomId: message.chatRoomId || message.chat_room_id || message.ChatRoomID || currentChatIdNum,
                    message: message.message || message.Message || "",
                    content: message.message || message.Message || message.content || message.Content || "",
                    created: message.created || message.Created || new Date().toISOString(),
                    createdAt: message.created || message.Created || message.createdAt || message.CreatedAt || new Date().toISOString(),
                    username: message.username || message.Username || "Неизвестный пользователь",
                    userRole: message.userRole || message.user_role || message.UserRole || "volunteer"
                };

                console.log('Нормализованное сообщение:', normalizedMessage);

                // Удаляем все временные сообщения от того же пользователя 
                // при получении постоянного сообщения с сервера
                if (normalizedMessage.userId && normalizedMessage.userId.toString() === currentUserId.toString()) {
                    console.log('Удаляем временные сообщения этого пользователя перед добавлением нового');
                    chatMessages = chatMessages.filter(msg => !msg.isTemp || msg.userId.toString() !== currentUserId.toString());
                }

                // Проверяем, есть ли уже сообщение с таким ID (избегаем дубликатов)
                if (normalizedMessage.id) {
                    // Ищем сообщение с таким же ID
                    const existingMsgIndex = chatMessages.findIndex(msg => 
                        (msg.id && msg.id.toString() === normalizedMessage.id.toString()) ||
                        (msg.Id && msg.Id.toString() === normalizedMessage.id.toString())
                    );

                    if (existingMsgIndex !== -1) {
                        // Обновляем существующее сообщение
                        chatMessages[existingMsgIndex] = normalizedMessage;
                        console.log('Обновлено существующее сообщение с ID:', normalizedMessage.id);
                    } else {
                        // Добавляем новое сообщение
                        chatMessages.push(normalizedMessage); // Добавляем в конец для хронологии
                        console.log('Добавлено новое сообщение с ID:', normalizedMessage.id);
                    }
                } else {
                    // Если ID нет, просто добавляем сообщение
                    chatMessages.push(normalizedMessage);
                    console.log('Добавлено сообщение без ID');
                }

                // Звуковое уведомление о новом сообщении
                try {
                    const audio = new Audio('/static/sounds/message.mp3');
                    audio.play().catch(err => console.log('Уведомление не проигрывается:', err));
                } catch (error) {
                    console.log('Звуковое уведомление недоступно:', error);
                }

                // Обновляем только содержимое контейнера сообщений, 
                // не затрагивая форму отправки
                displayChatMessages();
                break;

            case 'user_joined':
                // Пользователь присоединился к чату
                console.log('Пользователь присоединился к чату:', data.payload);
                updateParticipants('add', data.payload);
                break;

            case 'user_left':
                // Пользователь покинул чат
                console.log('Пользователь покинул чат:', data.payload);
                updateParticipants('remove', {id: data.payload.userId});
                break;

            case 'participant_added':
                // Новый участник добавлен в чат
                console.log('Новый участник добавлен в чат:', data.payload);
                updateParticipants('add', data.payload);
                break;

            default:
                console.warn('Неизвестный тип сообщения:', data.type);
        }
    } catch (error) {
        console.error('Ошибка при обработке сообщения WebSocket:', error);
    }
}

/**
 * Обновление списка участников чата
 * @param {string} action - Действие: 'add' или 'remove'
 * @param {Object} participant - Данные участника
 */
function updateParticipants(action, participant) {
    if (action === 'add') {
        // Проверяем, есть ли уже такой участник
        const existingIndex = chatParticipants.findIndex(p => p.id === participant.id);
        if (existingIndex === -1) {
            chatParticipants.push(participant);
        }
    } else if (action === 'remove') {
        // Удаляем участника из списка
        const index = chatParticipants.findIndex(p => p.id === participant.id);
        if (index !== -1) {
            chatParticipants.splice(index, 1);
        }
    }

    // Обновляем отображение участников
    updateParticipantsDisplay();
}

/**
 * Обновление отображения списка участников
 */
function updateParticipantsDisplay() {
    // Обновляем счетчик в заголовке
    const countElement = document.getElementById('chat-participants-count');
    if (countElement) {
        countElement.innerHTML = `<i class="fas fa-users"></i> ${chatParticipants.length}`;
    }

    // Обновляем список в сайдбаре, если он есть
    const sidebarElement = document.querySelector('.chat-sidebar');
    if (sidebarElement) {
        let html = `<h6 class="chat-participants-title">Участники (${chatParticipants.length})</h6>`;

        chatParticipants.forEach(participant => {
            html += `
                <div class="chat-participant" data-user-id="${participant.id}">
                    <div class="participant-name">${escapeHtml(participant.username)}</div>
                    <span class="badge ${getRoleBadgeClass(participant.role)}">${getRoleLabel(participant.role)}</span>
                </div>
            `;
        });

        sidebarElement.innerHTML = html;
    }
}

/**
 * Форматирование текста сообщения
 * @param {string} text - Текст сообщения
 * @returns {string} Отформатированный HTML
 */
function formatMessageText(text) {
    // Экранируем HTML
    let formattedText = escapeHtml(text);

    // Заменяем URL на ссылки
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    formattedText = formattedText.replace(urlRegex, url => {
        return `<a href="${url}" target="_blank">${url}</a>`;
    });

    // Заменяем переносы строк на <br>
    formattedText = formattedText.replace(/\n/g, '<br>');

    return formattedText;
}

/**
 * Отметка сообщений как прочитанных
 * @param {number} messageId - ID последнего сообщения
 */
async function markMessagesAsRead(messageId) {
    try {
        if (!currentChatId) return;

        const role = getUserRole();

        await apiRequest(`/api/${role}/chats/${currentChatId}/read`, {
            method: 'POST',
            body: JSON.stringify({ messageId })
        });

        console.log('Сообщения отмечены как прочитанные:', messageId);
    } catch (error) {
        console.error('Ошибка при отметке сообщений как прочитанных:', error);
    }
}

/**
 * Получение класса для бейджа роли пользователя
 * @param {string} role - Роль пользователя
 * @returns {string} Класс бейджа Bootstrap
 */
function getRoleBadgeClass(role) {
    switch (role) {
        case 'admin': return 'bg-danger';
        case 'moderator': return 'bg-warning text-dark';
        case 'organization': return 'bg-primary';
        case 'volunteer': return 'bg-success';
        default: return 'bg-secondary';
    }
}

/**
 * Получение названия роли пользователя
 * @param {string} role - Роль пользователя
 * @returns {string} Название роли на русском
 */
function getRoleLabel(role) {
    switch (role) {
        case 'admin': return 'Администратор';
        case 'moderator': return 'Модератор';
        case 'organization': return 'Организация';
        case 'volunteer': return 'Волонтёр';
        default: return 'Пользователь';
    }
}

/**
 * Удаление чата непосредственно из кода (без UI)
 * @param {number} chatId - ID чата для удаления
 * @returns {Promise} Промис, который разрешается при успешном удалении
 */
function deleteChatDirectly(chatId) {
    console.log('Запрос на прямое удаление чата:', chatId);

    return new Promise(async (resolve, reject) => {
        try {
            const role = getUserRole();

            // Отправляем запрос на удаление
            await apiRequest(`/api/${role}/chats/${chatId}`, {
                method: 'DELETE'
            });

            console.log('API запрос на удаление успешно выполнен');

            // Закрываем WebSocket, если это текущий чат
            if (currentChatId === chatId && chatWebSocket) {
                console.log('Закрываем WebSocket соединение');
                chatWebSocket.close();
                chatWebSocket = null;
            }

            // Сбрасываем переменные, если это текущий чат
            if (currentChatId === chatId) {
                console.log('Сбрасываем переменные текущего чата');
                currentChatId = null;
                chatMessages = [];
                chatParticipants = [];

                // Очищаем интервал обновления
                if (window.chatUpdateInterval) {
                    clearInterval(window.chatUpdateInterval);
                    window.chatUpdateInterval = null;
                }

                // Очищаем интерфейс чата
                const chatHeader = document.getElementById('chat-header');
                if (chatHeader) {
                    chatHeader.innerHTML = '<p class="text-center my-3">Выберите чат слева, чтобы начать общение</p>';
                }

                // Скрываем контейнер чата
                const chatContainer = document.querySelector('.chat-container');
                if (chatContainer) {
                    chatContainer.style.display = 'none';
                }
            }

            resolve();
        } catch (error) {
            console.error('Ошибка при удалении чата:', error);
            reject(error);
        }
    });
}

/**
 * Удаление чата - интерфейсная функция, доступна глобально
 * @param {number} chatId - ID чата для удаления
 */
function deleteChat(chatId) {
    console.log('Вызов интерфейсной функции удаления чата:', chatId);

    // Проверяем, что chatId является числом
    chatId = parseInt(chatId);
    if (isNaN(chatId)) {
        console.error('Неверный ID чата:', chatId);
        showAlert('Ошибка: неверный ID чата', 'danger');
        return;
    }

    // Находим элемент чата в DOM
    const chatItem = document.querySelector(`.chat-room-item[data-id="${chatId}"]`);
    if (!chatItem) {
        console.error('Элемент чата не найден в DOM:', chatId);
        showAlert('Ошибка: элемент чата не найден', 'danger');
        return;
    }

    // Находим контейнер элемента и кнопку удаления
    const chatContainer = chatItem.closest('.list-group-item');
    const deleteButton = chatContainer.querySelector('.delete-chat-btn');

    if (!confirm('Вы уверены, что хотите удалить этот чат? Это действие нельзя отменить.')) {
        console.log('Удаление отменено пользователем');
        return;
    }

    // Блокируем кнопку и показываем индикатор загрузки
    if (deleteButton) {
        deleteButton.disabled = true;
        deleteButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Удаление...';
    }

    // Скрываем элемент чата
    if (chatContainer) {
        chatContainer.style.opacity = '0.5';
    }

    // Выполняем удаление
    deleteChatDirectly(chatId)
        .then(() => {
            // Удаляем элемент из DOM
            if (chatContainer) {
                console.log('Удаляем элемент чата из DOM после успешного удаления с сервера');
                chatContainer.remove();
            }

            showAlert('Чат успешно удален', 'success');

            // Обновляем список чатов
            if (typeof window.forceReloadChatRooms === 'function') {
                console.log('Вызов функции forceReloadChatRooms() для обновления списка');
                window.forceReloadChatRooms();
            }
        })
        .catch(error => {
            console.error('Ошибка при удалении чата:', error);
            showAlert('Ошибка при удалении чата: ' + error.message, 'danger');

            // Возвращаем элемент в исходное состояние
            if (chatContainer) {
                chatContainer.style.opacity = '1';
            }

            if (deleteButton) {
                deleteButton.disabled = false;
                deleteButton.innerHTML = '<i class="fas fa-trash"></i> Удалить';
            }
        });
}

// Экспортируем функции в глобальную область видимости
window.initChat = initChat;
window.deleteChat = deleteChat;