package api

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/gorilla/mux"

	"volunteermanagement/internal/app/models"
)

// ChatMessageRequest represents the request for sending a chat message
type ChatMessageRequest struct {
	Message string `json:"message"`
}

// CreateChatRoomRequest represents the request for creating a chat room
type CreateChatRoomRequest struct {
	EventID int64  `json:"eventId"`
	Name    string `json:"name"`
}

// handleGetChatRooms handles GET /api/{role}/chats
func (a *API) handleGetChatRooms(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем чат-комнаты пользователя
	chatRooms, err := a.storage.Chat.GetChatRoomsForUser(userID)
	if err != nil {
		log.Printf("Error getting chat rooms for user %d: %v", userID, err)
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat rooms")
		return
	}

	// Получаем информацию о мероприятии для каждой чат-комнаты
	enrichedRooms := make([]map[string]interface{}, 0, len(chatRooms))
	for _, room := range chatRooms {
		// Получаем информацию о мероприятии
		event, err := a.storage.EventRequest.GetByID(room.EventID)
		if err != nil {
			log.Printf("Error getting event %d for chat room %d: %v", room.EventID, room.ID, err)
			continue
		}

		// Получаем количество непрочитанных сообщений
		unreadCount, err := a.storage.Chat.GetUnreadMessagesCount(userID, room.ID)
		if err != nil {
			log.Printf("Error getting unread count for user %d in chat room %d: %v", userID, room.ID, err)
			unreadCount = 0
		}

		// Получаем количество участников
		participants, err := a.storage.Chat.GetChatParticipants(room.ID)
		if err != nil {
			log.Printf("Error getting participants for chat room %d: %v", room.ID, err)
			continue
		}

		enrichedRoom := map[string]interface{}{
			"id":           room.ID,
			"eventId":      room.EventID,
			"eventTitle":   event.Title,
			"name":         room.Name,
			"created":      room.Created,
			"updated":      room.Updated,
			"unreadCount":  unreadCount,
			"participants": len(participants),
		}

		enrichedRooms = append(enrichedRooms, enrichedRoom)
	}

	respondWithJSON(w, http.StatusOK, enrichedRooms)
}

// handleGetChatRoom handles GET /api/{role}/chats/{id}
func (a *API) handleGetChatRoom(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем ID чат-комнаты из URL
	vars := mux.Vars(r)
	chatRoomID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid chat room ID")
		return
	}

	// Получаем информацию о чате
	chatRoom, err := a.storage.Chat.GetChatRoomByID(chatRoomID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Chat room not found")
		return
	}

	// Проверяем, что пользователь является участником чат-комнаты
	participants, err := a.storage.Chat.GetChatParticipants(chatRoomID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat participants")
		return
	}

	isParticipant := false
	for _, p := range participants {
		if p.UserID == userID {
			isParticipant = true
			break
		}
	}

	// Если пользователь не является участником, но он является организацией и владельцем мероприятия,
	// автоматически добавляем его в чат
	if !isParticipant {
		// Получаем информацию о пользователе
		user, userErr := a.storage.User.GetByID(userID)
		if userErr == nil && user.Role == "organization" {
			// Проверяем, является ли организация владельцем мероприятия
			event, eventErr := a.storage.EventRequest.GetByID(chatRoom.EventID)
			if eventErr == nil {
				organization, orgErr := a.storage.Organization.GetByUserID(userID)
				if orgErr == nil && event.OrganizationID == organization.ID {
					// Добавляем организацию в чат-комнату
					chatParticipant := &models.ChatParticipant{
						ChatRoomID: chatRoomID,
						UserID:     userID,
						JoinedAt:   time.Now(),
						Username:   user.Username,
						UserRole:   user.Role,
					}

					err = a.storage.Chat.AddChatParticipant(chatParticipant)
					if err == nil {
						isParticipant = true
						// Обновляем список участников
						participants = append(participants, chatParticipant)
						log.Printf("Организация (UserID: %d) автоматически добавлена в чат-комнату (ID: %d)", userID, chatRoomID)
					}
				}
			}
		}
	}

	if !isParticipant {
		respondWithError(w, http.StatusForbidden, "You are not a participant of this chat room")
		return
	}

	// Получаем информацию о мероприятии
	event, err := a.storage.EventRequest.GetByID(chatRoom.EventID)
	if err != nil {
		log.Printf("Ошибка при получении информации о мероприятии ID %d: %v", chatRoom.EventID, err)
		respondWithError(w, http.StatusInternalServerError, "Failed to get event information")
		return
	}

	// Собираем полные данные о чат-комнате
	response := map[string]interface{}{
		"id":           chatRoom.ID,
		"eventId":      chatRoom.EventID,
		"eventTitle":   event.Title,
		"name":         chatRoom.Name,
		"created":      chatRoom.Created,
		"updated":      chatRoom.Updated,
		"participants": participants,
	}

	respondWithJSON(w, http.StatusOK, response)
}

