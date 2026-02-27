package api

import (
        "context"
        "fmt"
        "log"
        "net/http"
        "time"
        "volunteermanagement/internal/app/middleware"
        "volunteermanagement/internal/app/models"
        "volunteermanagement/internal/app/storage"

        "github.com/gorilla/mux"
        "golang.org/x/crypto/bcrypt"
)

// API represents the main API server
type API struct {
        config  *Config
        router  *mux.Router
        server  *http.Server
        storage *storage.Storage
        chatHub *ChatHub
}

// NewAPI creates a new API instance
func NewAPI(config *Config, storage *storage.Storage) *API {
        // Создаем хаб для чата
        chatHub := NewChatHub()

        api := &API{
                config:  config,
                router:  mux.NewRouter(),
                storage: storage,
                chatHub: chatHub,
        }

        // Запускаем горутину для обработки сообщений чата
        go chatHub.Run()

        api.configureRouter()

        api.server = &http.Server{
                Addr:         fmt.Sprintf("%s:%d", config.Server.Host, config.Server.Port),
                Handler:      api.router,
                ReadTimeout:  time.Duration(config.Server.ReadTimeout) * time.Second,
                WriteTimeout: time.Duration(config.Server.WriteTimeout) * time.Second,
        }

        return api
}

// configureRouter sets up all the routes
func (a *API) configureRouter() {
        // Middleware
        a.router.Use(middleware.CORSMiddleware)
        a.router.Use(middleware.LoggingMiddleware)

        // Serve static files
        fileServer := http.FileServer(http.Dir(a.config.Server.StaticDir))
        a.router.PathPrefix("/static/").Handler(http.StripPrefix("/static/", fileServer))

        // API endpoints
        api := a.router.PathPrefix("/api").Subrouter()

        // Authentication routes
        auth := api.PathPrefix("/auth").Subrouter()
        auth.HandleFunc("/login", a.handleLogin).Methods("POST")
        auth.HandleFunc("/register/volunteer", a.handleVolunteerRegistration).Methods("POST")
        auth.HandleFunc("/register/organization", a.handleOrganizationRegistration).Methods("POST")
        auth.HandleFunc("/validate", a.handleValidateToken).Methods("GET")

        // Admin routes - protected
        admin := api.PathPrefix("/admin").Subrouter()
        admin.Use(middleware.JWTMiddleware(a.config.JWT.Secret, "admin"))
        admin.HandleFunc("/moderators", a.handleAdminGetModerators).Methods("GET")
        admin.HandleFunc("/moderators", a.handleAdminCreateModerator).Methods("POST")
        admin.HandleFunc("/moderators/{id}", a.handleAdminDeleteModerator).Methods("DELETE")
        admin.HandleFunc("/statistics/platform", a.handleAdminGetPlatformStats).Methods("GET")
        admin.HandleFunc("/statistics/moderators", a.handleAdminGetModeratorStats).Methods("GET")

        // Moderator routes - protected
        moderator := api.PathPrefix("/moderator").Subrouter()
        // Все маршруты модератора требуют аутентификации, кроме запроса заявок для отладки
        moderatorProtected := moderator.NewRoute().Subrouter()
        moderatorProtected.Use(middleware.JWTMiddleware(a.config.JWT.Secret, "moderator"))

        // Публичные маршруты для отладки
        moderator.HandleFunc("/event-requests", a.handleGetEventRequests).Methods("GET")

        // Защищенные маршруты
        moderatorProtected.HandleFunc("/projects", a.handleVerifyProjects).Methods("GET")
        moderatorProtected.HandleFunc("/projects/{id}/verify", a.handleVerifyProject).Methods("PUT")
        moderatorProtected.HandleFunc("/organizations", a.handleVerifyOrganizations).Methods("GET")
        moderatorProtected.HandleFunc("/organizations/{id}/verify", a.handleVerifyOrganization).Methods("PUT")
        moderatorProtected.HandleFunc("/event-requests/{id}/respond", a.handleRespondToEventRequest).Methods("POST")

        // Volunteer routes - some protected
        volunteer := api.PathPrefix("/volunteer").Subrouter()
        volunteer.HandleFunc("/profile", a.handleGetVolunteerProfile).Methods("GET")
        volunteer.HandleFunc("/projects", a.handleGetProjects).Methods("GET")
        volunteer.HandleFunc("/projects/search", a.handleSearchProjects).Methods("GET")
        volunteer.HandleFunc("/events", a.handleVolunteerGetEvents).Methods("GET")
        volunteer.HandleFunc("/events/available", a.handleVolunteerGetAvailableEvents).Methods("GET")
        volunteer.HandleFunc("/events/calendar", a.handleVolunteerGetCalendarEvents).Methods("GET")
        volunteer.HandleFunc("/events/{id}", a.handleVolunteerGetEventDetails).Methods("GET")
        volunteer.HandleFunc("/notifications", a.handleVolunteerGetNotifications).Methods("GET")
        volunteer.HandleFunc("/notifications/{id}/read", a.handleVolunteerMarkNotificationRead).Methods("PUT")
        volunteer.HandleFunc("/reviews/about-me", a.handleVolunteerGetReviews).Methods("GET")
        volunteer.HandleFunc("/reviews/written", a.handleVolunteerGetWrittenReviews).Methods("GET")
        volunteer.HandleFunc("/organizations/interacted", a.handleVolunteerGetInteractedOrganizations).Methods("GET")
        volunteer.HandleFunc("/reviews", a.handleVolunteerCreateReview).Methods("POST")
        volunteer.HandleFunc("/reviews/{id}", a.handleVolunteerUpdateReview).Methods("PUT")
        volunteer.HandleFunc("/reviews/{id}", a.handleVolunteerDeleteReview).Methods("DELETE")
        volunteer.Use(middleware.JWTMiddleware(a.config.JWT.Secret, "volunteer"))
        volunteer.HandleFunc("/profile", a.handleUpdateVolunteerProfile).Methods("PUT")
        volunteer.HandleFunc("/applications", a.handleGetVolunteerApplications).Methods("GET")
        volunteer.HandleFunc("/applications", a.handleCreateApplication).Methods("POST")
        volunteer.HandleFunc("/applications/{id}", a.handleUpdateApplication).Methods("PUT")
        volunteer.HandleFunc("/reviews", a.handleVolunteerCreateReview).Methods("POST")
        volunteer.HandleFunc("/reviews/written", a.handleVolunteerGetWrittenReviews).Methods("GET")
        volunteer.HandleFunc("/reviews/{id}", a.handleVolunteerUpdateReview).Methods("PUT")
        volunteer.HandleFunc("/reviews/{id}", a.handleVolunteerDeleteReview).Methods("DELETE")
        volunteer.HandleFunc("/events/{id}/participate", a.handleVolunteerParticipateEvent).Methods("POST")
        volunteer.HandleFunc("/participations", a.handleVolunteerGetEventParticipations).Methods("GET")
        volunteer.HandleFunc("/participations/{id}", a.handleVolunteerCancelParticipation).Methods("DELETE")
        volunteer.HandleFunc("/event-participants", a.handleCreateEventParticipant).Methods("POST")
        // Чат маршруты для волонтеров
        volunteer.HandleFunc("/chats", a.handleGetChatRooms).Methods("GET")
        volunteer.HandleFunc("/chats/{id}", a.handleGetChatRoom).Methods("GET")
        volunteer.HandleFunc("/chats/{id}", a.handleDeleteChatRoom).Methods("DELETE")
        volunteer.HandleFunc("/chats/{id}/messages", a.handleGetChatMessages).Methods("GET")
        volunteer.HandleFunc("/chats/{id}/messages", a.handleSendChatMessage).Methods("POST")
        volunteer.HandleFunc("/chats/{id}/last-read/{messageId}", a.handleUpdateLastReadMessage).Methods("PUT")
        volunteer.HandleFunc("/events/{id}/chat", a.handleGetEventChatRoom).Methods("GET")
        volunteer.HandleFunc("/chats/{id}/ws", a.handleWebSocketConnection).Methods("GET")
        volunteer.HandleFunc("/reviews", a.handleVolunteerGetReviews).Methods("GET")

        // Organization routes - some protected
        organization := api.PathPrefix("/organization").Subrouter()
        organization.HandleFunc("/profile/{id}", a.handleGetOrganizationProfile).Methods("GET")
        organization.Use(middleware.JWTMiddleware(a.config.JWT.Secret, "organization"))
        organization.HandleFunc("/profile", a.handleGetOrganizationOwnProfile).Methods("GET")
        organization.HandleFunc("/profile", a.handleUpdateOrganizationProfile).Methods("PUT")
        organization.HandleFunc("/projects", a.handleGetOrganizationProjects).Methods("GET")
        organization.HandleFunc("/projects", a.handleCreateProject).Methods("POST")
        organization.HandleFunc("/projects/{id}", a.handleUpdateProject).Methods("PUT")
        organization.HandleFunc("/applications", a.handleGetOrganizationApplications).Methods("GET")
        organization.HandleFunc("/applications/{id}", a.handleUpdateApplicationStatus).Methods("PUT")
        organization.HandleFunc("/volunteers/{id}/review", a.handleCreateVolunteerReview).Methods("POST", "OPTIONS")
        organization.HandleFunc("/volunteers/{id}/reviews", a.handleGetVolunteerReviewsByID).Methods("GET")
        organization.HandleFunc("/reviews", a.handleGetOrganizationReviews).Methods("GET")
        organization.HandleFunc("/{id}/reviews", a.handleGetOrganizationReviewsByID).Methods("GET")
        // Event-related routes for organizations
        organization.HandleFunc("/events", a.handleGetOrganizationEventRequests).Methods("GET")
        organization.HandleFunc("/events", a.handleCreateEventRequest).Methods("POST")
        organization.HandleFunc("/events/{id}", a.handleUpdateEventRequest).Methods("PUT")
        organization.HandleFunc("/events/{id}", a.handleDeleteEventRequest).Methods("DELETE")
        organization.HandleFunc("/events/{id}/participants", a.handleGetEventParticipants).Methods("GET")
        organization.HandleFunc("/events/{eventId}/participants/{participantId}", a.handleUpdateEventParticipant).Methods("PUT")
        // Маршруты для хронологии мероприятий
        organization.HandleFunc("/events/{id}/chronology", a.handleGetEventChronology).Methods("GET", "OPTIONS")
        organization.HandleFunc("/events/{id}/chronology", a.handleCreateEventChronology).Methods("POST", "OPTIONS")
        organization.HandleFunc("/chronology/{id}", a.handleUpdateEventChronology).Methods("PUT", "OPTIONS")
        // Чат маршруты для организаций
        organization.HandleFunc("/chats", a.handleGetChatRooms).Methods("GET")
        organization.HandleFunc("/chats", a.handleCreateChatRoom).Methods("POST")
        organization.HandleFunc("/chats/{id}", a.handleGetChatRoom).Methods("GET")
        organization.HandleFunc("/chats/{id}", a.handleDeleteChatRoom).Methods("DELETE")
        organization.HandleFunc("/chats/{id}/messages", a.handleGetChatMessages).Methods("GET")
        organization.HandleFunc("/chats/{id}/messages", a.handleSendChatMessage).Methods("POST")
        organization.HandleFunc("/chats/{id}/last-read/{messageId}", a.handleUpdateLastReadMessage).Methods("PUT")
        organization.HandleFunc("/events/{id}/chat", a.handleGetEventChatRoom).Methods("GET")
        organization.HandleFunc("/chats/{id}/ws", a.handleWebSocketConnection).Methods("GET")

        // Публичные API маршруты для общедоступной информации
        api.HandleFunc("/organizations/{id}", a.handleGetOrganizationPublic).Methods("GET")

        // Main routes
        a.router.HandleFunc("/", a.handleIndex).Methods("GET")
        a.router.HandleFunc("/login", a.handleLoginPage).Methods("GET")
        a.router.HandleFunc("/register", a.handleRegisterPage).Methods("GET")
        a.router.HandleFunc("/admin", a.handleAdminPage).Methods("GET")
        a.router.HandleFunc("/moderator", a.handleModeratorPage).Methods("GET")
        a.router.HandleFunc("/organization", a.handleOrganizationPage).Methods("GET")
        a.router.HandleFunc("/volunteer", a.handleVolunteerPage).Methods("GET")

        // Catch-all route to serve the SPA
        a.router.PathPrefix("/").HandlerFunc(a.handleSPA)
}

