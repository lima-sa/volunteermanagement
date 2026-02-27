package storage

import (
        "database/sql"
        "fmt"
        "log"
        "volunteermanagement/internal/app/models"
)

// ApplicationRepository обрабатывает операции с базой данных, связанные с заявками
// ApplicationRepository handles application-related database operations
type ApplicationRepository struct {
        db *sql.DB
}

// NewApplicationRepository создает новый репозиторий для работы с заявками
// NewApplicationRepository creates a new ApplicationRepository
func NewApplicationRepository(db *sql.DB) *ApplicationRepository {
        return &ApplicationRepository{
                db: db,
        }
}

// Create creates a new application
func (r *ApplicationRepository) Create(application *models.Application) error {
        query := `
                                                                INSERT INTO applications (volunteer_id, project_id, status, message, created, updated)
                                                                VALUES ($1, $2, $3, $4, $5, $6)
                                                                RETURNING id
                                `

        err := r.db.QueryRow(
                query,
                application.VolunteerID,
                application.ProjectID,
                application.Status,
                application.Message,
                application.Created,
                application.Updated,
        ).Scan(&application.ID)

        return err
}

// GetByID retrieves an application by ID
func (r *ApplicationRepository) GetByID(id int64) (*models.Application, error) {
        application := &models.Application{}
        query := `
                                                                SELECT id, volunteer_id, project_id, status, message, created, updated
                                                                FROM applications
                                                                WHERE id = $1
                                `

        err := r.db.QueryRow(query, id).Scan(
                &application.ID,
                &application.VolunteerID,
                &application.ProjectID,
                &application.Status,
                &application.Message,
                &application.Created,
                &application.Updated,
        )

        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, fmt.Errorf("application not found")
                }
                return nil, err
        }

        return application, nil
}

// GetByVolunteerID retrieves applications by volunteer ID
func (r *ApplicationRepository) GetByVolunteerID(volunteerID int64) ([]*models.Application, error) {
        query := `
                                                                SELECT a.id, a.volunteer_id, a.project_id, a.status, a.message, a.created, a.updated,
                                                                                                p.title as project_title, p.start_date as project_start_date, p.end_date as project_end_date,
                                                                                                o.name as organization_name
                                                                FROM applications a
                                                                JOIN projects p ON a.project_id = p.id
                                                                JOIN organizations o ON p.organization_id = o.id
                                                                WHERE a.volunteer_id = $1
                                                                ORDER BY a.created DESC
                                `

        rows, err := r.db.Query(query, volunteerID)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        var applications []*models.Application
        for rows.Next() {
                application := &models.Application{}
                var projectTitle, organizationName string
                var projectStartDate, projectEndDate sql.NullTime

                err := rows.Scan(
                        &application.ID,
                        &application.VolunteerID,
                        &application.ProjectID,
                        &application.Status,
                        &application.Message,
                        &application.Created,
                        &application.Updated,
                        &projectTitle,
                        &projectStartDate,
                        &projectEndDate,
                        &organizationName,
                )
                if err != nil {
                        return nil, err
                }

                // Set the ProjectTitle field
                application.ProjectTitle = projectTitle

                applications = append(applications, application)
        }

        if err := rows.Err(); err != nil {
                return nil, err
        }

        // Return empty array instead of nil if no applications
        if applications == nil {
                applications = []*models.Application{}
        }

        return applications, nil
}

// GetByOrganizationID retrieves applications for an organization's projects
func (r *ApplicationRepository) GetByOrganizationID(organizationID int64) ([]*models.Application, error) {
        query := `
                                                                SELECT a.id, a.volunteer_id, a.project_id, a.status, a.message, a.created, a.updated,
                                                                                                p.title as project_title,
                                                                                                v.first_name as volunteer_first_name, v.last_name as volunteer_last_name
                                                                FROM applications a
                                                                JOIN projects p ON a.project_id = p.id
                                                                JOIN volunteers v ON a.volunteer_id = v.id
                                                                WHERE p.organization_id = $1
                                                                ORDER BY a.created DESC
                                `

        rows, err := r.db.Query(query, organizationID)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        var applications []*models.Application
        for rows.Next() {
                application := &models.Application{}
                var projectTitle, volunteerFirstName, volunteerLastName string

                err := rows.Scan(
                        &application.ID,
                        &application.VolunteerID,
                        &application.ProjectID,
                        &application.Status,
                        &application.Message,
                        &application.Created,
                        &application.Updated,
                        &projectTitle,
                        &volunteerFirstName,
                        &volunteerLastName,
                )
                if err != nil {
                        return nil, err
                }

                // Set the ProjectTitle field
                application.ProjectTitle = projectTitle

                applications = append(applications, application)
        }

        if err := rows.Err(); err != nil {
                return nil, err
        }

        // Return empty array instead of nil if no applications
        if applications == nil {
                applications = []*models.Application{}
        }

        return applications, nil
}

