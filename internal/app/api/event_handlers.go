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

// EventRequestCreateRequest represents the request for creating an event request
type EventRequestCreateRequest struct {
	Title            string    `json:"title"`
	Description      string    `json:"description"`
	Location         string    `json:"location"`
	EventDate        time.Time `json:"eventDate"` // Сохраняем для обратной совместимости
	StartDate        time.Time `json:"startDate"` // Дата начала мероприятия
	EndDate          time.Time `json:"endDate"`   // Дата окончания мероприятия
	Requirements     string    `json:"requirements"`
	RequiredPeople   int       `json:"requiredPeople"`
	RequiredSkills   []string  `json:"requiredSkills"`
	GenderPreference string    `json:"genderPreference"`
}

// EventParticipantUpdateRequest represents the request for updating an event participant
type EventParticipantUpdateRequest struct {
	Status  string `json:"status"`
	Message string `json:"message"`
}

// EventRequestUpdateRequest represents the request for updating an event request
type EventRequestUpdateRequest struct {
	Title            string    `json:"title"`
	Description      string    `json:"description"`
	Location         string    `json:"location"`
	EventDate        time.Time `json:"eventDate"` // Сохраняем для обратной совместимости
	StartDate        time.Time `json:"startDate"` // Дата начала мероприятия
	EndDate          time.Time `json:"endDate"`   // Дата окончания мероприятия
	Requirements     string    `json:"requirements"`
	RequiredPeople   int       `json:"requiredPeople"`
	RequiredSkills   []string  `json:"requiredSkills"`
	GenderPreference string    `json:"genderPreference"`
}

// EventRequestParticipantRequest represents the request for a volunteer to participate in an event
type EventRequestParticipantRequest struct {
	Message string `json:"message"`
}

// EventParticipantCreateRequest represents the request for creating an event participant
type EventParticipantCreateRequest struct {
	EventID int64  `json:"eventId"`
	Message string `json:"message"`
}

// handleGetOrganizationEventRequests handles GET /api/organization/events
func (a *API) handleGetOrganizationEventRequests(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get organization ID
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	// Get event requests for the organization
	events, err := a.storage.EventRequest.GetByOrganizationID(organization.ID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get event requests")
		return
	}

	// Format the event data for response
	responseEvents := make([]map[string]interface{}, 0, len(events))

	for _, event := range events {
		// Get participants count
		participants, err := a.storage.EventParticipant.GetByEventID(event.ID)
		approvedCount := 0
		pendingCount := 0

		if err == nil {
			for _, p := range participants {
				if p.Status == "approved" {
					approvedCount++
				} else if p.Status == "pending" {
					pendingCount++
				}
			}
		}

		// Determine event status for display
		var displayStatus string
		if event.Status == "pending" {
			displayStatus = "На рассмотрении"
		} else if event.Status == "rejected" {
			displayStatus = "Отклонено"
		} else if event.Status == "approved" && event.EventDate.Before(time.Now()) {
			displayStatus = "Проведено"
		} else if event.Status == "approved" {
			displayStatus = "Предстоит"
		}

		eventData := map[string]interface{}{
			"id":                   event.ID,
			"title":                event.Title,
			"description":          event.Description,
			"location":             event.Location,
			"eventDate":            event.EventDate,
			"requirements":         event.Requirements,
			"status":               event.Status,
			"displayStatus":        displayStatus,
			"response":             event.Response,
			"created":              event.Created,
			"pendingParticipants":  pendingCount,
			"approvedParticipants": approvedCount,
			"requiredPeople":       event.RequiredPeople,
			"requiredSkills":       event.RequiredSkills,
			"genderPreference":     event.GenderPreference,
		}

		responseEvents = append(responseEvents, eventData)
	}

	respondWithJSON(w, http.StatusOK, responseEvents)
}