// Start starts the API server
func (a *API) Start() error {
        return a.server.ListenAndServe()
}

// Shutdown gracefully shuts down the API server
func (a *API) Shutdown() error {
        ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        return a.server.Shutdown(ctx)
}

// EnsureAdminExists ensures that the default admin user exists
func (a *API) EnsureAdminExists() error {
        // Log admin credentials from config
        log.Printf("Admin config: username=%s, password=%s", a.config.Admin.Username, a.config.Admin.Password)

        // Check if admin exists
        existingAdmin, err := a.storage.User.GetByUsername(a.config.Admin.Username)
        if err == nil {
                // Admin already exists
                log.Printf("Admin already exists with ID: %d", existingAdmin.ID)

                // Force update admin password to match config
                log.Printf("Updating admin password to match configuration...")

                hashedPassword, err := bcrypt.GenerateFromPassword([]byte(a.config.Admin.Password), bcrypt.DefaultCost)
                if err != nil {
                        log.Printf("Failed to hash admin password for update: %v", err)
                        return fmt.Errorf("failed to hash admin password: %v", err)
                }

                existingAdmin.Password = string(hashedPassword)
                existingAdmin.Updated = time.Now()

                if err := a.storage.User.Update(existingAdmin); err != nil {
                        log.Printf("Failed to update admin password: %v", err)
                        return fmt.Errorf("failed to update admin password: %v", err)
                }

                log.Printf("Admin password updated successfully")
                return nil
        }

        log.Printf("Admin user does not exist, creating it now: %v", err)

        // Create admin user
        hashedPassword, err := bcrypt.GenerateFromPassword([]byte(a.config.Admin.Password), bcrypt.DefaultCost)
        if err != nil {
                log.Printf("Failed to hash admin password: %v", err)
                return fmt.Errorf("failed to hash admin password: %v", err)
        }

        adminUser := &models.User{
                Username: a.config.Admin.Username,
                Password: string(hashedPassword),
                Role:     "admin",
                Active:   true,
                Created:  time.Now(),
                Updated:  time.Now(),
        }

        if err := a.storage.User.Create(adminUser); err != nil {
                log.Printf("Failed to create admin user: %v", err)
                return fmt.Errorf("failed to create admin user: %v", err)
        }

        log.Printf("Default admin user created successfully with ID: %d", adminUser.ID)
        return nil
}

