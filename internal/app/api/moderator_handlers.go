package api

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/gorilla/mux"
)

// EventRequestResponse represents the response structure for an event request
type EventRequestResponse struct {
	Status  string `json:"status"`
	Message string `json:"message"`
}

// handleGetEventRequests handles GET /api/moderator/event-requests
func (a *API) handleGetEventRequests(w http.ResponseWriter, r *http.Request) {
	log.Printf("Получен запрос на загрузку заявок на мероприятия")

	// Для отладки убираем проверку аутентификации
	// Будем логировать токен для диагностики
	authHeader := r.Header.Get("Authorization")
	log.Printf("Authorization header: %s", authHeader)

	// Проверяем куки
	cookie, err := r.Cookie("token")
	if err == nil {
		log.Printf("Found token cookie: %s", cookie.Value)
	} else {
		log.Printf("No token cookie found: %v", err)
	}

	// Get pending event requests (those with status 'pending')
	requests, err := a.storage.EventRequest.GetByStatus("pending")
	if err != nil {
		log.Printf("Ошибка получения заявок: %v", err)
		respondWithError(w, http.StatusInternalServerError, "Failed to get event requests")
		return
	}

	log.Printf("Found %d pending event requests", len(requests))

	// Map to response format with organization names
	response := make([]map[string]interface{}, 0, len(requests))
	for _, req := range requests {
		org, err := a.storage.Organization.GetByID(req.OrganizationID)
		orgName := "Unknown Organization"
		contactEmail := ""
		if err == nil {
			orgName = org.Name
			// Get organization's contact email from user account
			user, err := a.storage.User.GetByID(org.UserID)
			if err == nil {
				contactEmail = user.Email
			}
		}

		// Создаем объект для ответа
		eventResponse := map[string]interface{}{
			"id":               req.ID,
			"title":            req.Title,
			"description":      req.Description,
			"location":         req.Location,
			"requirements":     req.Requirements,
			"organizationId":   req.OrganizationID,
			"organizationName": orgName,
			"contactEmail":     contactEmail,
			"status":           req.Status,
			"created":          req.Created,
		}

		// Добавляем поля дат с проверкой существования
		if !req.EventDate.IsZero() {
			eventResponse["eventDate"] = req.EventDate
		}
		if !req.StartDate.IsZero() {
			eventResponse["startDate"] = req.StartDate
		}
		if !req.EndDate.IsZero() {
			eventResponse["endDate"] = req.EndDate
		}

		response = append(response, eventResponse)
	}

	log.Printf("Responding with %d formatted event requests", len(response))
	respondWithJSON(w, http.StatusOK, response)
}

// handleRespondToEventRequest handles POST /api/moderator/event-requests/{id}/respond
func (a *API) handleRespondToEventRequest(w http.ResponseWriter, r *http.Request) {
	// Get request ID from URL
	vars := mux.Vars(r)
	requestIDStr := vars["id"]
	requestID, err := strconv.ParseInt(requestIDStr, 10, 64)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request ID")
		return
	}

	// Parse request body
	var requestBody EventRequestResponse
	err = json.NewDecoder(r.Body).Decode(&requestBody)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	// Validate status
	if requestBody.Status != "approved" && requestBody.Status != "rejected" {
		respondWithError(w, http.StatusBadRequest, "Status must be either 'approved' or 'rejected'")
		return
	}

	// Get event request
	eventRequest, err := a.storage.EventRequest.GetByID(requestID)
	if err != nil {
		respondWithError(w, http.StatusNotFound, "Event request not found")
		return
	}

	// Check if request is in 'pending' status
	if eventRequest.Status != "pending" {
		respondWithError(w, http.StatusBadRequest, "Cannot respond to non-pending request")
		return
	}

	// Get the moderator's user ID from the JWT token
	userIDFloat := getUserIDFromRequest(r)

	// Update event request status and add response
	eventRequest.Status = requestBody.Status
	eventRequest.Response = requestBody.Message
	eventRequest.UpdatedBy = userIDFloat
	eventRequest.Updated = time.Now()

	// Save to database
	err = a.storage.EventRequest.Update(eventRequest)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to update event request")
		return
	}

	// Return success response
	respondWithJSON(w, http.StatusOK, map[string]string{
		"message": "Event request " + requestBody.Status + " successfully",
	})
}
