package api

import (
        "database/sql"
        "encoding/json"
        "fmt"
        "log"
        "net/http"
        "regexp"
        "sort"
        "strconv"
        "strings"
        "time"

        "github.com/gorilla/mux"
        "golang.org/x/crypto/bcrypt"
        "volunteermanagement/internal/app/models"
)

// ========== Authentication Handlers ==========

// handleValidateToken validates a JWT token and returns user information
func (a *API) handleValidateToken(w http.ResponseWriter, r *http.Request) {
        // Get token from Authorization header
        authHeader := r.Header.Get("Authorization")
        if authHeader == "" {
                respondWithError(w, http.StatusUnauthorized, "Authorization header is required")
                return
        }

        // Extract token from "Bearer <token>"
        tokenParts := strings.Split(authHeader, " ")
        if len(tokenParts) != 2 || tokenParts[0] != "Bearer" {
                respondWithError(w, http.StatusUnauthorized, "Invalid authorization format")
                return
        }

        // Validate token using the middleware function (reuse existing validation)
        userID, username, role, err := validateJWT(tokenParts[1], a.config.JWT.Secret)
        if err != nil {
                log.Printf("Token validation error: %v", err)
                respondWithError(w, http.StatusUnauthorized, "Invalid or expired token")
                return
        }

        // Return user info
        respondWithJSON(w, http.StatusOK, map[string]interface{}{
                "id":       userID,
                "username": username,
                "role":     role,
                "valid":    true,
        })
}

// validateJWT is now defined in helper.go

// getUserAndOrgFromRequest получает ID пользователя и организации из контекста запроса
// Возвращает ID пользователя, ID организации и ошибку, если она возникла
func getUserAndOrgFromRequest(r *http.Request, a *API) (int64, int64, error) {
    // Получаем ID пользователя из контекста
    userID := getUserIDFromRequest(r)
    if userID == 0 {
        return 0, 0, fmt.Errorf("ID пользователя не найден в контексте")
    }
    
    // Получаем организацию по ID пользователя
    organization, err := a.storage.Organization.GetByUserID(userID)
    if err != nil {
        return userID, 0, fmt.Errorf("Ошибка получения организации: %v", err)
    }
    
    return userID, organization.ID, nil
}

// ========== Authentication Handlers ==========

// LoginRequest represents the login request data
type LoginRequest struct {
        Username string `json:"username"`
        Password string `json:"password"`
}

// LoginResponse represents the login response data
type LoginResponse struct {
        Token string `json:"token"`
        Role  string `json:"role"`
}

// handleLogin handles user login
func (a *API) handleLogin(w http.ResponseWriter, r *http.Request) {
        var req LoginRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Debug log
        log.Printf("Login attempt: username=%s", req.Username)

        // Get user by username
        user, err := a.storage.User.GetByUsername(req.Username)
        if err != nil {
                log.Printf("Login failed: user not found: %v", err)
                respondWithError(w, http.StatusUnauthorized, "Invalid credentials")
                return
        }

        // Debug log
        log.Printf("User found: id=%d, role=%s", user.ID, user.Role)

        // Check password
        if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
                log.Printf("Login failed: password mismatch: %v", err)
                respondWithError(w, http.StatusUnauthorized, "Invalid credentials")
                return
        }

        // Generate JWT token
        token, err := generateJWT(user.ID, user.Username, user.Role, a.config.JWT.Secret, a.config.JWT.Expiration)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to generate token")
                return
        }

        // Set a cookie with the token (important for stateful handling)
        expiration := time.Now().Add(time.Duration(a.config.JWT.Expiration) * time.Hour)
        cookie := http.Cookie{
                Name:     "token",
                Value:    token,
                Expires:  expiration,
                Path:     "/",
                Secure:   r.TLS != nil,
                HttpOnly: true,
                SameSite: http.SameSiteLaxMode,
        }
        http.SetCookie(w, &cookie)

        // Include a redirect URL based on the user role
        var redirectURL string
        switch user.Role {
        case "admin":
                redirectURL = "/admin"
        case "moderator":
                redirectURL = "/moderator"
        case "volunteer":
                redirectURL = "/volunteer"
        case "organization":
                redirectURL = "/organization"
        default:
                redirectURL = "/"
        }

        respondWithJSON(w, http.StatusOK, map[string]interface{}{
                "token":       token,
                "role":        user.Role,
                "redirectURL": redirectURL,
        })
}

// VolunteerRegistrationRequest represents the volunteer registration request data
type VolunteerRegistrationRequest struct {
        Username  string `json:"username"`
        Password  string `json:"password"`
        Email     string `json:"email"`
        FirstName string `json:"firstName"`
        LastName  string `json:"lastName"`
        Phone     string `json:"phone"`
        Location  string `json:"location"`
}

// handleVolunteerRegistration handles volunteer registration
func (a *API) handleVolunteerRegistration(w http.ResponseWriter, r *http.Request) {
        var req VolunteerRegistrationRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Check if username already exists
        _, err := a.storage.User.GetByUsername(req.Username)
        if err == nil {
                respondWithError(w, http.StatusConflict, "Username already exists")
                return
        }

        // Hash password
        hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to hash password")
                return
        }

        // Create user
        user := &models.User{
                Username: req.Username,
                Password: string(hashedPassword),
                Role:     "volunteer",
                Active:   true,
                Created:  time.Now(),
                Updated:  time.Now(),
        }

        if err := a.storage.User.Create(user); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create user")
                return
        }

        // Create volunteer profile
        volunteer := &models.Volunteer{
                UserID:    user.ID,
                Email:     req.Email,
                FirstName: req.FirstName,
                LastName:  req.LastName,
                Phone:     req.Phone,
                Location:  req.Location,
                Created:   time.Now(),
                Updated:   time.Now(),
        }

        if err := a.storage.Volunteer.Create(volunteer); err != nil {
                // Rollback user creation
                _ = a.storage.User.Delete(user.ID)
                respondWithError(w, http.StatusInternalServerError, "Failed to create volunteer profile")
                return
        }

        // Generate JWT token
        token, err := generateJWT(user.ID, user.Username, user.Role, a.config.JWT.Secret, a.config.JWT.Expiration)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to generate token")
                return
        }

        respondWithJSON(w, http.StatusCreated, LoginResponse{
                Token: token,
                Role:  user.Role,
        })
}

// OrganizationRegistrationRequest represents the organization registration request data
type OrganizationRegistrationRequest struct {
        Username    string `json:"username"`
        Password    string `json:"password"`
        Name        string `json:"name"`
        Email       string `json:"email"`
        Phone       string `json:"phone"`
        Description string `json:"description"`
        Website     string `json:"website"`
        Location    string `json:"location"`
}

// handleOrganizationRegistration handles organization registration
func (a *API) handleOrganizationRegistration(w http.ResponseWriter, r *http.Request) {
        var req OrganizationRegistrationRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Check if username already exists
        _, err := a.storage.User.GetByUsername(req.Username)
        if err == nil {
                respondWithError(w, http.StatusConflict, "Username already exists")
                return
        }

        // Hash password
        hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to hash password")
                return
        }

        // Create user
        user := &models.User{
                Username: req.Username,
                Password: string(hashedPassword),
                Role:     "organization",
                Active:   true,
                Created:  time.Now(),
                Updated:  time.Now(),
        }

        if err := a.storage.User.Create(user); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create user")
                return
        }

        // Create organization profile
        organization := &models.Organization{
                UserID:      user.ID,
                Name:        req.Name,
                Email:       req.Email,
                Phone:       req.Phone,
                Description: req.Description,
                Website:     req.Website,
                Location:    req.Location,
                Verified:    true, // Организации сразу верифицированы
                Created:     time.Now(),
                Updated:     time.Now(),
        }

        if err := a.storage.Organization.Create(organization); err != nil {
                // Rollback user creation
                _ = a.storage.User.Delete(user.ID)
                respondWithError(w, http.StatusInternalServerError, "Failed to create organization profile")
                return
        }

        // Generate JWT token
        token, err := generateJWT(user.ID, user.Username, user.Role, a.config.JWT.Secret, a.config.JWT.Expiration)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to generate token")
                return
        }

        respondWithJSON(w, http.StatusCreated, LoginResponse{
                Token: token,
                Role:  user.Role,
        })
}