// handleGetChatMessages handles GET /api/{role}/chats/{id}/messages
func (a *API) handleGetChatMessages(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем ID чат-комнаты из URL
	vars := mux.Vars(r)
	chatRoomID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid chat room ID")
		return
	}

	// Проверяем, что пользователь является участником чат-комнаты
	participants, err := a.storage.Chat.GetChatParticipants(chatRoomID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat participants")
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
		respondWithError(w, http.StatusForbidden, "You are not a participant of this chat room")
		return
	}

	// Получаем параметры пагинации
	limit := 50
	offset := 0

	limitParam := r.URL.Query().Get("limit")
	if limitParam != "" {
		parsedLimit, err := strconv.Atoi(limitParam)
		if err == nil && parsedLimit > 0 {
			limit = parsedLimit
		}
	}

	offsetParam := r.URL.Query().Get("offset")
	if offsetParam != "" {
		parsedOffset, err := strconv.Atoi(offsetParam)
		if err == nil && parsedOffset >= 0 {
			offset = parsedOffset
		}
	}

	// Получаем сообщения чата
	messages, err := a.storage.Chat.GetChatMessagesForRoom(chatRoomID, limit, offset)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat messages")
		return
	}

	respondWithJSON(w, http.StatusOK, messages)
}

// handleSendChatMessage handles POST /api/{role}/chats/{id}/messages
func (a *API) handleSendChatMessage(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем ID чат-комнаты из URL
	vars := mux.Vars(r)
	chatRoomID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid chat room ID")
		return
	}

	// Проверяем, что пользователь является участником чат-комнаты
	participants, err := a.storage.Chat.GetChatParticipants(chatRoomID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat participants")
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
		respondWithError(w, http.StatusForbidden, "You are not a participant of this chat room")
		return
	}

	// Парсим запрос
	var req ChatMessageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Проверяем, что сообщение не пустое
	if req.Message == "" {
		respondWithError(w, http.StatusBadRequest, "Message cannot be empty")
		return
	}

	// Создаем новое сообщение
	message := &models.ChatMessage{
		ChatRoomID: chatRoomID,
		UserID:     userID,
		Message:    req.Message,
		Created:    time.Now(),
	}

	if err := a.storage.Chat.CreateChatMessage(message); err != nil {
		log.Printf("Error creating chat message: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to create message")
		return
	}

	// Получаем информацию о пользователе для ответа
	user, err := a.storage.User.GetByID(userID)
	if err != nil {
		log.Printf("Error getting user info: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to get user information")
		return
	}

	message.Username = user.Username
	message.UserRole = user.Role

	// Отправляем сообщение через WebSocket всем участникам чата
	log.Printf("Broadcasting message via WebSocket to chat room %d", chatRoomID)
	a.chatHub.SendNewMessage(message, chatRoomID)

	// Отвечаем клиенту
	respondWithJSON(w, http.StatusCreated, message)
}