// handleCreateEventRequest handles POST /api/organization/events
func (a *API) handleCreateEventRequest(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get organization ID
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	var req EventRequestCreateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Validate request
	if req.Title == "" || req.Description == "" || req.Location == "" {
		respondWithError(w, http.StatusBadRequest, "Title, description, and location are required")
		return
	}

	// Create event request
	eventRequest := &models.EventRequest{
		Title:            req.Title,
		Description:      req.Description,
		Location:         req.Location,
		EventDate:        req.EventDate,
		StartDate:        req.StartDate,
		EndDate:          req.EndDate,
		Requirements:     req.Requirements,
		OrganizationID:   organization.ID,
		Status:           "pending",
		Created:          time.Now(),
		RequiredPeople:   req.RequiredPeople,
		RequiredSkills:   req.RequiredSkills,
		GenderPreference: req.GenderPreference,
	}

	if err := a.storage.EventRequest.Create(eventRequest); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to create event request")
		return
	}

	respondWithJSON(w, http.StatusCreated, eventRequest)
}

// handleUpdateEventRequest handles PUT /api/organization/events/{id}
func (a *API) handleUpdateEventRequest(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get organization ID
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	// Get event ID from URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Get the event request
	eventRequest, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event request not found")
		return
	}

	// Check if the event belongs to the organization
	if eventRequest.OrganizationID != organization.ID {
		respondWithError(w, http.StatusForbidden, "You don't have permission to update this event")
		return
	}

	// Can only update pending event requests
	if eventRequest.Status != "pending" {
		respondWithError(w, http.StatusBadRequest, "Can only update pending event requests")
		return
	}

	var req EventRequestUpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Update event request
	eventRequest.Title = req.Title
	eventRequest.Description = req.Description
	eventRequest.Location = req.Location
	eventRequest.EventDate = req.EventDate
	eventRequest.StartDate = req.StartDate
	eventRequest.EndDate = req.EndDate
	eventRequest.Requirements = req.Requirements
	eventRequest.RequiredPeople = req.RequiredPeople
	eventRequest.RequiredSkills = req.RequiredSkills
	eventRequest.GenderPreference = req.GenderPreference
	eventRequest.Updated = time.Now()
	eventRequest.UpdatedBy = userID

	if err := a.storage.EventRequest.Update(eventRequest); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to update event request")
		return
	}

	respondWithJSON(w, http.StatusOK, eventRequest)
}

// handleDeleteEventRequest handles DELETE /api/organization/events/{id}
func (a *API) handleDeleteEventRequest(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get organization ID
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	// Get event ID from URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Get the event request
	eventRequest, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event request not found")
		return
	}

	// Check if the event belongs to the organization
	if eventRequest.OrganizationID != organization.ID {
		respondWithError(w, http.StatusForbidden, "You don't have permission to delete this event")
		return
	}

	// Can only delete pending event requests
	if eventRequest.Status != "pending" {
		respondWithError(w, http.StatusBadRequest, "Can only delete pending event requests")
		return
	}

	if err := a.storage.EventRequest.Delete(eventID); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to delete event request")
		return
	}

	respondWithJSON(w, http.StatusOK, map[string]string{"message": "Event request deleted successfully"})
}