// ========== Admin Handlers ==========

// ModeratorRequest represents the moderator creation request data
type ModeratorRequest struct {
        Username string `json:"username"`
        Password string `json:"password"`
}

// handleGetModerators handles getting all moderators
func (a *API) handleGetModerators(w http.ResponseWriter, r *http.Request) {
        moderators, err := a.storage.User.GetByRole("moderator")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get moderators")
                return
        }

        // Don't send passwords
        for i := range moderators {
                moderators[i].Password = ""
        }

        respondWithJSON(w, http.StatusOK, moderators)
}

// handleCreateModerator handles creating a new moderator
func (a *API) handleCreateModerator(w http.ResponseWriter, r *http.Request) {
        var req ModeratorRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Check if username already exists
        _, err := a.storage.User.GetByUsername(req.Username)
        if err == nil {
                respondWithError(w, http.StatusConflict, "Username already exists")
                return
        }

        // Hash password
        hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to hash password")
                return
        }

        // Create moderator
        moderator := &models.User{
                Username: req.Username,
                Password: string(hashedPassword),
                Role:     "moderator",
                Active:   true,
                Created:  time.Now(),
                Updated:  time.Now(),
        }

        if err := a.storage.User.Create(moderator); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create moderator")
                return
        }

        // Don't send password
        moderator.Password = ""

        respondWithJSON(w, http.StatusCreated, moderator)
}

// handleDeleteModerator handles deleting a moderator
func (a *API) handleDeleteModerator(w http.ResponseWriter, r *http.Request) {
        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid moderator ID")
                return
        }

        // Get moderator
        moderator, err := a.storage.User.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Moderator not found")
                return
        }

        // Check if it's a moderator
        if moderator.Role != "moderator" {
                respondWithError(w, http.StatusBadRequest, "User is not a moderator")
                return
        }

        // Delete moderator
        if err := a.storage.User.Delete(id); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to delete moderator")
                return
        }

        respondWithJSON(w, http.StatusOK, map[string]string{"message": "Moderator deleted successfully"})
}

// StatsResponse represents the statistics response data
type StatsResponse struct {
        Volunteers            int `json:"volunteers"`
        Organizations         int `json:"organizations"`
        VerifiedOrganizations int `json:"verifiedOrganizations"`
        Projects              int `json:"projects"`
        VerifiedProjects      int `json:"verifiedProjects"`
        Applications          int `json:"applications"`
        ApprovedApplications  int `json:"approvedApplications"`
        RejectedApplications  int `json:"rejectedApplications"`
        Moderators            int `json:"moderators"`
}

// handleGetStats handles getting platform statistics
func (a *API) handleGetStats(w http.ResponseWriter, r *http.Request) {
        volunteerCount, err := a.storage.User.CountByRole("volunteer")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get volunteer count")
                return
        }

        organizationCount, err := a.storage.User.CountByRole("organization")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get organization count")
                return
        }

        verifiedOrganizationCount, err := a.storage.Organization.CountByVerified(true)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get verified organization count")
                return
        }

        projectCount, err := a.storage.Project.Count()
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get project count")
                return
        }

        verifiedProjectCount, err := a.storage.Project.CountByVerified(true)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get verified project count")
                return
        }

        applicationCount, err := a.storage.Application.Count()
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get application count")
                return
        }

        approvedApplicationCount, err := a.storage.Application.CountByStatus("approved")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get approved application count")
                return
        }

        rejectedApplicationCount, err := a.storage.Application.CountByStatus("rejected")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get rejected application count")
                return
        }

        moderatorCount, err := a.storage.User.CountByRole("moderator")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get moderator count")
                return
        }

        stats := StatsResponse{
                Volunteers:            volunteerCount,
                Organizations:         organizationCount,
                VerifiedOrganizations: verifiedOrganizationCount,
                Projects:              projectCount,
                VerifiedProjects:      verifiedProjectCount,
                Applications:          applicationCount,
                ApprovedApplications:  approvedApplicationCount,
                RejectedApplications:  rejectedApplicationCount,
                Moderators:            moderatorCount,
        }

        respondWithJSON(w, http.StatusOK, stats)
}

// ========== Moderator Handlers ==========

// handleVerifyProjects handles getting projects pending verification
func (a *API) handleVerifyProjects(w http.ResponseWriter, r *http.Request) {
        projects, err := a.storage.Project.GetByVerified(false)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get projects")
                return
        }

        // Create response with organization names
        type ProjectWithOrgName struct {
                ID                 int64     `json:"id"`
                OrganizationID     int64     `json:"organizationId"`
                OrganizationName   string    `json:"organizationName,omitempty"`
                Title              string    `json:"title"`
                Description        string    `json:"description"`
                Location           string    `json:"location"`
                Category           string    `json:"category"`
                StartDate          time.Time `json:"startDate"`
                EndDate            time.Time `json:"endDate"`
                Requirements       string    `json:"requirements"`
                VolunteersRequired int       `json:"volunteersRequired"`
                Verified           bool      `json:"verified"`
                ModeratorMessage   string    `json:"moderatorMessage,omitempty"`
                VerifiedBy         *int64    `json:"verifiedBy,omitempty"`
                Created            time.Time `json:"created"`
                Updated            time.Time `json:"updated"`
        }

        enhancedProjects := make([]ProjectWithOrgName, 0, len(projects))

        for _, project := range projects {
                enhancedProject := ProjectWithOrgName{
                        ID:                 project.ID,
                        OrganizationID:     project.OrganizationID,
                        Title:              project.Title,
                        Description:        project.Description,
                        Location:           project.Location,
                        Category:           project.Category,
                        StartDate:          project.StartDate,
                        EndDate:            project.EndDate,
                        Requirements:       project.Requirements,
                        VolunteersRequired: project.VolunteersRequired,
                        Verified:           project.Verified,
                        ModeratorMessage:   project.ModeratorMessage,
                        VerifiedBy:         project.VerifiedBy,
                        Created:            project.Created,
                        Updated:            project.Updated,
                        OrganizationName:   "Неизвестная организация",
                }

                org, err := a.storage.Organization.GetByID(project.OrganizationID)
                if err == nil {
                        enhancedProject.OrganizationName = org.Name
                }

                enhancedProjects = append(enhancedProjects, enhancedProject)
        }

        respondWithJSON(w, http.StatusOK, enhancedProjects)
}

// VerifyRequest represents the verification request data
type VerifyRequest struct {
        Verified bool   `json:"verified"`
        Message  string `json:"message,omitempty"`
}

// handleVerifyProject handles verifying a project
func (a *API) handleVerifyProject(w http.ResponseWriter, r *http.Request) {
        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid project ID")
                return
        }

        var req VerifyRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Get project
        project, err := a.storage.Project.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Project not found")
                return
        }

        // Get current user (moderator) ID from JWT token
        userID, _, _, err := getUserInfoFromContext(r)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get user information")
                return
        }

        // Update verification status and moderator message
        project.Verified = req.Verified
        project.ModeratorMessage = req.Message
        project.VerifiedBy = &userID // Set the moderator ID
        project.Updated = time.Now()

        if err := a.storage.Project.Update(project); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update project")
                return
        }

        respondWithJSON(w, http.StatusOK, project)
}