// handleCreateChatRoom handles POST /api/organization/chats
func (a *API) handleCreateChatRoom(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем организацию
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	// Парсим запрос
	var req CreateChatRoomRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Проверяем, что мероприятие существует
	event, err := a.storage.EventRequest.GetByID(req.EventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event not found")
		return
	}

	// Проверяем, что мероприятие принадлежит организации
	if event.OrganizationID != organization.ID {
		respondWithError(w, http.StatusForbidden, "You don't have permission to create a chat room for this event")
		return
	}

	// Проверяем, что чат-комната для этого мероприятия еще не существует
	existingRoom, err := a.storage.Chat.GetChatRoomByEventID(req.EventID)
	if err == nil && existingRoom != nil {
		respondWithError(w, http.StatusConflict, "Chat room for this event already exists")
		return
	}

	// Создаем новую чат-комнату
	chatRoom := &models.ChatRoom{
		EventID: req.EventID,
		Name:    req.Name,
		Created: time.Now(),
	}

	if err := a.storage.Chat.CreateChatRoom(chatRoom); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to create chat room")
		return
	}

	// Добавляем организацию как участника
	organizationParticipant := &models.ChatParticipant{
		ChatRoomID: chatRoom.ID,
		UserID:     userID,
		JoinedAt:   time.Now(),
	}

	if err := a.storage.Chat.AddChatParticipant(organizationParticipant); err != nil {
		log.Printf("Error adding organization as participant: %v", err)
	}

	// Добавляем всех утвержденных волонтеров как участников
	eventParticipants, err := a.storage.EventParticipant.GetByEventID(req.EventID)
	if err != nil {
		log.Printf("Error getting event participants: %v", err)
	} else {
		for _, participant := range eventParticipants {
			if participant.Status == "approved" {
				// Получаем пользователя волонтера
				volunteer, err := a.storage.Volunteer.GetByID(participant.VolunteerID)
				if err != nil {
					log.Printf("Error getting volunteer: %v", err)
					continue
				}

				// Получаем ID пользователя
				user, err := a.storage.User.GetByID(volunteer.UserID)
				if err != nil {
					log.Printf("Error getting user: %v", err)
					continue
				}

				// Добавляем волонтера как участника чата
				volunteerParticipant := &models.ChatParticipant{
					ChatRoomID: chatRoom.ID,
					UserID:     user.ID,
					JoinedAt:   time.Now(),
				}

				if err := a.storage.Chat.AddChatParticipant(volunteerParticipant); err != nil {
					log.Printf("Error adding volunteer as participant: %v", err)
				}
			}
		}
	}

	respondWithJSON(w, http.StatusCreated, chatRoom)
}

// handleDeleteChatRoom handles DELETE /api/{role}/chats/{id}
func (a *API) handleDeleteChatRoom(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем роль пользователя
	user, err := a.storage.User.GetByID(userID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get user information")
		return
	}

	// Только организации могут удалять чаты
	if user.Role != "organization" && user.Role != "admin" {
		respondWithError(w, http.StatusForbidden, "Only organizations can delete chat rooms")
		return
	}

	// Получаем ID чат-комнаты из URL
	vars := mux.Vars(r)
	chatRoomID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid chat room ID")
		return
	}

	// Получаем информацию о чат-комнате
	chatRoom, err := a.storage.Chat.GetChatRoomByID(chatRoomID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Chat room not found")
		return
	}

	// Если пользователь не админ, проверяем, что организация владеет мероприятием
	if user.Role != "admin" {
		// Получаем мероприятие
		event, err := a.storage.EventRequest.GetByID(chatRoom.EventID)
		if err != nil {
			respondWithError(w, http.StatusInternalServerError, "Failed to get event information")
			return
		}

		// Получаем организацию пользователя
		organization, err := a.storage.Organization.GetByUserID(userID)
		if err != nil {
			respondWithError(w, http.StatusInternalServerError, "Failed to get organization information")
			return
		}

		// Проверяем, что мероприятие принадлежит организации
		if event.OrganizationID != organization.ID {
			respondWithError(w, http.StatusForbidden, "You don't have permission to delete this chat room")
			return
		}
	}

	// Удаляем все сообщения чата
	err = a.storage.Chat.DeleteChatMessages(chatRoomID)
	if err != nil {
		log.Printf("Error deleting chat messages: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to delete chat messages")
		return
	}

	// Удаляем всех участников чата
	err = a.storage.Chat.DeleteChatParticipants(chatRoomID)
	if err != nil {
		log.Printf("Error deleting chat participants: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to delete chat participants")
		return
	}

	// Удаляем чат-комнату
	err = a.storage.Chat.DeleteChatRoom(chatRoomID)
	if err != nil {
		log.Printf("Error deleting chat room: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to delete chat room")
		return
	}

	// Отправляем успешный ответ
	respondWithJSON(w, http.StatusOK, map[string]string{"message": "Chat room deleted successfully"})
}