// handleGetEventParticipants handles GET /api/organization/events/{id}/participants
func (a *API) handleGetEventParticipants(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get organization ID
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	// Get event ID from URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Get the event request
	eventRequest, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event request not found")
		return
	}

	// Check if the event belongs to the organization
	if eventRequest.OrganizationID != organization.ID {
		respondWithError(w, http.StatusForbidden, "You don't have permission to view participants for this event")
		return
	}

	// Get participants
	participants, err := a.storage.EventParticipant.GetByEventID(eventID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get participants")
		return
	}

	// Format the participant data for response
	responseParticipants := make([]map[string]interface{}, 0, len(participants))

	for _, participant := range participants {
		// Get volunteer information
		volunteer, err := a.storage.Volunteer.GetByID(participant.VolunteerID)
		if err != nil {
			continue // Skip this participant if we can't get volunteer info
		}

		// Get user information
		user, err := a.storage.User.GetByID(volunteer.UserID)
		if err != nil {
			continue // Skip this participant if we can't get user info
		}

		participantData := map[string]interface{}{
			"id":             participant.ID,
			"volunteerId":    participant.VolunteerID,
			"volunteerName":  volunteer.FirstName + " " + volunteer.LastName,
			"volunteerEmail": user.Email,
			"status":         participant.Status,
			"message":        participant.Message,
			"created":        participant.Created,
			"skills":         volunteer.Skills,
			"location":       volunteer.Location,
			"interests":      volunteer.Interests,
		}

		responseParticipants = append(responseParticipants, participantData)
	}

	respondWithJSON(w, http.StatusOK, responseParticipants)
}

// handleCreateEventParticipant handles POST /api/volunteer/event-participants
func (a *API) handleCreateEventParticipant(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get volunteer ID
	volunteer, err := a.storage.Volunteer.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Volunteer not found")
		return
	}

	var req EventParticipantCreateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Validate request
	if req.EventID <= 0 {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Check if event exists and is approved
	event, err := a.storage.EventRequest.GetByID(req.EventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event not found")
		return
	}

	// Check if event is approved and not in the past
	if event.Status != "approved" {
		respondWithError(w, http.StatusBadRequest, "Мероприятие не одобрено модератором")
		return
	}

	if event.StartDate.Before(time.Now()) {
		respondWithError(w, http.StatusBadRequest, "Невозможно подать заявку на прошедшее мероприятие")
		return
	}

	// Check if volunteer already applied to this event
	existingParticipation, err := a.storage.EventParticipant.GetByEventAndVolunteerID(req.EventID, volunteer.ID)
	if err == nil && existingParticipation != nil {
		respondWithError(w, http.StatusConflict, "Вы уже подали заявку на это мероприятие")
		return
	}

	// Create event participant
	participant := &models.EventParticipant{
		EventID:     req.EventID,
		VolunteerID: volunteer.ID,
		Message:     req.Message,
		Status:      "pending",
		Created:     time.Now(),
		Updated:     time.Now(),
	}

	if err := a.storage.EventParticipant.Create(participant); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to create event participant")
		return
	}

	respondWithJSON(w, http.StatusCreated, participant)
}