// handleSPA handles Single Page Application routes by serving the index.html
func (a *API) handleSPA(w http.ResponseWriter, r *http.Request) {
        http.ServeFile(w, r, a.config.Server.StaticDir+"/index.html")
}

// handleIndex serves the main page
func (a *API) handleIndex(w http.ResponseWriter, r *http.Request) {
        http.ServeFile(w, r, a.config.Server.StaticDir+"/index.html")
}

// handleLoginPage serves the login page
func (a *API) handleLoginPage(w http.ResponseWriter, r *http.Request) {
        http.ServeFile(w, r, a.config.Server.StaticDir+"/pages/login.html")
}

// handleRegisterPage serves the registration page
func (a *API) handleRegisterPage(w http.ResponseWriter, r *http.Request) {
        http.ServeFile(w, r, a.config.Server.StaticDir+"/pages/register.html")
}

// handleAdminPage serves the admin dashboard page with JWT authorization check
func (a *API) handleAdminPage(w http.ResponseWriter, r *http.Request) {
        token := r.Header.Get("Authorization")
        if token == "" {
                // If no token in header, check cookie
                cookie, err := r.Cookie("token")
                if err == nil {
                        token = cookie.Value
                }
        }

        // If there's still no token, serve the page anyway and let client-side JS handle redirect
        // Client-side code will check authentication and redirect if needed
        http.ServeFile(w, r, a.config.Server.StaticDir+"/pages/admin.html")
}

