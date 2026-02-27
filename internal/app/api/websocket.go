package api

import (
	"encoding/json"
	"github.com/gorilla/mux"
	"github.com/gorilla/websocket"
	"log"
	"net/http"
	"strconv"
	"sync"
	"time"
	"volunteermanagement/internal/app/models"
	"volunteermanagement/internal/app/storage"
)

// ChatClient представляет собой клиента чата
type ChatClient struct {
	conn       *websocket.Conn
	chatHub    *ChatHub
	storage    *storage.Storage
	userID     int64
	username   string
	userRole   string
	chatRoomID int64
	send       chan []byte
}

// ChatMessage представляет сообщение для WebSocket
type WSChatMessage struct {
	Type       string      `json:"type"`
	Payload    interface{} `json:"payload"`
	ChatRoomID int64       `json:"chatRoomId,omitempty"`
	UserID     int64       `json:"userId,omitempty"`
	Timestamp  time.Time   `json:"timestamp"`
}

// ChatHub управляет всеми активными соединениями WebSocket
type ChatHub struct {
	clients     map[*ChatClient]bool
	roomClients map[int64]map[*ChatClient]bool
	broadcast   chan []byte
	register    chan *ChatClient
	unregister  chan *ChatClient
	mutex       sync.Mutex
}

// Настройки для WebSocket
var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Разрешаем подключения с любого источника (в продакшн следует ограничить)
	},
}

// NewChatHub создает новый хаб для чата
func NewChatHub() *ChatHub {
	return &ChatHub{
		clients:     make(map[*ChatClient]bool),
		roomClients: make(map[int64]map[*ChatClient]bool),
		broadcast:   make(chan []byte),
		register:    make(chan *ChatClient),
		unregister:  make(chan *ChatClient),
	}
}

// Run запускает горутину для обработки сообщений чата
func (h *ChatHub) Run() {
	log.Printf("ChatHub started")

	for {
		select {
		case client := <-h.register:
			log.Printf("Registering client: userID=%d, username=%s, role=%s, chatRoomID=%d",
				client.userID, client.username, client.userRole, client.chatRoomID)

			h.mutex.Lock()
			h.clients[client] = true

			// Добавляем клиента в комнату
			if _, ok := h.roomClients[client.chatRoomID]; !ok {
				h.roomClients[client.chatRoomID] = make(map[*ChatClient]bool)
				log.Printf("Created new room map for chatRoomID=%d", client.chatRoomID)
			}
			h.roomClients[client.chatRoomID][client] = true

			// Выводим список клиентов в комнате
			log.Printf("Room %d now has %d clients:", client.chatRoomID, len(h.roomClients[client.chatRoomID]))
			for roomClient := range h.roomClients[client.chatRoomID] {
				log.Printf("- userID=%d, username=%s", roomClient.userID, roomClient.username)
			}

			h.mutex.Unlock()

			// Отправляем уведомление о новом пользователе
			userJoinedMsg := WSChatMessage{
				Type: "user_joined",
				Payload: map[string]interface{}{
					"userId":   client.userID,
					"username": client.username,
					"userRole": client.userRole,
				},
				ChatRoomID: client.chatRoomID,
				Timestamp:  time.Now(),
			}

			jsonMsg, _ := json.Marshal(userJoinedMsg)
			log.Printf("Broadcasting user_joined notification for userID=%d in chatRoomID=%d",
				client.userID, client.chatRoomID)
			h.broadcastToRoom(client.chatRoomID, jsonMsg)

		case client := <-h.unregister:
			log.Printf("Unregistering client: userID=%d, username=%s, chatRoomID=%d",
				client.userID, client.username, client.chatRoomID)

			h.mutex.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
				log.Printf("Removed client from global clients map and closed send channel")

				// Удаляем клиента из комнаты
				if roomClients, ok := h.roomClients[client.chatRoomID]; ok {
					delete(roomClients, client)
					log.Printf("Removed client from room %d, %d clients remain",
						client.chatRoomID, len(roomClients))

					// Выводим список оставшихся клиентов в комнате
					log.Printf("Remaining clients in room %d:", client.chatRoomID)
					for roomClient := range roomClients {
						log.Printf("- userID=%d, username=%s", roomClient.userID, roomClient.username)
					}

					// Если комната пуста, удаляем её
					if len(roomClients) == 0 {
						delete(h.roomClients, client.chatRoomID)
						log.Printf("Room %d is now empty, removing it", client.chatRoomID)
					}
				} else {
					log.Printf("Client not found in room %d", client.chatRoomID)
				}

				// Отправляем уведомление о выходе пользователя
				userLeftMsg := WSChatMessage{
					Type: "user_left",
					Payload: map[string]interface{}{
						"userId":   client.userID,
						"username": client.username,
					},
					ChatRoomID: client.chatRoomID,
					Timestamp:  time.Now(),
				}

				jsonMsg, _ := json.Marshal(userLeftMsg)
				log.Printf("Broadcasting user_left notification for userID=%d in chatRoomID=%d",
					client.userID, client.chatRoomID)
				h.broadcastToRoom(client.chatRoomID, jsonMsg)
			} else {
				log.Printf("Client not found in global clients map")
			}
			h.mutex.Unlock()

		case message := <-h.broadcast:
			// Broadcast всем клиентам (используется редко)
			h.mutex.Lock()
			for client := range h.clients {
				select {
				case client.send <- message:
				default:
					close(client.send)
					delete(h.clients, client)

					// Удаляем из комнаты
					if roomClients, ok := h.roomClients[client.chatRoomID]; ok {
						delete(roomClients, client)

						// Если комната пуста, удаляем её
						if len(roomClients) == 0 {
							delete(h.roomClients, client.chatRoomID)
						}
					}
				}
			}
			h.mutex.Unlock()
		}
	}
}

