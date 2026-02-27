package storage

import (
        "database/sql"
        "fmt"
        "os"
        "strconv"

        "github.com/jmoiron/sqlx"
        _ "github.com/lib/pq"
)

// Storage is the main storage container for all repositories
type Storage struct {
        DB                 *sql.DB // Exporting the DB field to allow direct queries
        User               *UserRepository
        Volunteer          *VolunteerRepository
        Organization       *OrganizationRepository
        Project            *ProjectRepository
        Application        *ApplicationRepository
        Review             *ReviewRepository
        Moderation         *ModerationRepository
        EventRequest       *EventRequestRepository
        EventParticipant   *EventParticipantRepository
        Chat               *ChatRepository
        Chronology         ChronologyRepository
        OrganizationReview OrganizationReviewRepository
}

// NewStorage creates a new storage instance
func NewStorage(config *Config) (*Storage, error) {
        // Check for environment variables first
        host := os.Getenv("PGHOST")
        if host == "" {
                host = config.Host
        }

        portStr := os.Getenv("PGPORT")
        port := config.Port
        if portStr != "" {
                portInt, err := strconv.Atoi(portStr)
                if err == nil {
                        port = portInt
                }
        }

        user := os.Getenv("PGUSER")
        if user == "" {
                user = config.User
        }

        password := os.Getenv("PGPASSWORD")
        if password == "" {
                password = config.Password
        }

        dbname := os.Getenv("PGDATABASE")
        if dbname == "" {
                dbname = config.DBName
        }

        connStr := fmt.Sprintf(
                "host=%s port=%d user=%s password=%s dbname=%s sslmode=%s",
                host,
                port,
                user,
                password,
                dbname,
                config.SSLMode,
        )

        db, err := sql.Open("postgres", connStr)
        if err != nil {
                return nil, err
        }

        if err := db.Ping(); err != nil {
                return nil, err
        }

        sqlxDB := sqlx.NewDb(db, "postgres")
        
        return &Storage{
                DB:                 db, // Assign to exported field
                User:               NewUserRepository(db),
                Volunteer:          NewVolunteerRepository(db),
                Organization:       NewOrganizationRepository(db),
                Project:            NewProjectRepository(db),
                Application:        NewApplicationRepository(db),
                Review:             NewReviewRepository(db),
                Moderation:         NewModerationRepository(db),
                EventRequest:       NewEventRequestRepository(db),
                EventParticipant:   NewEventParticipantRepository(db),
                Chat:               NewChatRepository(db),
                Chronology:         NewPostgresChronologyRepository(sqlxDB),
                OrganizationReview: NewPostgresOrganizationReviewRepository(sqlxDB),
        }, nil
}

// Close closes the database connection
func (s *Storage) Close() error {
        return s.DB.Close()
}