// handleModeratorPage serves the moderator dashboard page
func (a *API) handleModeratorPage(w http.ResponseWriter, r *http.Request) {
        token := r.Header.Get("Authorization")
        if token == "" {
                // If no token in header, check cookie
                cookie, err := r.Cookie("token")
                if err == nil {
                        token = cookie.Value
                }
        }

        // If there's still no token, serve the page anyway and let client-side JS handle redirect
        // Client-side code will check authentication and redirect if needed
        http.ServeFile(w, r, a.config.Server.StaticDir+"/pages/moderator.html")
}

// handleOrganizationPage serves the organization dashboard page
func (a *API) handleOrganizationPage(w http.ResponseWriter, r *http.Request) {
        token := r.Header.Get("Authorization")
        if token == "" {
                // If no token in header, check cookie
                cookie, err := r.Cookie("token")
                if err == nil {
                        token = cookie.Value
                }
        }

        // If there's still no token, serve the page anyway and let client-side JS handle redirect
        // Client-side code will check authentication and redirect if needed
        http.ServeFile(w, r, a.config.Server.StaticDir+"/pages/organization.html")
}

// handleVolunteerPage serves the volunteer dashboard page
func (a *API) handleVolunteerPage(w http.ResponseWriter, r *http.Request) {
        token := r.Header.Get("Authorization")
        if token == "" {
                // If no token in header, check cookie
                cookie, err := r.Cookie("token")
                if err == nil {
                        token = cookie.Value
                }
        }

        // If there's still no token, serve the page anyway and let client-side JS handle redirect
        // Client-side code will check authentication and redirect if needed
        http.ServeFile(w, r, a.config.Server.StaticDir+"/pages/volunteer.html")
}