// GetByVolunteerAndProject retrieves an application by volunteer ID and project ID
func (r *ApplicationRepository) GetByVolunteerAndProject(volunteerID, projectID int64) (*models.Application, error) {
        application := &models.Application{}
        query := `
                                                                SELECT id, volunteer_id, project_id, status, message, created, updated
                                                                FROM applications
                                                                WHERE volunteer_id = $1 AND project_id = $2
                                `

        err := r.db.QueryRow(query, volunteerID, projectID).Scan(
                &application.ID,
                &application.VolunteerID,
                &application.ProjectID,
                &application.Status,
                &application.Message,
                &application.Created,
                &application.Updated,
        )

        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, nil // No application found
                }
                return nil, err
        }

        return application, nil
}

// HasVolunteerParticipatedInOrganizationProject checks if a volunteer has participated in any of an organization's projects
func (r *ApplicationRepository) HasVolunteerParticipatedInOrganizationProject(volunteerID, organizationID int64) (bool, error) {
        query := `
                                                                SELECT EXISTS (
                                                                                                SELECT 1
                                                                                                FROM applications a
                                                                                                JOIN projects p ON a.project_id = p.id
                                                                                                WHERE a.volunteer_id = $1 AND p.organization_id = $2 AND a.status = 'approved'
                                                                )
                                `

        var exists bool
        err := r.db.QueryRow(query, volunteerID, organizationID).Scan(&exists)
        return exists, err
}

// GetByVolunteerIDAndStatus gets applications for a volunteer with a specific status
func (r *ApplicationRepository) GetByVolunteerIDAndStatus(volunteerID int64, status string) ([]*models.Application, error) {
        query := `
                                                                SELECT a.id, a.volunteer_id, a.project_id, a.status, a.message, a.created, a.updated,
                                                                                         p.title as project_title
                                                                FROM applications a
                                                                JOIN projects p ON a.project_id = p.id
                                                                WHERE a.volunteer_id = $1 AND a.status = $2
                                                                ORDER BY a.created DESC
                                `

        rows, err := r.db.Query(query, volunteerID, status)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        var applications []*models.Application
        for rows.Next() {
                app := &models.Application{}
                var projectTitle string
                err := rows.Scan(
                        &app.ID,
                        &app.VolunteerID,
                        &app.ProjectID,
                        &app.Status,
                        &app.Message,
                        &app.Created,
                        &app.Updated,
                        &projectTitle,
                )
                if err != nil {
                        return nil, err
                }
                app.ProjectTitle = projectTitle
                applications = append(applications, app)
        }

        if err = rows.Err(); err != nil {
                return nil, err
        }

        // Return empty array instead of nil if no applications
        if applications == nil {
                applications = []*models.Application{}
        }

        return applications, nil
}