// BroadcastToRoom отправляет сообщение всем клиентам в указанной комнате
func (h *ChatHub) broadcastToRoom(roomID int64, message []byte) {
	h.mutex.Lock()
	defer h.mutex.Unlock()

	log.Printf("Broadcasting to room %d: %s", roomID, string(message))

	if roomClients, ok := h.roomClients[roomID]; ok {
		log.Printf("Found %d clients in room %d", len(roomClients), roomID)

		for client := range roomClients {
			log.Printf("Sending message to client userID=%d, username=%s", client.userID, client.username)

			select {
			case client.send <- message:
				log.Printf("Successfully sent message to client userID=%d", client.userID)
			default:
				log.Printf("Failed to send message to client userID=%d, closing connection", client.userID)
				close(client.send)
				delete(h.clients, client)
				delete(roomClients, client)

				// Если комната пуста, удаляем её
				if len(roomClients) == 0 {
					delete(h.roomClients, roomID)
				}
			}
		}
	} else {
		log.Printf("No clients found in room %d", roomID)
	}
}

// SendNewMessage отправляет новое сообщение чата всем клиентам в комнате
func (h *ChatHub) SendNewMessage(chatMessage *models.ChatMessage, roomID int64) {
	log.Printf("SendNewMessage called for chatRoomID=%d, userID=%d, message=%s",
		roomID, chatMessage.UserID, chatMessage.Message)

	// Важно: используем только необходимые поля для сообщения
	// Создаем копию сообщения для передачи через WebSocket
	wsPayload := map[string]interface{}{
		"id":         chatMessage.ID,
		"chatRoomId": chatMessage.ChatRoomID,
		"userId":     chatMessage.UserID,
		"message":    chatMessage.Message,
		"created":    chatMessage.Created,
		"username":   chatMessage.Username,
		"userRole":   chatMessage.UserRole,
	}

	wsMsg := WSChatMessage{
		Type:       "new_message",
		Payload:    wsPayload,
		ChatRoomID: roomID,
		UserID:     chatMessage.UserID,
		Timestamp:  time.Now(),
	}

	jsonMsg, err := json.Marshal(wsMsg)
	if err != nil {
		log.Printf("Error marshaling chat message: %v", err)
		return
	}

	log.Printf("Ready to broadcast message: %s", string(jsonMsg))
	h.broadcastToRoom(roomID, jsonMsg)
}

// SendParticipantAdded отправляет уведомление о добавлении нового участника в чат
func (h *ChatHub) SendParticipantAdded(roomID int64, participant *models.ChatParticipant) {
	// Получаем информацию о пользователе из участника чата
	wsMsg := WSChatMessage{
		Type: "participant_added",
		Payload: map[string]interface{}{
			"userId":   participant.UserID,
			"username": participant.Username,
			"userRole": participant.UserRole,
			"joinedAt": participant.JoinedAt,
		},
		ChatRoomID: roomID,
		UserID:     participant.UserID,
		Timestamp:  time.Now(),
	}

	jsonMsg, err := json.Marshal(wsMsg)
	if err != nil {
		log.Printf("Error marshaling participant added message: %v", err)
		return
	}

	h.broadcastToRoom(roomID, jsonMsg)
}