// handleGetEventChatRoom handles GET /api/{role}/events/{id}/chat
func (a *API) handleGetEventChatRoom(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем ID мероприятия из URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Получаем чат-комнату для мероприятия
	chatRoom, err := a.storage.Chat.GetChatRoomByEventID(eventID)
	if err != nil {
		// Если чат-комната не найдена, попробуем создать её автоматически
		log.Printf("Чат-комната для мероприятия ID %d не найдена, создаём автоматически", eventID)

		// Получаем информацию о мероприятии
		event, err := a.storage.EventRequest.GetByID(eventID)
		if err != nil {
			log.Printf("Ошибка получения информации о мероприятии: %v", err)
			respondWithError(w, http.StatusNotFound, "Event not found")
			return
		}

		// Создаём новую чат-комнату
		chatRoom = &models.ChatRoom{
			EventID: eventID,
			Name:    "Чат мероприятия: " + event.Title,
			Created: time.Now(),
		}

		err = a.storage.Chat.CreateChatRoom(chatRoom)
		if err != nil {
			log.Printf("Ошибка создания чат-комнаты: %v", err)
			respondWithError(w, http.StatusInternalServerError, "Failed to create chat room")
			return
		}

		log.Printf("Чат-комната автоматически создана с ID: %d", chatRoom.ID)

		// Для организации автоматически добавляем её в участники
		organization, err := a.storage.Organization.GetByEventID(eventID)
		if err == nil {
			// Получаем ID пользователя организации
			orgUser, err := a.storage.User.GetByID(organization.UserID)
			if err == nil {
				// Добавляем пользователя в чат-комнату
				chatParticipant := &models.ChatParticipant{
					ChatRoomID: chatRoom.ID,
					UserID:     orgUser.ID,
					JoinedAt:   time.Now(),
					Username:   orgUser.Username,
					UserRole:   orgUser.Role,
				}

				err = a.storage.Chat.AddChatParticipant(chatParticipant)
				if err != nil {
					log.Printf("Ошибка добавления организации в чат: %v", err)
					// Не прекращаем выполнение, т.к. основное действие (создание чата) уже выполнено
				}
			}
		}
	}

	// Проверяем, что пользователь является участником чат-комнаты
	participants, err := a.storage.Chat.GetChatParticipants(chatRoom.ID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat participants")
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
		respondWithError(w, http.StatusForbidden, "You are not a participant of this chat room")
		return
	}

	// Получаем информацию о мероприятии
	event, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get event information")
		return
	}

	// Собираем полные данные о чат-комнате
	response := map[string]interface{}{
		"id":           chatRoom.ID,
		"eventId":      chatRoom.EventID,
		"eventTitle":   event.Title,
		"name":         chatRoom.Name,
		"created":      chatRoom.Created,
		"updated":      chatRoom.Updated,
		"participants": participants,
	}

	respondWithJSON(w, http.StatusOK, response)
}

// handleUpdateLastReadMessage handles PUT /api/{role}/chats/{id}/last-read/{messageId}
func (a *API) handleUpdateLastReadMessage(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Получаем ID чат-комнаты и сообщения из URL
	vars := mux.Vars(r)
	chatRoomID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid chat room ID")
		return
	}

	messageID, err := strconv.ParseInt(vars["messageId"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid message ID")
		return
	}

	// Проверяем, что пользователь является участником чат-комнаты
	participants, err := a.storage.Chat.GetChatParticipants(chatRoomID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get chat participants")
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
		respondWithError(w, http.StatusForbidden, "You are not a participant of this chat room")
		return
	}

	// Обновляем последнее прочитанное сообщение
	if err := a.storage.Chat.UpdateLastReadMessage(userID, chatRoomID, messageID); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to update last read message")
		return
	}

	respondWithJSON(w, http.StatusOK, map[string]string{"message": "Last read message updated successfully"})
}