// GetRecentlyUpdatedByVolunteerID gets recently updated applications for a volunteer
func (r *ApplicationRepository) GetRecentlyUpdatedByVolunteerID(volunteerID int64, days int) ([]*models.Application, error) {
        log.Printf("GetRecentlyUpdatedByVolunteerID called with volunteerID=%d, days=%d", volunteerID, days)

        // Проверим, существует ли поле organization_feedback в таблице
        var columnExists bool
        columnCheckQuery := `
                                                                SELECT EXISTS (
                                                                                                SELECT 1 
                                                                                                FROM information_schema.columns 
                                                                                                WHERE table_name = 'applications' AND column_name = 'organization_feedback'
                                                                )
                                `
        err := r.db.QueryRow(columnCheckQuery).Scan(&columnExists)
        if err != nil {
                log.Printf("Error checking organization_feedback column: %v", err)
        }

        log.Printf("organization_feedback column exists: %v", columnExists)

        var query string
        if columnExists {
                query = `
                                                                                                SELECT a.id, a.volunteer_id, a.project_id, a.status, a.message, a.created, a.updated, a.organization_feedback,
                                                                                                                         p.title as project_title
                                                                                                FROM applications a
                                                                                                JOIN projects p ON a.project_id = p.id
                                                                                                WHERE a.volunteer_id = $1 
                                                                                                AND a.updated > (NOW() - INTERVAL '$2 days')
                                                                                                AND (a.status = 'approved' OR a.status = 'rejected' OR a.status = 'completed')
                                                                                                ORDER BY a.updated DESC
                                                                `
        } else {
                // Если колонки нет, используем запрос без нее
                query = `
                                                                                                SELECT a.id, a.volunteer_id, a.project_id, a.status, a.message, a.created, a.updated,
                                                                                                                         p.title as project_title
                                                                                                FROM applications a
                                                                                                JOIN projects p ON a.project_id = p.id
                                                                                                WHERE a.volunteer_id = $1 
                                                                                                AND a.updated > (NOW() - INTERVAL '$2 days')
                                                                                                AND (a.status = 'approved' OR a.status = 'rejected' OR a.status = 'completed')
                                                                                                ORDER BY a.updated DESC
                                                                `
        }

        log.Printf("Running query: %s", query)
        log.Printf("Args: volunteerID=%d, days=%d", volunteerID, days)

        rows, err := r.db.Query(query, volunteerID, days)
        if err != nil {
                log.Printf("Query failed: %v", err)
                return nil, err
        }
        defer rows.Close()

        var applications []*models.Application
        for rows.Next() {
                app := &models.Application{}
                var projectTitle string
                var scanErr error

                if columnExists {
                        scanErr = rows.Scan(
                                &app.ID,
                                &app.VolunteerID,
                                &app.ProjectID,
                                &app.Status,
                                &app.Message,
                                &app.Created,
                                &app.Updated,
                                &app.OrganizationFeedback,
                                &projectTitle,
                        )
                } else {
                        // Если колонки нет, сканируем без нее
                        scanErr = rows.Scan(
                                &app.ID,
                                &app.VolunteerID,
                                &app.ProjectID,
                                &app.Status,
                                &app.Message,
                                &app.Created,
                                &app.Updated,
                                &projectTitle,
                        )
                }

                if scanErr != nil {
                        log.Printf("Scan error: %v", scanErr)
                        return nil, scanErr
                }

                app.ProjectTitle = projectTitle
                applications = append(applications, app)
        }

        if err = rows.Err(); err != nil {
                log.Printf("Row iteration error: %v", err)
                return nil, err
        }

        // Return empty array instead of nil if no applications
        if applications == nil {
                log.Printf("No applications found, returning empty array")
                applications = []*models.Application{}
        } else {
                log.Printf("Found %d applications", len(applications))
        }

        return applications, nil
}

// Update updates an application
func (r *ApplicationRepository) Update(application *models.Application) error {
        query := `
                                                                UPDATE applications
                                                                SET status = $1, updated = $2
                                                                WHERE id = $3
                                `

        _, err := r.db.Exec(
                query,
                application.Status,
                application.Updated,
                application.ID,
        )

        return err
}

// Delete deletes an application
func (r *ApplicationRepository) Delete(id int64) error {
        query := `DELETE FROM applications WHERE id = $1`
        _, err := r.db.Exec(query, id)
        return err
}

// Count counts all applications
func (r *ApplicationRepository) Count() (int, error) {
        var count int
        query := `SELECT COUNT(*) FROM applications`
        err := r.db.QueryRow(query).Scan(&count)
        return count, err
}

// CountByStatus counts applications by status
func (r *ApplicationRepository) CountByStatus(status string) (int, error) {
        var count int
        query := `SELECT COUNT(*) FROM applications WHERE status = $1`
        err := r.db.QueryRow(query, status).Scan(&count)
        return count, err
}

// CheckVolunteerOrganizationInteraction проверяет, взаимодействовал ли волонтер с организацией
// (подавал ли заявки на проекты, участвовал ли в мероприятиях)
// CheckVolunteerOrganizationInteraction checks if a volunteer has interacted with an organization
// (applied to projects, participated in events)
func (r *ApplicationRepository) CheckVolunteerOrganizationInteraction(volunteerID, organizationID int64) (bool, error) {
        query := `
                SELECT EXISTS (
                        SELECT 1 FROM applications a
                        JOIN projects p ON a.project_id = p.id
                        WHERE a.volunteer_id = $1 AND p.organization_id = $2 AND a.status = 'approved'
                )
        `

        var exists bool
        err := r.db.QueryRow(query, volunteerID, organizationID).Scan(&exists)
        if err != nil {
                return false, fmt.Errorf("failed to check volunteer-organization interaction: %w", err)
        }

        return exists, nil
}