// handleVerifyOrganizations handles getting organizations pending verification
func (a *API) handleVerifyOrganizations(w http.ResponseWriter, r *http.Request) {
        organizations, err := a.storage.Organization.GetByVerified(false)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get organizations")
                return
        }

        respondWithJSON(w, http.StatusOK, organizations)
}

// handleVerifyOrganization handles verifying an organization
func (a *API) handleVerifyOrganization(w http.ResponseWriter, r *http.Request) {
        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid organization ID")
                return
        }

        var req VerifyRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Get organization
        organization, err := a.storage.Organization.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization not found")
                return
        }

        // Get moderator ID from the request context
        userID := getUserIDFromRequest(r)
        if userID == 0 {
                respondWithError(w, http.StatusInternalServerError, "Failed to get user information")
                return
        }

        // Update verification status
        organization.Verified = req.Verified
        organization.Updated = time.Now()

        // Set the verified_by field if organization is being verified
        if req.Verified {
                organization.VerifiedBy = &userID
        } else {
                organization.VerifiedBy = nil
        }

        if err := a.storage.Organization.Update(organization); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update organization")
                return
        }

        respondWithJSON(w, http.StatusOK, organization)
}

// ========== Volunteer Handlers ==========

// handleGetVolunteerProfile handles getting a volunteer's profile
func (a *API) handleGetVolunteerProfile(w http.ResponseWriter, r *http.Request) {
        // Получаем ID пользователя из контекста или JWT токена
        userID, _, _, err := getUserInfoFromContext(r)
        if err != nil {
                log.Printf("Error getting user info: %v", err)
                respondWithError(w, http.StatusUnauthorized, "Failed to authenticate user")
                return
        }

        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting volunteer by user ID %d: %v", userID, err)
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        respondWithJSON(w, http.StatusOK, volunteer)
}

// VolunteerProfileUpdateRequest represents the volunteer profile update request data
type VolunteerProfileUpdateRequest struct {
        Email     string   `json:"email"`
        FirstName string   `json:"firstName"`
        LastName  string   `json:"lastName"`
        Phone     string   `json:"phone"`
        Location  string   `json:"location"`
        Skills    []string `json:"skills"`
        Interests []string `json:"interests"`
}

// handleUpdateVolunteerProfile handles updating a volunteer's profile
func (a *API) handleUpdateVolunteerProfile(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        var req VolunteerProfileUpdateRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Get volunteer
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        // Update volunteer profile
        volunteer.Email = req.Email
        volunteer.FirstName = req.FirstName
        volunteer.LastName = req.LastName
        volunteer.Phone = req.Phone
        volunteer.Location = req.Location
        volunteer.Skills = req.Skills
        volunteer.Interests = req.Interests
        volunteer.Updated = time.Now()

        if err := a.storage.Volunteer.Update(volunteer); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update volunteer profile")
                return
        }

        respondWithJSON(w, http.StatusOK, volunteer)
}

// handleGetProjects handles getting all verified projects
func (a *API) handleGetProjects(w http.ResponseWriter, r *http.Request) {
        // Get filter parameters
        location := r.URL.Query().Get("location")
        category := r.URL.Query().Get("category")
        startDate := r.URL.Query().Get("startDate")
        endDate := r.URL.Query().Get("endDate")
        organization := r.URL.Query().Get("organization")
        featured := r.URL.Query().Get("featured") == "true"

        log.Printf("Getting projects with filters: location=%s, category=%s, featured=%v", location, category, featured)

        // Get base filtered projects
        projects, err := a.storage.Project.GetVerifiedFiltered(location, category)
        if err != nil {
                log.Printf("Error getting projects: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Failed to get projects")
                return
        }

        log.Printf("Successfully retrieved %d projects", len(projects))

        // If featured parameter is true, select 3 newest projects
        if featured {
                // Sort by creation date (newest first)
                sort.Slice(projects, func(i, j int) bool {
                        return projects[i].Created.After(projects[j].Created)
                })

                // Take only first 3 (or fewer if less available)
                maxFeatured := 3
                if len(projects) > maxFeatured {
                        projects = projects[:maxFeatured]
                }

                // Return early since we don't need other filters for featured
                respondWithJSON(w, http.StatusOK, projects)
                return
        }

        // Apply additional filters if provided
        var startDateFilter, endDateFilter time.Time

        if startDate != "" {
                parsedDate, err := time.Parse("2006-01-02", startDate)
                if err != nil {
                        log.Printf("Error parsing start date: %v", err)
                        respondWithError(w, http.StatusBadRequest, "Invalid start date format")
                        return
                }
                startDateFilter = parsedDate
        }

        if endDate != "" {
                parsedDate, err := time.Parse("2006-01-02", endDate)
                if err != nil {
                        log.Printf("Error parsing end date: %v", err)
                        respondWithError(w, http.StatusBadRequest, "Invalid end date format")
                        return
                }
                endDateFilter = parsedDate
        }

        // Apply additional filtering if needed
        if !startDateFilter.IsZero() || !endDateFilter.IsZero() || organization != "" {
                filteredProjects := []*models.Project{}

                for _, project := range projects {
                        // Filter by start date
                        if !startDateFilter.IsZero() && project.StartDate.Before(startDateFilter) {
                                continue
                        }

                        // Filter by end date
                        if !endDateFilter.IsZero() && project.StartDate.After(endDateFilter) {
                                continue
                        }

                        // Filter by organization name
                        if organization != "" {
                                org, err := a.storage.Organization.GetByID(project.OrganizationID)
                                if err != nil || !strings.Contains(strings.ToLower(org.Name), strings.ToLower(organization)) {
                                        continue
                                }
                        }

                        // Project passed all filters
                        filteredProjects = append(filteredProjects, project)
                }

                projects = filteredProjects
        }

        respondWithJSON(w, http.StatusOK, projects)
}

// handleSearchProjects handles search across projects
func (a *API) handleSearchProjects(w http.ResponseWriter, r *http.Request) {
        query := r.URL.Query().Get("query")
        if query == "" {
                respondWithError(w, http.StatusBadRequest, "Search query is required")
                return
        }

        // Get all verified projects first
        projects, err := a.storage.Project.GetVerifiedFiltered("", "")
        if err != nil {
                log.Printf("Error getting verified projects for search: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Error searching projects")
                return
        }

        // Perform search on the projects
        searchResults := []*models.Project{}
        lowerQuery := strings.ToLower(query)

        for _, project := range projects {
                // Search in title, description, location, and requirements
                if strings.Contains(strings.ToLower(project.Title), lowerQuery) ||
                        strings.Contains(strings.ToLower(project.Description), lowerQuery) ||
                        strings.Contains(strings.ToLower(project.Location), lowerQuery) ||
                        strings.Contains(strings.ToLower(project.Requirements), lowerQuery) {
                        searchResults = append(searchResults, project)
                        continue
                }

                // Search in organization name
                org, err := a.storage.Organization.GetByID(project.OrganizationID)
                if err == nil && strings.Contains(strings.ToLower(org.Name), lowerQuery) {
                        searchResults = append(searchResults, project)
                        continue
                }

                // Search in required skills
                for _, skill := range project.RequiredSkills {
                        if strings.Contains(strings.ToLower(skill), lowerQuery) {
                                searchResults = append(searchResults, project)
                                break
                        }
                }
        }

        respondWithJSON(w, http.StatusOK, searchResults)
}

// handleGetVolunteerApplications handles getting a volunteer's applications
func (a *API) handleGetVolunteerApplications(w http.ResponseWriter, r *http.Request) {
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

        applications, err := a.storage.Application.GetByVolunteerID(volunteer.ID)
        if err != nil {
                log.Printf("Error getting applications for volunteer ID %d: %v", volunteer.ID, err)
                respondWithError(w, http.StatusInternalServerError, "Failed to get applications")
                return
        }

        respondWithJSON(w, http.StatusOK, applications)
}