// Запуск горутины для чтения сообщений от клиента
func (c *ChatClient) readPump() {
	defer func() {
		c.chatHub.unregister <- c
		c.conn.Close()
	}()

	c.conn.SetReadLimit(4096) // Максимальный размер сообщения
	c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

		// Парсим сообщение
		var wsMsg WSChatMessage
		if err := json.Unmarshal(message, &wsMsg); err != nil {
			log.Printf("Error unmarshaling message: %v", err)
			continue
		}

		// Обрабатываем сообщение в зависимости от типа
		switch wsMsg.Type {
		case "send_message":
			// Структура для получения текста сообщения
			type MessagePayload struct {
				Message string `json:"message"`
			}

			var payload MessagePayload
			payloadBytes, _ := json.Marshal(wsMsg.Payload)
			if err := json.Unmarshal(payloadBytes, &payload); err != nil {
				log.Printf("Error unmarshaling message payload: %v", err)
				continue
			}

			// Создаем сообщение в базе данных
			chatMessage := &models.ChatMessage{
				ChatRoomID: c.chatRoomID,
				UserID:     c.userID,
				Message:    payload.Message,
				Created:    time.Now(),
				Username:   c.username,
				UserRole:   c.userRole,
			}

			// Логируем информацию о сообщении
			log.Printf("Received message through WebSocket from userID=%d, username=%s in chatRoomID=%d: %s",
				c.userID, c.username, c.chatRoomID, payload.Message)

			// Сохраняем сообщение в базе данных
			err := c.storage.Chat.CreateChatMessage(chatMessage)
			if err != nil {
				log.Printf("Error saving chat message: %v", err)
				continue
			}

			log.Printf("Successfully saved message to database with ID=%d", chatMessage.ID)

			// Отправляем сообщение всем в комнате через чат-хаб
			log.Printf("Broadcasting message to all clients in chatRoomID=%d", c.chatRoomID)
			c.chatHub.SendNewMessage(chatMessage, c.chatRoomID)
		}
	}
}

// Запуск горутины для отправки сообщений клиенту
func (c *ChatClient) writePump() {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				// Hub закрыл канал
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			// Добавляем оставшиеся сообщения в очереди
			n := len(c.send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})
				w.Write(<-c.send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// ServeWs обрабатывает подключение WebSocket
func (a *API) handleWebSocketConnection(w http.ResponseWriter, r *http.Request) {
	// Получаем ID чат-комнаты из URL
	vars := mux.Vars(r)
	chatRoomID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		log.Printf("Invalid chat room ID: %v", err)
		return
	}

	// Получаем токен из URL-параметров запроса
	token := r.URL.Query().Get("token")
	if token == "" {
		log.Printf("WebSocket connection attempt without token")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Парсим токен JWT
	claims, err := parseJWT(token, a.config.JWT.Secret)
	if err != nil {
		log.Printf("Invalid token: %v", err)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Получаем данные пользователя из токена
	userID := claims.UserID
	username := claims.Username
	role := claims.Role

	if userID == 0 {
		log.Printf("Unauthorized WebSocket connection attempt - invalid user ID")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Проверяем, что пользователь является участником чат-комнаты
	participants, err := a.storage.Chat.GetChatParticipants(chatRoomID)
	if err != nil {
		log.Printf("Error getting chat participants: %v", err)
		return
	}

	isParticipant := false
	for _, p := range participants {
		if p.UserID == userID {
			isParticipant = true
			break
		}
	}

	if !isParticipant {
		log.Printf("User %d tried to connect to chat room %d but is not a participant", userID, chatRoomID)
		return
	}

	// Устанавливаем соединение WebSocket
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Error upgrading to WebSocket: %v", err)
		return
	}

	// Создаем нового клиента чата, используя данные из токена JWT
	client := &ChatClient{
		conn:       conn,
		chatHub:    a.chatHub,
		storage:    a.storage,
		userID:     userID,
		username:   username,
		userRole:   role,
		chatRoomID: chatRoomID,
		send:       make(chan []byte, 256),
	}

	// Логируем успешное подключение
	log.Printf("Client connected to WebSocket: userID=%d, username=%s, role=%s, chatRoomID=%d",
		userID, username, role, chatRoomID)

	// Регистрируем клиента в хабе
	client.chatHub.register <- client

	// Запускаем горутины для чтения и записи
	go client.writePump()
	go client.readPump()
}
