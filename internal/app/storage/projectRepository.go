package storage

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"volunteermanagement/internal/app/models"
)

// ProjectRepository handles project-related database operations
type ProjectRepository struct {
	db *sql.DB
}

// NewProjectRepository creates a new ProjectRepository
func NewProjectRepository(db *sql.DB) *ProjectRepository {
	return &ProjectRepository{
		db: db,
	}
}

// Create creates a new project
func (r *ProjectRepository) Create(project *models.Project) error {
	query := `
								INSERT INTO projects (organization_id, title, description, location, category, start_date, end_date, requirements, volunteers_required, verified, created, updated)
								VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
								RETURNING id
				`

	err := r.db.QueryRow(
		query,
		project.OrganizationID,
		project.Title,
		project.Description,
		project.Location,
		project.Category,
		project.StartDate,
		project.EndDate,
		project.Requirements,
		project.VolunteersRequired,
		project.Verified,
		project.Created,
		project.Updated,
	).Scan(&project.ID)

	return err
}

// GetByID retrieves a project by ID
func (r *ProjectRepository) GetByID(id int64) (*models.Project, error) {
	project := &models.Project{}
	query := `
								SELECT id, organization_id, title, description, location, category, start_date, end_date, requirements, 
											 volunteers_required, verified, moderator_message, verified_by, created, updated, required_skills
								FROM projects
								WHERE id = $1
				`

	// Используем NULL-safe типы для колонок, которые могут быть NULL
	var moderatorMessage sql.NullString
	var verifiedBy sql.NullInt64
	var requiredSkillsJSON sql.NullString

	err := r.db.QueryRow(query, id).Scan(
		&project.ID,
		&project.OrganizationID,
		&project.Title,
		&project.Description,
		&project.Location,
		&project.Category,
		&project.StartDate,
		&project.EndDate,
		&project.Requirements,
		&project.VolunteersRequired,
		&project.Verified,
		&moderatorMessage,
		&verifiedBy,
		&project.Created,
		&project.Updated,
		&requiredSkillsJSON,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("project not found")
		}
		return nil, err
	}

	// Обработка поля moderator_message
	if moderatorMessage.Valid {
		project.ModeratorMessage = moderatorMessage.String
	} else {
		project.ModeratorMessage = ""
	}

	// Обработка поля verified_by
	if verifiedBy.Valid {
		verifiedByID := verifiedBy.Int64
		project.VerifiedBy = &verifiedByID
	} else {
		project.VerifiedBy = nil
	}

	// Обработка поля required_skills
	if requiredSkillsJSON.Valid && requiredSkillsJSON.String != "" {
		err = json.Unmarshal([]byte(requiredSkillsJSON.String), &project.RequiredSkills)
		if err != nil {
			// В случае ошибки просто используем пустой массив
			project.RequiredSkills = []string{}
		}
	} else {
		project.RequiredSkills = []string{}
	}

	return project, nil
}