// ApplicationRequest represents the application creation request data
type ApplicationRequest struct {
        ProjectID int64  `json:"projectId"`
        Message   string `json:"message"`
}

// handleCreateApplication handles creating a new application
func (a *API) handleCreateApplication(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        var req ApplicationRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                log.Printf("Error decoding application request: %v", err)
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        log.Printf("Received application request: projectId=%d, from userID=%d", req.ProjectID, userID)

        // Get volunteer
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error finding volunteer for userID %d: %v", userID, err)
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        log.Printf("Found volunteer ID: %d for userID: %d", volunteer.ID, userID)

        // Check if project exists and is verified
        log.Printf("Looking for project with ID: %d", req.ProjectID)
        project, err := a.storage.Project.GetByID(req.ProjectID)
        if err != nil {
                log.Printf("Error finding project with ID %d: %v", req.ProjectID, err)
                respondWithError(w, http.StatusNotFound, "Project not found")
                return
        }
        log.Printf("Found project with ID %d: %s", project.ID, project.Title)

        if !project.Verified {
                respondWithError(w, http.StatusBadRequest, "Cannot apply to unverified project")
                return
        }

        // Check if application already exists
        existing, err := a.storage.Application.GetByVolunteerAndProject(volunteer.ID, req.ProjectID)
        if err == nil && existing != nil {
                respondWithError(w, http.StatusConflict, "Application already exists")
                return
        }

        // Create application
        application := &models.Application{
                VolunteerID: volunteer.ID,
                ProjectID:   req.ProjectID,
                Status:      "pending",
                Message:     req.Message,
                Created:     time.Now(),
                Updated:     time.Now(),
        }

        if err := a.storage.Application.Create(application); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create application")
                return
        }

        respondWithJSON(w, http.StatusCreated, application)
}

// ApplicationUpdateRequest represents the application update request data
type ApplicationUpdateRequest struct {
        Status string `json:"status"` // Only allow "cancelled" for volunteers
}

// handleUpdateApplication handles updating an application (for volunteers to cancel)
func (a *API) handleUpdateApplication(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid application ID")
                return
        }

        var req ApplicationUpdateRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Only allow cancelling
        if req.Status != "cancelled" {
                respondWithError(w, http.StatusBadRequest, "Volunteers can only cancel applications")
                return
        }

        // Get volunteer
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        // Get application
        application, err := a.storage.Application.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Application not found")
                return
        }

        // Check if application belongs to volunteer
        if application.VolunteerID != volunteer.ID {
                respondWithError(w, http.StatusForbidden, "Application does not belong to this volunteer")
                return
        }

        // Update application
        application.Status = req.Status
        application.Updated = time.Now()

        if err := a.storage.Application.Update(application); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update application")
                return
        }

        respondWithJSON(w, http.StatusOK, application)
}

// ReviewRequest represents the review creation request data
type ReviewRequest struct {
        Rating  int    `json:"rating"`
        Comment string `json:"comment"`
        EventId int64  `json:"eventId,omitempty"`
        EventID int64  `json:"EventId,omitempty"` // Поле для совместимости с интерфейсом
}

// handleVolunteerGetCalendarEvents handles getting volunteer's calendar events
func (a *API) handleVolunteerGetCalendarEvents(w http.ResponseWriter, r *http.Request) {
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

        // Get approved applications for this volunteer
        applications, err := a.storage.Application.GetByVolunteerIDAndStatus(volunteer.ID, "approved")
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get applications")
                return
        }

        // Struct for calendar event response
        type CalendarEvent struct {
                ID               int64     `json:"id"`
                ProjectID        int64     `json:"projectId"`
                Title            string    `json:"title"`
                Description      string    `json:"description"`
                Location         string    `json:"location"`
                StartDate        time.Time `json:"startDate"`
                EndDate          time.Time `json:"endDate"`
                Status           string    `json:"status"`
                OrganizationID   int64     `json:"organizationId"`
                OrganizationName string    `json:"organizationName"`
                ContactInfo      string    `json:"contactInfo"`
                Feedback         string    `json:"feedback,omitempty"`
                HasReview        bool      `json:"hasReview"`
                Category         string    `json:"category,omitempty"`
        }

        calendarEvents := []CalendarEvent{}

        // Convert applications to calendar events
        for _, app := range applications {
                // Get project info
                project, err := a.storage.Project.GetByID(app.ProjectID)
                if err != nil {
                        continue
                }

                // Get organization info
                org, err := a.storage.Organization.GetByID(project.OrganizationID)
                if err != nil {
                        continue
                }

                // Check if volunteer has already reviewed this organization
                hasReview, err := a.storage.Review.HasVolunteerReviewedOrganization(volunteer.ID, org.ID)
                if err != nil {
                        hasReview = false
                }

                event := CalendarEvent{
                        ID:               app.ID,
                        ProjectID:        project.ID,
                        Title:            project.Title,
                        Description:      project.Description,
                        Location:         project.Location,
                        StartDate:        project.StartDate,
                        EndDate:          project.EndDate,
                        Status:           app.Status,
                        OrganizationID:   org.ID,
                        OrganizationName: org.Name,
                        ContactInfo:      org.Email,
                        Feedback:         app.OrganizationFeedback,
                        HasReview:        hasReview,
                        Category:         project.Category,
                }

                calendarEvents = append(calendarEvents, event)
        }

        respondWithJSON(w, http.StatusOK, calendarEvents)
}

// Функции handleVolunteerGetEvents и handleVolunteerGetEventDetails определены в event_handlers.go

// handleVolunteerGetNotifications handles getting volunteer notifications
func (a *API) handleVolunteerGetNotifications(w http.ResponseWriter, r *http.Request) {
        userID, _, _, err := getUserInfoFromContext(r)
        if err != nil {
                log.Printf("Error getting user info: %v", err)
                respondWithError(w, http.StatusUnauthorized, "Failed to authenticate user")
                return
        }

        log.Printf("handleVolunteerGetNotifications for userID: %d", userID)

        // Get volunteer
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting volunteer by user ID %d: %v", userID, err)
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        log.Printf("Found volunteer ID: %d", volunteer.ID)

        // Структура для уведомления
        type Notification struct {
                ID       int64     `json:"id"`
                Message  string    `json:"message"`
                Type     string    `json:"type"`
                Read     bool      `json:"read"`
                Created  time.Time `json:"created"`
                EntityID int64     `json:"entityId,omitempty"`
        }

        // Инициализируем пустой массив для уведомлений
        notifications := []Notification{}

        // Сразу вернем пустой массив, чтобы клиент не видел ошибку
        respondWithJSON(w, http.StatusOK, notifications)
}

// handleVolunteerMarkNotificationRead handles marking a notification as read
func (a *API) handleVolunteerMarkNotificationRead(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        vars := mux.Vars(r)
        notificationID, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid notification ID")
                return
        }

        // Get volunteer
        volunteerInfo, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        // В реальном приложении мы бы обновили уведомление в базе данных
        // Mark notification as read in database (in this mock implementation we just return success)
        _ = notificationID   // Use the variable to avoid unused warning
        _ = volunteerInfo.ID // Use the variable to avoid unused warning

        // For now, just return success
        respondWithJSON(w, http.StatusOK, map[string]bool{"success": true})
}

// EventReviewRequest represents a review for an event
type EventReviewRequest struct {
        Rating  int    `json:"rating"`
        Comment string `json:"comment"`
        EventID int64  `json:"eventId"`
}

// Обработчики для участия волонтеров в мероприятиях определены в event_handlers.go