// handleUpdateEventParticipant handles PUT /api/organization/events/{eventId}/participants/{participantId}
func (a *API) handleUpdateEventParticipant(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get organization ID
	organization, err := a.storage.Organization.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Organization not found")
		return
	}

	// Get event ID and participant ID from URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["eventId"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	participantID, err := strconv.ParseInt(vars["participantId"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid participant ID")
		return
	}

	// Get the event request
	eventRequest, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event request not found")
		return
	}

	// Check if the event belongs to the organization
	if eventRequest.OrganizationID != organization.ID {
		respondWithError(w, http.StatusForbidden, "You don't have permission to update participants for this event")
		return
	}

	// Get the participant
	participant, err := a.storage.EventParticipant.GetByID(participantID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Participant not found")
		return
	}

	// Ensure the participant is for the correct event
	if participant.EventID != eventID {
		respondWithError(w, http.StatusBadRequest, "Participant is not associated with this event")
		return
	}

	var req EventParticipantUpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Validate the status
	if req.Status != "approved" && req.Status != "rejected" {
		respondWithError(w, http.StatusBadRequest, "Status must be 'approved' or 'rejected'")
		return
	}

	// Update the participant
	participant.Status = req.Status
	participant.Message = req.Message
	participant.Updated = time.Now()
	participant.UpdatedBy = userID

	if err := a.storage.EventParticipant.Update(participant); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to update participant")
		return
	}

	// Если статус изменился на "approved", добавляем волонтера в чат-комнату мероприятия
	if req.Status == "approved" {
		// Получаем чат-комнату для мероприятия
		chatRoom, err := a.storage.Chat.GetChatRoomByEventID(eventID)
		if err == nil { // Чат-комната существует
			// Получаем ID пользователя волонтера
			volunteer, err := a.storage.Volunteer.GetByID(participant.VolunteerID)
			if err != nil {
				log.Printf("Ошибка при получении волонтера: %v", err)
			} else {
				// Создаем нового участника чата
				chatParticipant := &models.ChatParticipant{
					ChatRoomID: chatRoom.ID,
					UserID:     volunteer.UserID,
					JoinedAt:   time.Now(),
				}

				// Получаем информацию о пользователе для WebSocket уведомлений
				user, err := a.storage.User.GetByID(volunteer.UserID)
				if err != nil {
					log.Printf("Ошибка при получении пользователя: %v", err)
				} else {
					chatParticipant.Username = user.Username
					chatParticipant.UserRole = user.Role
				}

				// Добавляем пользователя в чат-комнату
				err = a.storage.Chat.AddChatParticipant(chatParticipant)
				if err != nil {
					log.Printf("Ошибка при добавлении волонтера в чат: %v", err)
					// Не прерываем выполнение запроса, т.к. основное действие (обновление статуса) уже выполнено
				} else {
					log.Printf("Волонтер (UserID: %d) успешно добавлен в чат-комнату (ID: %d)", volunteer.UserID, chatRoom.ID)

					// Отправляем уведомление через WebSocket о добавлении участника
					if a.chatHub != nil {
						a.chatHub.SendParticipantAdded(chatRoom.ID, chatParticipant)
					}
				}
			}
		} else {
			log.Printf("Чат-комната для мероприятия (ID: %d) не найдена, волонтер не добавлен в чат", eventID)
		}
	}

	respondWithJSON(w, http.StatusOK, participant)
}

// handleVolunteerGetAvailableEvents handles GET /api/volunteer/events/available
func (a *API) handleVolunteerGetAvailableEvents(w http.ResponseWriter, r *http.Request) {
	log.Printf("Получен запрос на загрузку доступных мероприятий для волонтеров")

	// Получение параметров запроса
	status := r.URL.Query().Get("status")
	minDateStr := r.URL.Query().Get("minDate")

	// Если статус не указан, используем "verified"
	if status == "" {
		status = "approved"
	}

	// Фильтр по минимальной дате
	var minDate time.Time
	var err error
	if minDateStr != "" {
		minDate, err = time.Parse("2006-01-02", minDateStr)
		if err != nil {
			log.Printf("Ошибка парсинга минимальной даты: %v", err)
			respondWithError(w, http.StatusBadRequest, "Invalid minDate format")
			return
		}
	} else {
		// Если минимальная дата не указана, используем текущую дату
		minDate = time.Now()
	}

	// Получаем все мероприятия с заданным статусом
	events, err := a.storage.EventRequest.GetByStatus(status)
	if err != nil {
		log.Printf("Ошибка получения мероприятий: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to get events")
		return
	}

	// Фильтруем мероприятия по дате (берем только те, что в будущем)
	var filteredEvents []*models.EventRequest
	for _, event := range events {
		// Используем StartDate для определения будущих мероприятий
		if !event.StartDate.IsZero() && event.StartDate.After(minDate) {
			filteredEvents = append(filteredEvents, event)
		} else if event.StartDate.IsZero() && !event.EventDate.IsZero() && event.EventDate.After(minDate) {
			// Если StartDate не указана, пробуем использовать EventDate для обратной совместимости
			filteredEvents = append(filteredEvents, event)
		}
	}

	log.Printf("Найдено %d мероприятий с статусом '%s' после даты %v",
		len(filteredEvents), status, minDate.Format("2006-01-02"))

	// Форматируем ответ
	responseEvents := make([]map[string]interface{}, 0, len(filteredEvents))
	for _, event := range filteredEvents {
		// Получаем организацию
		organization, err := a.storage.Organization.GetByID(event.OrganizationID)
		orgName := "Неизвестная организация"
		if err == nil {
			orgName = organization.Name
		}

		// Получаем количество участников
		participants, err := a.storage.EventParticipant.GetByEventID(event.ID)
		approvedCount := 0
		if err == nil {
			for _, p := range participants {
				if p.Status == "approved" {
					approvedCount++
				}
			}
		}

		// Проверяем, есть ли еще места
		hasSpace := event.RequiredPeople > approvedCount

		eventData := map[string]interface{}{
			"id":                   event.ID,
			"title":                event.Title,
			"description":          event.Description,
			"location":             event.Location,
			"startDate":            event.StartDate,
			"endDate":              event.EndDate,
			"requirements":         event.Requirements,
			"organizationId":       event.OrganizationID,
			"organizationName":     orgName,
			"requiredPeople":       event.RequiredPeople,
			"approvedParticipants": approvedCount,
			"hasSpace":             hasSpace,
			"requiredSkills":       event.RequiredSkills,
		}

		responseEvents = append(responseEvents, eventData)
	}

	log.Printf("Возвращаем %d форматированных мероприятий", len(responseEvents))
	respondWithJSON(w, http.StatusOK, responseEvents)
}

