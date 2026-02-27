package api

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"
	"volunteermanagement/internal/app/models"

	"github.com/gorilla/mux"
	"golang.org/x/crypto/bcrypt"
)

// handleAdminGetModerators handles GET /api/admin/moderators
func (a *API) handleAdminGetModerators(w http.ResponseWriter, r *http.Request) {
	// Get all moderators from the database
	moderators, err := a.storage.User.GetByRole("moderator")
	if err != nil {
		http.Error(w, "Failed to get moderators", http.StatusInternalServerError)
		return
	}

	// Convert to response format
	response := make([]map[string]interface{}, 0, len(moderators))
	for _, mod := range moderators {
		// Get approval/rejection counts
		approvedCount, err := a.storage.Moderation.GetApprovalCount(mod.ID)
		if err != nil {
			approvedCount = 0 // Default if there's an error
		}

		rejectedCount, err := a.storage.Moderation.GetRejectionCount(mod.ID)
		if err != nil {
			rejectedCount = 0 // Default if there's an error
		}

		response = append(response, map[string]interface{}{
			"id":            mod.ID,
			"username":      mod.Username,
			"createdAt":     mod.Created,
			"approvedCount": approvedCount,
			"rejectedCount": rejectedCount,
		})
	}

	// Write response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// handleAdminCreateModerator handles POST /api/admin/moderators
func (a *API) handleAdminCreateModerator(w http.ResponseWriter, r *http.Request) {
	// Parse request body
	var requestBody struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}

	err := json.NewDecoder(r.Body).Decode(&requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Validate input
	if requestBody.Username == "" || requestBody.Password == "" {
		http.Error(w, "Username and password are required", http.StatusBadRequest)
		return
	}

	// Check if username already exists
	_, err = a.storage.User.GetByUsername(requestBody.Username)
	if err == nil {
		http.Error(w, "Username already exists", http.StatusBadRequest)
		return
	}

	// Hash the password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(requestBody.Password), bcrypt.DefaultCost)
	if err != nil {
		http.Error(w, "Failed to hash password", http.StatusInternalServerError)
		return
	}

	// Create the moderator
	moderator := &models.User{
		Username: requestBody.Username,
		Password: string(hashedPassword),
		Role:     "moderator",
		Active:   true,
		Created:  time.Now(),
		Updated:  time.Now(),
	}

	err = a.storage.User.Create(moderator)
	if err != nil {
		http.Error(w, "Failed to create moderator", http.StatusInternalServerError)
		return
	}

	// Return success response
	w.WriteHeader(http.StatusCreated)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"id":       moderator.ID,
		"username": moderator.Username,
		"role":     moderator.Role,
		"created":  moderator.Created,
	})
}

// handleAdminDeleteModerator handles DELETE /api/admin/moderators/{id}
func (a *API) handleAdminDeleteModerator(w http.ResponseWriter, r *http.Request) {
	// Get moderator ID from URL
	vars := mux.Vars(r)
	moderatorIDStr := vars["id"]

	// Convert string ID to int64
	moderatorID, err := strconv.ParseInt(moderatorIDStr, 10, 64)
	if err != nil {
		http.Error(w, "Invalid moderator ID", http.StatusBadRequest)
		return
	}

	// Check if the moderator exists and is indeed a moderator
	user, err := a.storage.User.GetByID(moderatorID)
	if err != nil {
		http.Error(w, "Moderator not found", http.StatusNotFound)
		return
	}

	if user.Role != "moderator" {
		http.Error(w, "User is not a moderator", http.StatusBadRequest)
		return
	}

	// Delete the moderator
	err = a.storage.User.Delete(moderatorID)
	if err != nil {
		http.Error(w, "Failed to delete moderator", http.StatusInternalServerError)
		return
	}

	// Return success response
	w.WriteHeader(http.StatusOK)
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message": "Moderator deleted successfully",
	})
}

// handleAdminGetPlatformStats handles GET /api/admin/statistics/platform
func (a *API) handleAdminGetPlatformStats(w http.ResponseWriter, r *http.Request) {
	// Get counts from the database
	volunteersCount, err := a.storage.User.CountByRole("volunteer")
	if err != nil {
		volunteersCount = 0 // Default if there's an error
	}

	organizationsCount, err := a.storage.User.CountByRole("organization")
	if err != nil {
		organizationsCount = 0 // Default if there's an error
	}

	moderatorsCount, err := a.storage.User.CountByRole("moderator")
	if err != nil {
		moderatorsCount = 0 // Default if there's an error
	}

	projectsCount, err := a.storage.Project.Count()
	if err != nil {
		projectsCount = 0 // Default if there's an error
	}

	activeProjectsCount, err := a.storage.Project.CountActive()
	if err != nil {
		activeProjectsCount = 0 // Default if there's an error
	}

	// Calculate approval rate
	totalDecisions, err := a.storage.Moderation.CountTotalDecisions()
	if err != nil {
		totalDecisions = 0 // Default if there's an error
	}

	totalApprovals, err := a.storage.Moderation.CountTotalApprovals()
	if err != nil {
		totalApprovals = 0 // Default if there's an error
	}

	approvalRate := 0
	if totalDecisions > 0 {
		approvalRate = int(float64(totalApprovals) / float64(totalDecisions) * 100)
	}

	// Create response
	response := map[string]interface{}{
		"volunteersCount":     volunteersCount,
		"organizationsCount":  organizationsCount,
		"moderatorsCount":     moderatorsCount,
		"projectsCount":       projectsCount,
		"activeProjectsCount": activeProjectsCount,
		"approvalRate":        approvalRate,
	}

	// Write response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// handleAdminGetModeratorStats handles GET /api/admin/statistics/moderators
func (a *API) handleAdminGetModeratorStats(w http.ResponseWriter, r *http.Request) {
	// Get all moderators
	moderators, err := a.storage.User.GetByRole("moderator")
	if err != nil {
		http.Error(w, "Failed to get moderators", http.StatusInternalServerError)
		return
	}

	// Get statistics for each moderator
	response := make([]map[string]interface{}, 0, len(moderators))
	for _, mod := range moderators {
		// Get organization approval stats
		orgApproved, err := a.storage.Moderation.CountOrganizationsApproved(mod.ID)
		if err != nil {
			orgApproved = 0 // Default if there's an error
		}

		orgRejected, err := a.storage.Moderation.CountOrganizationsRejected(mod.ID)
		if err != nil {
			orgRejected = 0 // Default if there's an error
		}

		// Get project approval stats
		projApproved, err := a.storage.Moderation.CountProjectsApproved(mod.ID)
		if err != nil {
			projApproved = 0 // Default if there's an error
		}

		projRejected, err := a.storage.Moderation.CountProjectsRejected(mod.ID)
		if err != nil {
			projRejected = 0 // Default if there's an error
		}

		response = append(response, map[string]interface{}{
			"id":                    mod.ID,
			"username":              mod.Username,
			"organizationsApproved": orgApproved,
			"organizationsRejected": orgRejected,
			"projectsApproved":      projApproved,
			"projectsRejected":      projRejected,
		})
	}

	// Write response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