// handleVolunteerCreateOrganizationReview handles creating a review for an organization after an event
func (a *API) handleVolunteerCreateOrganizationReview(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        vars := mux.Vars(r)
        organizationID, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid organization ID")
                return
        }

        var req EventReviewRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Validate rating
        if req.Rating < 1 || req.Rating > 5 {
                respondWithError(w, http.StatusBadRequest, "Rating must be between 1 and 5")
                return
        }

        // Get volunteer
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        // Check if organization exists
        organization, err := a.storage.Organization.GetByID(organizationID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization not found")
                return
        }

        // Check if the volunteer participated in the specific event
        if req.EventID > 0 {
                // Get application for this event
                application, err := a.storage.Application.GetByID(req.EventID)
                if err != nil || application.VolunteerID != volunteer.ID {
                        respondWithError(w, http.StatusForbidden, "You can only review organizations after participating in their events")
                        return
                }

                // Check if the event is completed
                project, err := a.storage.Project.GetByID(application.ProjectID)
                if err != nil || project.OrganizationID != organizationID || !project.EndDate.Before(time.Now()) {
                        respondWithError(w, http.StatusForbidden, "You can only review organizations after events are completed")
                        return
                }
        }

        // Create review
        review := &models.OrganizationReview{
                VolunteerID:    volunteer.ID,
                OrganizationID: organization.ID,
                Rating:         req.Rating,
                Comment:        req.Comment,
                EventID:        req.EventID,
                Created:        time.Now(),
        }

        if err := a.storage.Review.CreateOrganizationReview(review); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create review")
                return
        }

        respondWithJSON(w, http.StatusCreated, review)
}

// handleVolunteerGetReviews обрабатывает запрос на получение всех отзывов о волонтере
// handleVolunteerGetReviews handles the request to get all reviews for a volunteer
func (a *API) handleVolunteerGetReviews(w http.ResponseWriter, r *http.Request) {
        // Получаем ID волонтера из контекста пользователя
        // Get volunteer ID from user context
        userID := getUserIDFromRequest(r)
        if userID == 0 {
                respondWithError(w, http.StatusForbidden, "Доступ запрещен: пользователь не аутентифицирован")
                return
        }
        
        // Получаем роль пользователя
        role := getUserRoleFromRequest(r)
        if role != "volunteer" {
                respondWithError(w, http.StatusForbidden, "Доступ запрещен: только волонтеры могут просматривать свои отзывы")
                return
        }

        // Получаем профиль волонтера
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Ошибка при получении профиля волонтера: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить профиль волонтера")
                return
        }

        // Получаем отзывы о волонтере из репозитория
        // Get reviews for the volunteer from repository
        reviews, err := a.storage.Review.GetVolunteerReviews(volunteer.ID)
        if err != nil {
                log.Printf("Ошибка при получении отзывов о волонтере: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы")
                return
        }

        // Формируем ответ
        // Form the response
        response := map[string]interface{}{
                "reviews": reviews,
        }

        respondWithJSON(w, http.StatusOK, response)
}

// handleCreateOrganizationReview handles creating a review for an organization
func (a *API) handleCreateOrganizationReview(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        vars := mux.Vars(r)
        organizationID, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid organization ID")
                return
        }

        var req ReviewRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Validate rating
        if req.Rating < 1 || req.Rating > 5 {
                respondWithError(w, http.StatusBadRequest, "Rating must be between 1 and 5")
                return
        }

        // Get volunteer
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Volunteer profile not found")
                return
        }

        // Check if organization exists
        organization, err := a.storage.Organization.GetByID(organizationID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization not found")
                return
        }

        // Check if volunteer has participated in any of organization's projects
        hasParticipated, err := a.storage.Application.HasVolunteerParticipatedInOrganizationProject(volunteer.ID, organization.ID)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to check participation")
                return
        }

        if !hasParticipated {
                respondWithError(w, http.StatusForbidden, "Cannot review organization without participating in its projects")
                return
        }

        // Create review
        review := &models.OrganizationReview{
                VolunteerID:    volunteer.ID,
                OrganizationID: organization.ID,
                Rating:         req.Rating,
                Comment:        req.Comment,
                Created:        time.Now(),
        }

        if err := a.storage.Review.CreateOrganizationReview(review); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create review")
                return
        }

        respondWithJSON(w, http.StatusCreated, review)
}

// ========== Organization Handlers ==========

// handleGetOrganizationOwnProfile handles getting the current organization's own profile
func (a *API) handleGetOrganizationOwnProfile(w http.ResponseWriter, r *http.Request) {
        // Получаем ID пользователя из контекста
        userIDStr := r.Context().Value("userID").(string)
        if userIDStr == "" {
                log.Printf("Ошибка: ID пользователя не найден в контексте")
                respondWithError(w, http.StatusUnauthorized, "Authentication required")
                return
        }

        userID, err := strconv.ParseInt(userIDStr, 10, 64)
        if err != nil {
                log.Printf("Ошибка при конвертации ID пользователя: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Invalid user ID format")
                return
        }

        log.Printf("Получение профиля организации для пользователя ID: %d", userID)

        // Получение организации по ID пользователя
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                log.Printf("Ошибка при получении организации по ID пользователя %d: %v", userID, err)
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        // Непосредственно возвращаем профиль организации
        respondWithJSON(w, http.StatusOK, organization)
}

// handleGetOrganizationPublic handles getting basic public info about an organization
func (a *API) handleGetOrganizationPublic(w http.ResponseWriter, r *http.Request) {
        // This endpoint is public
        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid organization ID")
                return
        }

        organization, err := a.storage.Organization.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization not found")
                return
        }

        // Возвращаем только базовую информацию об организации
        response := map[string]interface{}{
                "id":          organization.ID,
                "name":        organization.Name,
                "description": organization.Description,
                "location":    organization.Location,
                "website":     organization.Website,
        }

        respondWithJSON(w, http.StatusOK, response)
}

// handleGetOrganizationProfile handles getting an organization's profile
func (a *API) handleGetOrganizationProfile(w http.ResponseWriter, r *http.Request) {
        // This endpoint is public
        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid organization ID")
                return
        }

        organization, err := a.storage.Organization.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization not found")
                return
        }

        // Get organization's reviews
        reviews, err := a.storage.Review.GetByOrganizationID(id)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get reviews")
                return
        }

        // Get organization's verified projects
        projects, err := a.storage.Project.GetVerifiedByOrganizationID(id)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get projects")
                return
        }

        // Combine data
        response := map[string]interface{}{
                "organization": organization,
                "reviews":      reviews,
                "projects":     projects,
        }

        respondWithJSON(w, http.StatusOK, response)
}

// OrganizationProfileUpdateRequest represents the organization profile update request data
type OrganizationProfileUpdateRequest struct {
        Name        string `json:"name"`
        Email       string `json:"email"`
        Phone       string `json:"phone"`
        Description string `json:"description"`
        Website     string `json:"website"`
        Location    string `json:"location"`
}

// handleUpdateOrganizationProfile handles updating an organization's profile
func (a *API) handleUpdateOrganizationProfile(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        var req OrganizationProfileUpdateRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        // Update organization profile
        organization.Name = req.Name
        organization.Email = req.Email
        organization.Phone = req.Phone
        organization.Description = req.Description
        organization.Website = req.Website
        organization.Location = req.Location
        organization.Updated = time.Now()

        if err := a.storage.Organization.Update(organization); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update organization profile")
                return
        }

        respondWithJSON(w, http.StatusOK, organization)
}

// handleGetOrganizationProjects handles getting an organization's projects
func (a *API) handleGetOrganizationProjects(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        projects, err := a.storage.Project.GetByOrganizationID(organization.ID)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get projects")
                return
        }

        respondWithJSON(w, http.StatusOK, projects)
}