// GetByOrganizationID retrieves projects by organization ID
func (r *ProjectRepository) GetByOrganizationID(organizationID int64) ([]*models.Project, error) {
	query := `
								SELECT id, organization_id, title, description, location, category, start_date, end_date, requirements, 
											 volunteers_required, verified, moderator_message, verified_by, created, updated
								FROM projects
								WHERE organization_id = $1
								ORDER BY created DESC
				`

	rows, err := r.db.Query(query, organizationID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*models.Project
	for rows.Next() {
		project := &models.Project{}
		err := rows.Scan(
			&project.ID,
			&project.OrganizationID,
			&project.Title,
			&project.Description,
			&project.Location,
			&project.Category,
			&project.StartDate,
			&project.EndDate,
			&project.Requirements,
			&project.VolunteersRequired,
			&project.Verified,
			&project.ModeratorMessage,
			&project.VerifiedBy,
			&project.Created,
			&project.Updated,
		)
		if err != nil {
			return nil, err
		}
		projects = append(projects, project)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return projects, nil
}

// GetVerifiedByOrganizationID retrieves verified projects by organization ID
func (r *ProjectRepository) GetVerifiedByOrganizationID(organizationID int64) ([]*models.Project, error) {
	query := `
								SELECT id, organization_id, title, description, location, category, start_date, end_date, requirements, 
											 volunteers_required, verified, moderator_message, verified_by, created, updated
								FROM projects
								WHERE organization_id = $1 AND verified = true
								ORDER BY start_date ASC
				`

	rows, err := r.db.Query(query, organizationID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*models.Project
	for rows.Next() {
		project := &models.Project{}
		err := rows.Scan(
			&project.ID,
			&project.OrganizationID,
			&project.Title,
			&project.Description,
			&project.Location,
			&project.Category,
			&project.StartDate,
			&project.EndDate,
			&project.Requirements,
			&project.VolunteersRequired,
			&project.Verified,
			&project.ModeratorMessage,
			&project.VerifiedBy,
			&project.Created,
			&project.Updated,
		)
		if err != nil {
			return nil, err
		}
		projects = append(projects, project)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return projects, nil
}

// GetByVerified retrieves projects by verification status
func (r *ProjectRepository) GetByVerified(verified bool) ([]*models.Project, error) {
	query := `
								SELECT id, organization_id, title, description, location, category, start_date, end_date, requirements, 
											 volunteers_required, verified, moderator_message, verified_by, created, updated
								FROM projects
								WHERE verified = $1
								ORDER BY created DESC
				`

	rows, err := r.db.Query(query, verified)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*models.Project
	for rows.Next() {
		project := &models.Project{}
		err := rows.Scan(
			&project.ID,
			&project.OrganizationID,
			&project.Title,
			&project.Description,
			&project.Location,
			&project.Category,
			&project.StartDate,
			&project.EndDate,
			&project.Requirements,
			&project.VolunteersRequired,
			&project.Verified,
			&project.ModeratorMessage,
			&project.VerifiedBy,
			&project.Created,
			&project.Updated,
		)
		if err != nil {
			return nil, err
		}
		projects = append(projects, project)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return projects, nil
}

// GetVerifiedFiltered retrieves verified projects with optional filtering
func (r *ProjectRepository) GetVerifiedFiltered(location, category string) ([]*models.Project, error) {
	log.Printf("GetVerifiedFiltered: location=%s, category=%s", location, category)

	query := `
								SELECT id, organization_id, title, description, location, category, start_date, end_date, requirements, 
											 volunteers_required, verified, moderator_message, verified_by, created, updated, required_skills
								FROM projects
								WHERE verified = true
				`

	args := []interface{}{}

	// Add location filter if provided
	if location != "" {
		query += ` AND location ILIKE $` + fmt.Sprintf("%d", len(args)+1)
		args = append(args, "%"+location+"%")
	}

	// Add category filter if provided
	if category != "" {
		query += ` AND category = $` + fmt.Sprintf("%d", len(args)+1)
		args = append(args, category)
	}

	query += ` ORDER BY start_date ASC`

	log.Printf("SQL Query: %s", query)
	log.Printf("SQL Args: %v", args)

	rows, err := r.db.Query(query, args...)
	if err != nil {
		log.Printf("Error executing query: %v", err)
		return nil, err
	}
	defer rows.Close()

	var projects []*models.Project
	for rows.Next() {
		project := &models.Project{}

		// Use NULL-safe types for columns that might be NULL
		var moderatorMessage sql.NullString
		var verifiedBy sql.NullInt64
		var requiredSkillsJSON sql.NullString

		err := rows.Scan(
			&project.ID,
			&project.OrganizationID,
			&project.Title,
			&project.Description,
			&project.Location,
			&project.Category,
			&project.StartDate,
			&project.EndDate,
			&project.Requirements,
			&project.VolunteersRequired,
			&project.Verified,
			&moderatorMessage,
			&verifiedBy,
			&project.Created,
			&project.Updated,
			&requiredSkillsJSON,
		)
		if err != nil {
			log.Printf("Error scanning project row: %v", err)
			return nil, err
		}

		// Handle null values for moderator message and verified by
		if moderatorMessage.Valid {
			project.ModeratorMessage = moderatorMessage.String
		} else {
			project.ModeratorMessage = ""
		}

		if verifiedBy.Valid {
			verifiedByID := verifiedBy.Int64
			project.VerifiedBy = &verifiedByID
		} else {
			project.VerifiedBy = nil
		}

		// Parse required skills from JSON if available
		if requiredSkillsJSON.Valid && requiredSkillsJSON.String != "" {
			err = json.Unmarshal([]byte(requiredSkillsJSON.String), &project.RequiredSkills)
			if err != nil {
				log.Printf("Error parsing required skills JSON: %v", err)
				// Continue with an empty skills array rather than failing
				project.RequiredSkills = []string{}
			}
		} else {
			project.RequiredSkills = []string{}
		}

		projects = append(projects, project)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return projects, nil
}

// Update updates a project
func (r *ProjectRepository) Update(project *models.Project) error {
	query := `
								UPDATE projects
								SET title = $1, description = $2, location = $3, category = $4, start_date = $5, end_date = $6, requirements = $7, 
								volunteers_required = $8, verified = $9, moderator_message = $10, verified_by = $11, updated = $12
								WHERE id = $13
				`

	_, err := r.db.Exec(
		query,
		project.Title,
		project.Description,
		project.Location,
		project.Category,
		project.StartDate,
		project.EndDate,
		project.Requirements,
		project.VolunteersRequired,
		project.Verified,
		project.ModeratorMessage,
		project.VerifiedBy,
		project.Updated,
		project.ID,
	)

	return err
}

// Delete deletes a project
func (r *ProjectRepository) Delete(id int64) error {
	query := `DELETE FROM projects WHERE id = $1`
	_, err := r.db.Exec(query, id)
	return err
}

// Count counts all projects
func (r *ProjectRepository) Count() (int, error) {
	var count int
	query := `SELECT COUNT(*) FROM projects`
	err := r.db.QueryRow(query).Scan(&count)
	return count, err
}

// CountByVerified counts projects by verification status
func (r *ProjectRepository) CountByVerified(verified bool) (int, error) {
	var count int
	query := `SELECT COUNT(*) FROM projects WHERE verified = $1`
	err := r.db.QueryRow(query, verified).Scan(&count)
	return count, err
}

// CountActive counts active projects (verified and not yet ended)
func (r *ProjectRepository) CountActive() (int, error) {
	var count int
	query := `SELECT COUNT(*) FROM projects WHERE verified = true AND end_date >= NOW()`
	err := r.db.QueryRow(query).Scan(&count)
	return count, err
}

// GetUnverifiedProjects retrieves all unverified projects
func (r *ProjectRepository) GetUnverifiedProjects() ([]*models.Project, error) {
	// Retrieve projects that are not verified and don't have a moderator response yet
	query := `
								SELECT id, organization_id, title, description, location, category, start_date, end_date, 
								requirements, volunteers_required, verified, moderator_message, verified_by, created, updated
								FROM projects
								WHERE verified = false AND verified_by IS NULL
								ORDER BY created DESC
				`

	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*models.Project
	for rows.Next() {
		project := &models.Project{}
		err := rows.Scan(
			&project.ID,
			&project.OrganizationID,
			&project.Title,
			&project.Description,
			&project.Location,
			&project.Category,
			&project.StartDate,
			&project.EndDate,
			&project.Requirements,
			&project.VolunteersRequired,
			&project.Verified,
			&project.ModeratorMessage,
			&project.VerifiedBy,
			&project.Created,
			&project.Updated,
		)
		if err != nil {
			return nil, err
		}
		projects = append(projects, project)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return projects, nil
}