// handleVolunteerGetEvents handles GET /api/volunteer/events
func (a *API) handleVolunteerGetEvents(w http.ResponseWriter, r *http.Request) {
	// Получаем ID пользователя из контекста или JWT токена
	userID, _, _, err := getUserInfoFromContext(r)
	if err != nil {
		log.Printf("Error getting user info: %v", err)
		respondWithError(w, http.StatusUnauthorized, "Failed to authenticate user")
		return
	}

	// Get volunteer
	volunteer, err := a.storage.Volunteer.GetByUserID(userID)
	if err != nil {
		log.Printf("Error getting volunteer by user ID %d: %v", userID, err)
		respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
		return
	}

	// Get approved events
	events, err := a.storage.EventRequest.GetByStatus("approved")
	if err != nil {
		log.Printf("Error getting approved events: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to get events")
		return
	}

	log.Printf("Found %d approved events before filtering", len(events))

	// Filter out past events
	futureEvents := make([]*models.EventRequest, 0)
	for _, event := range events {
		// Используем StartDate вместо EventDate для проверки будущих событий
		if event.StartDate.After(time.Now()) {
			futureEvents = append(futureEvents, event)
			log.Printf("Added future event: ID=%d, Title=%s, StartDate=%v",
				event.ID, event.Title, event.StartDate)
		} else {
			log.Printf("Filtered out past event: ID=%d, Title=%s, StartDate=%v",
				event.ID, event.Title, event.StartDate)
		}
	}

	log.Printf("Returning %d future events after filtering", len(futureEvents))

	// Format the event data for response
	responseEvents := make([]map[string]interface{}, 0, len(futureEvents))

	for _, event := range futureEvents {
		// Get organization information
		organization, err := a.storage.Organization.GetByID(event.OrganizationID)
		if err != nil {
			continue // Skip this event if we can't get organization info
		}

		// Get participants count
		participants, err := a.storage.EventParticipant.GetByEventID(event.ID)
		approvedCount := 0
		hasApplied := false

		if err == nil {
			for _, p := range participants {
				if p.Status == "approved" {
					approvedCount++
				}
				// Check if this volunteer has already applied
				if p.VolunteerID == volunteer.ID {
					hasApplied = true
				}
			}
		}

		// Check if there's still space available
		hasSpace := event.RequiredPeople > approvedCount

		eventData := map[string]interface{}{
			"id":                   event.ID,
			"title":                event.Title,
			"description":          event.Description,
			"location":             event.Location,
			"eventDate":            event.EventDate,
			"startDate":            event.StartDate,
			"endDate":              event.EndDate,
			"requirements":         event.Requirements,
			"organizationId":       event.OrganizationID,
			"organizationName":     organization.Name,
			"requiredPeople":       event.RequiredPeople,
			"approvedParticipants": approvedCount,
			"hasSpace":             hasSpace,
			"hasApplied":           hasApplied,
			"requiredSkills":       event.RequiredSkills,
			"genderPreference":     event.GenderPreference,
		}

		responseEvents = append(responseEvents, eventData)
	}

	respondWithJSON(w, http.StatusOK, responseEvents)
}