// ProjectRequest represents the project creation request data
type ProjectRequest struct {
        Title              string    `json:"title"`
        Description        string    `json:"description"`
        Location           string    `json:"location"`
        Category           string    `json:"category"`
        StartDate          time.Time `json:"startDate"`
        EndDate            time.Time `json:"endDate"`
        Requirements       string    `json:"requirements"`
        VolunteersRequired int       `json:"volunteersRequired"`
}

// handleCreateProject handles creating a new project
func (a *API) handleCreateProject(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        var req ProjectRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        // Create project (автоматически верифицированный)
        project := &models.Project{
                OrganizationID:     organization.ID,
                Title:              req.Title,
                Description:        req.Description,
                Location:           req.Location,
                Category:           req.Category,
                StartDate:          req.StartDate,
                EndDate:            req.EndDate,
                Requirements:       req.Requirements,
                VolunteersRequired: req.VolunteersRequired,
                Verified:           true, // Проекты также автоматически верифицированы
                Created:            time.Now(),
                Updated:            time.Now(),
        }

        if err := a.storage.Project.Create(project); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to create project")
                return
        }

        respondWithJSON(w, http.StatusCreated, project)
}

// handleUpdateProject handles updating a project
func (a *API) handleUpdateProject(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid project ID")
                return
        }

        var req ProjectRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        // Get project
        project, err := a.storage.Project.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Project not found")
                return
        }

        // Check if project belongs to organization
        if project.OrganizationID != organization.ID {
                respondWithError(w, http.StatusForbidden, "Project does not belong to this organization")
                return
        }

        // Update project
        project.Title = req.Title
        project.Description = req.Description
        project.Location = req.Location
        project.Category = req.Category
        project.StartDate = req.StartDate
        project.EndDate = req.EndDate
        project.Requirements = req.Requirements
        project.VolunteersRequired = req.VolunteersRequired
        project.Verified = true // Сохраняем статус верификации
        project.Updated = time.Now()

        if err := a.storage.Project.Update(project); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update project")
                return
        }

        respondWithJSON(w, http.StatusOK, project)
}

// ========== Event Chronology Handlers ==========

// handleGetEventChronology возвращает хронологию мероприятия
func (a *API) handleGetEventChronology(w http.ResponseWriter, r *http.Request) {
    // Обработка preflight CORS запросов
    if r.Method == "OPTIONS" {
        w.WriteHeader(http.StatusOK)
        return
    }
    
    log.Printf("Handle get event chronology, method: %s", r.Method)
    
    // Получаем ID события из URL
    vars := mux.Vars(r)
    eventID, err := strconv.ParseInt(vars["id"], 10, 64)
    if err != nil {
        respondWithError(w, http.StatusBadRequest, "Неверный ID мероприятия")
        return
    }
    
    log.Printf("Getting chronology for event ID: %d", eventID)

    // Проверяем роль пользователя
    role := r.Context().Value("role")
    if role == nil {
        log.Println("Ошибка доступа: role не найден в контексте")
        respondWithError(w, http.StatusForbidden, "Доступ запрещен")
        return
    }
    
    roleStr, ok := role.(string)
    if !ok || roleStr != "organization" {
        log.Printf("Ошибка доступа: недостаточно прав, роль: %v", role)
        respondWithError(w, http.StatusForbidden, "Доступ запрещен: недостаточно прав")
        return
    }
    
    // Получаем ID пользователя и организации из контекста
    userID, orgID, err := getUserAndOrgFromRequest(r, a)
    if err != nil {
        log.Printf("Ошибка получения информации о пользователе: %v", err)
        respondWithError(w, http.StatusForbidden, "Доступ запрещен")
        return
    }
    
    log.Printf("User ID: %d, Organization ID: %d", userID, orgID)

    // Проверяем, принадлежит ли мероприятие организации
    event, err := a.storage.EventRequest.GetByID(eventID)
    if err != nil {
        log.Printf("Ошибка при получении мероприятия: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось получить данные мероприятия")
        return
    }

    if event.OrganizationID != orgID {
        respondWithError(w, http.StatusForbidden, "Вы не имеете доступа к этому мероприятию")
        return
    }

    // Получаем хронологию мероприятия
    chronology, err := a.storage.Chronology.GetChronologyByEventID(eventID)
    if err != nil {
        // Если хронология не найдена, возвращаем пустой ответ, а не ошибку
        if err == sql.ErrNoRows {
            respondWithJSON(w, http.StatusOK, nil)
            return
        }
        log.Printf("Ошибка при получении хронологии: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось получить хронологию мероприятия")
        return
    }

    respondWithJSON(w, http.StatusOK, chronology)
}

// handleCreateEventChronology создает новую хронологию мероприятия
func (a *API) handleCreateEventChronology(w http.ResponseWriter, r *http.Request) {
    // Обработка preflight CORS запросов
    if r.Method == "OPTIONS" {
        w.WriteHeader(http.StatusOK)
        return
    }
    
    log.Printf("Handle create event chronology, method: %s", r.Method)
    
    // Получаем ID события из URL
    vars := mux.Vars(r)
    eventID, err := strconv.ParseInt(vars["id"], 10, 64)
    if err != nil {
        respondWithError(w, http.StatusBadRequest, "Неверный ID мероприятия")
        return
    }
    
    log.Printf("Creating chronology for event ID: %d", eventID)

    // Проверяем роль пользователя
    role := r.Context().Value("role")
    if role == nil {
        log.Println("Ошибка доступа: role не найден в контексте")
        respondWithError(w, http.StatusForbidden, "Доступ запрещен")
        return
    }
    
    roleStr, ok := role.(string)
    if !ok || roleStr != "organization" {
        log.Printf("Ошибка доступа: недостаточно прав, роль: %v", role)
        respondWithError(w, http.StatusForbidden, "Доступ запрещен: недостаточно прав")
        return
    }
    
    // Получаем ID пользователя и организации из контекста
    userID, orgID, err := getUserAndOrgFromRequest(r, a)
    if err != nil {
        log.Printf("Ошибка получения информации о пользователе: %v", err)
        respondWithError(w, http.StatusForbidden, "Доступ запрещен")
        return
    }
    
    log.Printf("User ID: %d, Organization ID: %d", userID, orgID)

    // Проверяем, принадлежит ли мероприятие организации
    event, err := a.storage.EventRequest.GetByID(eventID)
    if err != nil {
        log.Printf("Ошибка при получении мероприятия: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось получить данные мероприятия")
        return
    }

    if event.OrganizationID != orgID {
        respondWithError(w, http.StatusForbidden, "Вы не имеете доступа к этому мероприятию")
        return
    }

    // Декодируем данные хронологии из запроса как EventChronologyRequest
    var requestData models.EventChronologyRequest
    if err := json.NewDecoder(r.Body).Decode(&requestData); err != nil {
        log.Printf("Ошибка при разборе данных хронологии: %v", err)
        respondWithError(w, http.StatusBadRequest, "Неверный формат данных")
        return
    }
    
    log.Printf("Получены данные хронологии: %+v", requestData)
    
    // Преобразуем строки дат в time.Time
    startDate, err := time.Parse("2006-01-02", requestData.ActualStartDate)
    if err != nil {
        log.Printf("Ошибка парсинга даты начала: %v", err)
        respondWithError(w, http.StatusBadRequest, "Неверный формат даты начала")
        return
    }
    
    endDate, err := time.Parse("2006-01-02", requestData.ActualEndDate)
    if err != nil {
        log.Printf("Ошибка парсинга даты окончания: %v", err)
        respondWithError(w, http.StatusBadRequest, "Неверный формат даты окончания")
        return
    }
    
    // Проверяем формат времени (должен быть HH:MM)
    timePattern := regexp.MustCompile(`^([01]\d|2[0-3]):([0-5]\d)$`)
    
    if !timePattern.MatchString(requestData.ActualStartTime) {
        log.Printf("Неверный формат времени начала: %s", requestData.ActualStartTime)
        respondWithError(w, http.StatusBadRequest, "Неверный формат времени начала (должно быть ЧЧ:ММ)")
        return
    }
    
    if !timePattern.MatchString(requestData.ActualEndTime) {
        log.Printf("Неверный формат времени окончания: %s", requestData.ActualEndTime)
        respondWithError(w, http.StatusBadRequest, "Неверный формат времени окончания (должно быть ЧЧ:ММ)")
        return
    }
    
    // Форматируем время для хранения в базе - добавляем секунды (00)
    startTimeStr := requestData.ActualStartTime + ":00"
    endTimeStr := requestData.ActualEndTime + ":00"
    
    // Создаем объект хронологии
    chronologyData := models.EventChronology{
        EventID:               eventID,
        ActualStartDate:       startDate,
        ActualEndDate:         endDate,
        ActualStartTime:       startTimeStr,
        ActualEndTime:         endTimeStr,
        ActualVolunteersCount: requestData.ActualVolunteersCount,
        Status:                requestData.Status,
        Notes:                 requestData.Notes,
        Created:               time.Now(),
        CreatedBy:             userID,
    }
    
    // Сохраняем хронологию
    id, err := a.storage.Chronology.CreateChronology(&chronologyData)
    if err != nil {
        log.Printf("Ошибка при сохранении хронологии: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось сохранить хронологию")
        return
    }
    
    // Установим полученный ID
    chronologyData.ID = id

    respondWithJSON(w, http.StatusCreated, chronologyData)
}

// handleUpdateEventChronology обновляет существующую хронологию мероприятия
func (a *API) handleUpdateEventChronology(w http.ResponseWriter, r *http.Request) {
    // Обработка preflight CORS запросов
    if r.Method == "OPTIONS" {
        w.WriteHeader(http.StatusOK)
        return
    }
    
    log.Printf("Handle update event chronology, method: %s", r.Method)
    
    // Получаем ID хронологии из URL
    vars := mux.Vars(r)
    chronologyID, err := strconv.ParseInt(vars["id"], 10, 64)
    if err != nil {
        respondWithError(w, http.StatusBadRequest, "Неверный ID хронологии")
        return
    }
    
    log.Printf("Updating chronology with ID: %d", chronologyID)

    // Проверяем доступ через отдельные значения в контексте
    userIDStr := r.Context().Value("userID")
    if userIDStr == nil {
        log.Println("Ошибка доступа: userID не найден в контексте")
        respondWithError(w, http.StatusForbidden, "Доступ запрещен")
        return
    }
    
    role := r.Context().Value("role")
    if role == nil {
        log.Println("Ошибка доступа: role не найден в контексте")
        respondWithError(w, http.StatusForbidden, "Доступ запрещен")
        return
    }
    
    // Проверяем роль пользователя
    roleStr, ok := role.(string)
    if !ok || roleStr != "organization" {
        log.Printf("Ошибка доступа: недостаточно прав, роль: %v", role)
        respondWithError(w, http.StatusForbidden, "Доступ запрещен: недостаточно прав")
        return
    }
    
    // Получаем ID пользователя
    userID, err := strconv.ParseInt(userIDStr.(string), 10, 64)
    if err != nil {
        log.Printf("Ошибка парсинга ID пользователя: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Ошибка идентификации пользователя")
        return
    }

    // Сначала получаем текущую хронологию
    chronology, err := a.storage.Chronology.GetChronologyByID(chronologyID)
    if err != nil {
        log.Printf("Ошибка при получении хронологии: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось получить хронологию")
        return
    }

    // Проверяем, принадлежит ли мероприятие организации
    event, err := a.storage.EventRequest.GetByID(int64(chronology.EventID))
    if err != nil {
        log.Printf("Ошибка при получении мероприятия: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось получить данные мероприятия")
        return
    }

    // Проверяем, принадлежит ли мероприятие текущей организации
    organization, err := a.storage.Organization.GetByUserID(userID)
    if err != nil {
        log.Printf("Ошибка при получении организации: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось идентифицировать организацию")
        return
    }

    if event.OrganizationID != organization.ID {
        respondWithError(w, http.StatusForbidden, "Вы не имеете доступа к этому мероприятию")
        return
    }

    // Декодируем данные хронологии из запроса
    var chronologyRequest models.EventChronologyRequest
    if err := json.NewDecoder(r.Body).Decode(&chronologyRequest); err != nil {
        log.Printf("Ошибка при разборе данных запроса хронологии: %v", err)
        respondWithError(w, http.StatusBadRequest, "Неверный формат данных")
        return
    }
    
    log.Printf("Received chronology update request: %+v", chronologyRequest)
    
    // Парсим даты и времена из запроса
    actualStartDate, err := time.Parse("2006-01-02", chronologyRequest.ActualStartDate)
    if err != nil {
        log.Printf("Ошибка при парсинге даты начала: %v", err)
        respondWithError(w, http.StatusBadRequest, "Неверный формат даты начала")
        return
    }
    
    actualEndDate, err := time.Parse("2006-01-02", chronologyRequest.ActualEndDate)
    if err != nil {
        log.Printf("Ошибка при парсинге даты окончания: %v", err)
        respondWithError(w, http.StatusBadRequest, "Неверный формат даты окончания")
        return
    }
    
    // Парсим время и сохраняем часы и минуты
    startTimeParts := strings.Split(chronologyRequest.ActualStartTime, ":")
    endTimeParts := strings.Split(chronologyRequest.ActualEndTime, ":")
    
    if len(startTimeParts) != 2 || len(endTimeParts) != 2 {
        log.Printf("Неверный формат времени: %s или %s", chronologyRequest.ActualStartTime, chronologyRequest.ActualEndTime)
        respondWithError(w, http.StatusBadRequest, "Неверный формат времени (должен быть HH:MM)")
        return
    }
    
    startHour, err := strconv.Atoi(startTimeParts[0])
    if err != nil || startHour < 0 || startHour > 23 {
        log.Printf("Неверные часы начала: %s", startTimeParts[0])
        respondWithError(w, http.StatusBadRequest, "Неверные часы начала (должны быть от 0 до 23)")
        return
    }
    
    startMin, err := strconv.Atoi(startTimeParts[1])
    if err != nil || startMin < 0 || startMin > 59 {
        log.Printf("Неверные минуты начала: %s", startTimeParts[1])
        respondWithError(w, http.StatusBadRequest, "Неверные минуты начала (должны быть от 0 до 59)")
        return
    }
    
    endHour, err := strconv.Atoi(endTimeParts[0])
    if err != nil || endHour < 0 || endHour > 23 {
        log.Printf("Неверные часы окончания: %s", endTimeParts[0])
        respondWithError(w, http.StatusBadRequest, "Неверные часы окончания (должны быть от 0 до 23)")
        return
    }
    
    endMin, err := strconv.Atoi(endTimeParts[1])
    if err != nil || endMin < 0 || endMin > 59 {
        log.Printf("Неверные минуты окончания: %s", endTimeParts[1])
        respondWithError(w, http.StatusBadRequest, "Неверные минуты окончания (должны быть от 0 до 59)")
        return
    }
    
    // Форматируем время для сохранения в БД
    actualStartTimeStr := fmt.Sprintf("%02d:%02d:00", startHour, startMin)
    actualEndTimeStr := fmt.Sprintf("%02d:%02d:00", endHour, endMin)
    
    log.Printf("Обработка времени: startTime=%s, endTime=%s", actualStartTimeStr, actualEndTimeStr)
    
    // Создаем обновленный объект хронологии
    updatedChronology := models.EventChronology{
        ID:                    chronologyID,
        EventID:               chronology.EventID,
        ActualStartDate:       actualStartDate,
        ActualEndDate:         actualEndDate,
        ActualStartTime:       actualStartTimeStr,
        ActualEndTime:         actualEndTimeStr,
        ActualVolunteersCount: chronologyRequest.ActualVolunteersCount,
        Status:                chronologyRequest.Status,
        Notes:                 chronologyRequest.Notes,
        CreatedBy:             chronology.CreatedBy,
        Updated:               time.Now(),
    }
    
    // Обновляем хронологию
    if err := a.storage.Chronology.UpdateChronology(&updatedChronology); err != nil {
        log.Printf("Ошибка при обновлении хронологии: %v", err)
        respondWithError(w, http.StatusInternalServerError, "Не удалось обновить хронологию")
        return
    }
    
    // Обновляем список посещаемости, если он предоставлен
    if chronologyRequest.Attendances != nil {
        // Используем массовое обновление вместо удаления и создания
        // Это сохранит существующие записи и обновит флаг attended
        attendanceIDs := make([]int64, len(chronologyRequest.Attendances))
        for i, id := range chronologyRequest.Attendances {
            attendanceIDs[i] = int64(id)
        }

        if err := a.storage.Chronology.BulkUpsertAttendances(chronologyID, attendanceIDs); err != nil {
            log.Printf("Ошибка при массовом обновлении посещаемости: %v", err)
            respondWithError(w, http.StatusInternalServerError, "Не удалось обновить информацию о посещаемости")
            return
        }
        log.Printf("Успешно обновлены данные о посещаемости для хронологии ID %d", chronologyID)
    }
    
    // Получаем обновленную хронологию с данными о посещаемости
    updatedChronologyWithAttendances, err := a.storage.Chronology.GetChronologyByID(chronologyID)
    if err != nil {
        log.Printf("Ошибка при получении обновленной хронологии: %v", err)
        respondWithJSON(w, http.StatusOK, map[string]interface{}{
            "success": true,
            "message": "Хронология обновлена успешно, но не удалось загрузить обновленные данные",
        })
        return
    }
    
    respondWithJSON(w, http.StatusOK, updatedChronologyWithAttendances)
}