// handleVolunteerGetEventDetails handles GET /api/volunteer/events/{id}
func (a *API) handleVolunteerGetEventDetails(w http.ResponseWriter, r *http.Request) {
	// Get event ID from URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Get the event
	event, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event not found")
		return
	}

	// Check if the event is approved and in the future
	if event.Status != "approved" {
		respondWithError(w, http.StatusBadRequest, "Event is not approved")
		return
	}

	// Use StartDate for checking future events instead of EventDate
	if event.StartDate.Before(time.Now()) {
		log.Printf("Event %d (%s) with StartDate %v is in the past",
			event.ID, event.Title, event.StartDate)
		respondWithError(w, http.StatusBadRequest, "Event is already past")
		return
	}

	// Get organization information
	organization, err := a.storage.Organization.GetByID(event.OrganizationID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get organization information")
		return
	}

	// Get participants count
	participants, err := a.storage.EventParticipant.GetByEventID(event.ID)
	approvedCount := 0

	if err == nil {
		for _, p := range participants {
			if p.Status == "approved" {
				approvedCount++
			}
		}
	}

	// Check if there's still space available
	hasSpace := event.RequiredPeople > approvedCount

	// Format the event data for response
	eventData := map[string]interface{}{
		"id":                      event.ID,
		"title":                   event.Title,
		"description":             event.Description,
		"location":                event.Location,
		"eventDate":               event.EventDate,
		"requirements":            event.Requirements,
		"organizationId":          event.OrganizationID,
		"organizationName":        organization.Name,
		"organizationDescription": organization.Description,
		"organizationWebsite":     organization.Website,
		"requiredPeople":          event.RequiredPeople,
		"approvedParticipants":    approvedCount,
		"hasSpace":                hasSpace,
		"requiredSkills":          event.RequiredSkills,
		"genderPreference":        event.GenderPreference,
	}

	respondWithJSON(w, http.StatusOK, eventData)
}

// handleVolunteerParticipateEvent handles POST /api/volunteer/events/{id}/participate
func (a *API) handleVolunteerParticipateEvent(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get volunteer ID
	volunteer, err := a.storage.Volunteer.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Volunteer not found")
		return
	}

	// Get event ID from URL
	vars := mux.Vars(r)
	eventID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid event ID")
		return
	}

	// Get the event
	event, err := a.storage.EventRequest.GetByID(eventID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event not found")
		return
	}

	// Check if the event is approved and in the future
	if event.Status != "approved" {
		respondWithError(w, http.StatusBadRequest, "Event is not approved")
		return
	}

	// Use StartDate for checking future events instead of EventDate
	if event.StartDate.Before(time.Now()) {
		log.Printf("Event %d (%s) with StartDate %v is in the past",
			event.ID, event.Title, event.StartDate)
		respondWithError(w, http.StatusBadRequest, "Event is already past")
		return
	}

	// Check if the volunteer has already applied
	existing, err := a.storage.EventParticipant.CheckExistingApplication(eventID, volunteer.ID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to check existing application")
		return
	}

	if existing {
		respondWithError(w, http.StatusBadRequest, "You have already applied to this event")
		return
	}

	// Parse request body
	var req EventRequestParticipantRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	// Create event participant
	participant := &models.EventParticipant{
		EventID:     eventID,
		VolunteerID: volunteer.ID,
		Status:      "pending",
		Message:     req.Message,
		Created:     time.Now(),
	}

	if err := a.storage.EventParticipant.Create(participant); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to create participation request")
		return
	}

	respondWithJSON(w, http.StatusCreated, participant)
}