// handleGetOrganizationApplications handles getting applications for an organization's projects
func (a *API) handleGetOrganizationApplications(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        applications, err := a.storage.Application.GetByOrganizationID(organization.ID)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to get applications")
                return
        }

        respondWithJSON(w, http.StatusOK, applications)
}

// ApplicationStatusRequest represents the application status update request data
type ApplicationStatusRequest struct {
        Status string `json:"status"` // approved, rejected
}

// handleUpdateApplicationStatus handles updating an application's status
func (a *API) handleUpdateApplicationStatus(w http.ResponseWriter, r *http.Request) {
        userID := getUserIDFromRequest(r)

        vars := mux.Vars(r)
        id, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid application ID")
                return
        }

        var req ApplicationStatusRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Validate status
        if req.Status != "approved" && req.Status != "rejected" {
                respondWithError(w, http.StatusBadRequest, "Invalid status. Must be 'approved' or 'rejected'")
                return
        }

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        // Get application
        application, err := a.storage.Application.GetByID(id)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Application not found")
                return
        }

        // Get project
        project, err := a.storage.Project.GetByID(application.ProjectID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Project not found")
                return
        }

        // Check if project belongs to organization
        if project.OrganizationID != organization.ID {
                respondWithError(w, http.StatusForbidden, "Application is not for this organization's project")
                return
        }

        // Update application
        application.Status = req.Status
        application.Updated = time.Now()

        if err := a.storage.Application.Update(application); err != nil {
                respondWithError(w, http.StatusInternalServerError, "Failed to update application")
                return
        }

        respondWithJSON(w, http.StatusOK, application)
}

// handleCreateVolunteerReview handles creating a review for a volunteer
func (a *API) handleCreateVolunteerReview(w http.ResponseWriter, r *http.Request) {
        // Обработка preflight CORS запросов
        if r.Method == "OPTIONS" {
            w.WriteHeader(http.StatusOK)
            return
        }
        
        // Получаем информацию о пользователе из контекста
        userID := getUserIDFromRequest(r)
        if userID == 0 {
            respondWithError(w, http.StatusForbidden, "Доступ запрещен: пользователь не аутентифицирован")
            return
        }
        
        // Получаем роль пользователя
        role := getUserRoleFromRequest(r)
        if role == "" {
            respondWithError(w, http.StatusForbidden, "Доступ запрещен: роль пользователя не определена")
            return
        }
        
        // Проверяем, что пользователь - организация
        if role != "organization" {
            respondWithError(w, http.StatusForbidden, "Только организации могут оставлять отзывы о волонтерах")
            return
        }

        vars := mux.Vars(r)
        volunteerID, err := strconv.ParseInt(vars["id"], 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid volunteer ID")
                return
        }

        var req ReviewRequest
        if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
                respondWithError(w, http.StatusBadRequest, "Invalid request payload")
                return
        }

        // Validate rating
        if req.Rating < 1 || req.Rating > 5 {
                respondWithError(w, http.StatusBadRequest, "Rating must be between 1 and 5")
                return
        }

        // Get organization
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Organization profile not found")
                return
        }

        // Check if volunteer exists
        volunteer, err := a.storage.Volunteer.GetByID(volunteerID)
        if err != nil {
                respondWithError(w, http.StatusNotFound, "Volunteer not found")
                return
        }

        // Определяем ID мероприятия (предпочитаем EventId, если есть)
        eventID := req.EventId
        if req.EventID > 0 {
            eventID = req.EventID
        }
        
        // Если указан eventId, проверяем участие волонтера в этом мероприятии
        if eventID > 0 {
                // Проверяем, принадлежит ли мероприятие организации
                event, err := a.storage.EventRequest.GetByID(eventID)
                if err != nil {
                        respondWithError(w, http.StatusNotFound, "Event not found")
                        return
                }

                // Проверяем, принадлежит ли мероприятие данной организации
                if event.OrganizationID != organization.ID {
                        respondWithError(w, http.StatusForbidden, "You can only review volunteers from your own events")
                        return
                }

                // Проверяем, участвовал ли волонтер в этом мероприятии
                participated, err := a.storage.EventParticipant.HasVolunteerParticipatedInEvent(volunteer.ID, event.ID)
                if err != nil {
                        respondWithError(w, http.StatusInternalServerError, "Failed to check participation")
                        return
                }

                if !participated {
                        respondWithError(w, http.StatusForbidden, "Volunteer has not participated in this event")
                        return
                }
        } else {
                // Если eventId не указан, проверяем участие в любом проекте организации (старое поведение)
                hasParticipated, err := a.storage.Application.HasVolunteerParticipatedInOrganizationProject(volunteer.ID, organization.ID)
                if err != nil {
                        respondWithError(w, http.StatusInternalServerError, "Failed to check participation")
                        return
                }

                if !hasParticipated {
                        respondWithError(w, http.StatusForbidden, "Cannot review volunteer without them participating in your projects")
                        return
                }
        }

        // Create review
        review := &models.VolunteerReview{
                OrganizationID: organization.ID,
                VolunteerID:    volunteer.ID,
                Rating:         req.Rating,
                Comment:        req.Comment,
                Created:        time.Now(),
        }

        // Добавляем ID мероприятия в отзыв, если он указан
        if eventID > 0 {
                review.EventID = eventID
        }

        if err := a.storage.Review.CreateVolunteerReview(review); err != nil {
                log.Printf("Ошибка создания отзыва: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Failed to create review")
                return
        }

        respondWithJSON(w, http.StatusCreated, review)
}