// handleVolunteerGetEventParticipations handles GET /api/volunteer/participations
func (a *API) handleVolunteerGetEventParticipations(w http.ResponseWriter, r *http.Request) {
	// Получаем ID пользователя из контекста или JWT токена
	userID, _, _, err := getUserInfoFromContext(r)
	if err != nil {
		log.Printf("Error getting user info: %v", err)
		respondWithError(w, http.StatusUnauthorized, "Failed to authenticate user")
		return
	}

	// Get volunteer ID
	volunteer, err := a.storage.Volunteer.GetByUserID(userID)
	if err != nil {
		log.Printf("Error getting volunteer by user ID %d: %v", userID, err)
		respondWithError(w, http.StatusNotFound, "Volunteer not found")
		return
	}

	// Get volunteer's event participations
	participations, err := a.storage.EventParticipant.GetByVolunteerID(volunteer.ID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get participations")
		return
	}

	// Format the participation data for response
	responseParticipations := make([]map[string]interface{}, 0, len(participations))

	for _, participation := range participations {
		// Get event information
		event, err := a.storage.EventRequest.GetByID(participation.EventID)
		if err != nil {
			continue // Skip this participation if we can't get event info
		}

		// Get organization information
		organization, err := a.storage.Organization.GetByID(event.OrganizationID)
		if err != nil {
			continue // Skip this participation if we can't get organization info
		}

		partData := map[string]interface{}{
			"id":               participation.ID,
			"eventId":          event.ID,
			"eventTitle":       event.Title,
			"eventDate":        event.EventDate,
			"eventLocation":    event.Location,
			"organizationId":   event.OrganizationID,
			"organizationName": organization.Name,
			"status":           participation.Status,
			"message":          participation.Message,
			"created":          participation.Created,
			"isPast":           event.StartDate.Before(time.Now()),
		}

		responseParticipations = append(responseParticipations, partData)
	}

	respondWithJSON(w, http.StatusOK, responseParticipations)
}

// handleVolunteerCancelParticipation handles DELETE /api/volunteer/participations/{id}
func (a *API) handleVolunteerCancelParticipation(w http.ResponseWriter, r *http.Request) {
	userID := getUserIDFromRequest(r)

	// Get volunteer ID
	volunteer, err := a.storage.Volunteer.GetByUserID(userID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Volunteer not found")
		return
	}

	// Get participation ID from URL
	vars := mux.Vars(r)
	participationID, err := strconv.ParseInt(vars["id"], 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid participation ID")
		return
	}

	// Get the participation
	participation, err := a.storage.EventParticipant.GetByID(participationID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Participation not found")
		return
	}

	// Check if the participation belongs to the volunteer
	if participation.VolunteerID != volunteer.ID {
		respondWithError(w, http.StatusForbidden, "You don't have permission to cancel this participation")
		return
	}

	// Get the event to check if it's in the future
	event, err := a.storage.EventRequest.GetByID(participation.EventID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to get event information")
		return
	}

	// Check if the event date has already passed
	if event.StartDate.Before(time.Now()) {
		log.Printf("Cannot cancel participation for past event %d (%s) with StartDate %v",
			event.ID, event.Title, event.StartDate)
		respondWithError(w, http.StatusBadRequest, "Cannot cancel participation for past events")
		return
	}

	// Delete the participation
	if err := a.storage.EventParticipant.Delete(participationID); err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to cancel participation")
		return
	}

	respondWithJSON(w, http.StatusOK, map[string]string{"message": "Participation canceled successfully"})
}
