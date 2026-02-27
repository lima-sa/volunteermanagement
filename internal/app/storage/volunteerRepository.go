package storage

import (
	"database/sql"
	"encoding/json"
	"fmt"

	"volunteermanagement/internal/app/models"
)

// VolunteerRepository handles volunteer-related database operations
type VolunteerRepository struct {
	db *sql.DB
}

// NewVolunteerRepository creates a new VolunteerRepository
func NewVolunteerRepository(db *sql.DB) *VolunteerRepository {
	return &VolunteerRepository{
		db: db,
	}
}

// Create creates a new volunteer profile
func (r *VolunteerRepository) Create(volunteer *models.Volunteer) error {
	skillsJSON, err := json.Marshal(volunteer.Skills)
	if err != nil {
		return err
	}

	interestsJSON, err := json.Marshal(volunteer.Interests)
	if err != nil {
		return err
	}

	query := `
		INSERT INTO volunteers (user_id, first_name, last_name, email, phone, location, skills, interests, created, updated)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		RETURNING id
	`

	err = r.db.QueryRow(
		query,
		volunteer.UserID,
		volunteer.FirstName,
		volunteer.LastName,
		volunteer.Email,
		volunteer.Phone,
		volunteer.Location,
		skillsJSON,
		interestsJSON,
		volunteer.Created,
		volunteer.Updated,
	).Scan(&volunteer.ID)

	return err
}

// GetByID retrieves a volunteer by ID
func (r *VolunteerRepository) GetByID(id int64) (*models.Volunteer, error) {
	volunteer := &models.Volunteer{}
	var skillsJSON, interestsJSON []byte

	query := `
		SELECT id, user_id, first_name, last_name, email, phone, location, skills, interests, created, updated
		FROM volunteers
		WHERE id = $1
	`

	err := r.db.QueryRow(query, id).Scan(
		&volunteer.ID,
		&volunteer.UserID,
		&volunteer.FirstName,
		&volunteer.LastName,
		&volunteer.Email,
		&volunteer.Phone,
		&volunteer.Location,
		&skillsJSON,
		&interestsJSON,
		&volunteer.Created,
		&volunteer.Updated,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("volunteer not found")
		}
		return nil, err
	}

	// Unmarshal JSON arrays
	if len(skillsJSON) > 0 {
		if err := json.Unmarshal(skillsJSON, &volunteer.Skills); err != nil {
			return nil, err
		}
	}

	if len(interestsJSON) > 0 {
		if err := json.Unmarshal(interestsJSON, &volunteer.Interests); err != nil {
			return nil, err
		}
	}

	return volunteer, nil
}

// GetByUserID retrieves a volunteer by user ID
func (r *VolunteerRepository) GetByUserID(userID int64) (*models.Volunteer, error) {
	volunteer := &models.Volunteer{}
	var skillsJSON, interestsJSON []byte

	query := `
		SELECT id, user_id, first_name, last_name, email, phone, location, skills, interests, created, updated
		FROM volunteers
		WHERE user_id = $1
	`

	err := r.db.QueryRow(query, userID).Scan(
		&volunteer.ID,
		&volunteer.UserID,
		&volunteer.FirstName,
		&volunteer.LastName,
		&volunteer.Email,
		&volunteer.Phone,
		&volunteer.Location,
		&skillsJSON,
		&interestsJSON,
		&volunteer.Created,
		&volunteer.Updated,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("volunteer not found")
		}
		return nil, err
	}

	// Unmarshal JSON arrays
	if len(skillsJSON) > 0 {
		if err := json.Unmarshal(skillsJSON, &volunteer.Skills); err != nil {
			return nil, err
		}
	}

	if len(interestsJSON) > 0 {
		if err := json.Unmarshal(interestsJSON, &volunteer.Interests); err != nil {
			return nil, err
		}
	}

	return volunteer, nil
}

// Update updates a volunteer profile
func (r *VolunteerRepository) Update(volunteer *models.Volunteer) error {
	skillsJSON, err := json.Marshal(volunteer.Skills)
	if err != nil {
		return err
	}

	interestsJSON, err := json.Marshal(volunteer.Interests)
	if err != nil {
		return err
	}

	query := `
		UPDATE volunteers
		SET first_name = $1, last_name = $2, email = $3, phone = $4, location = $5, skills = $6, interests = $7, updated = $8
		WHERE id = $9
	`

	_, err = r.db.Exec(
		query,
		volunteer.FirstName,
		volunteer.LastName,
		volunteer.Email,
		volunteer.Phone,
		volunteer.Location,
		skillsJSON,
		interestsJSON,
		volunteer.Updated,
		volunteer.ID,
	)

	return err
}

// Delete deletes a volunteer profile
func (r *VolunteerRepository) Delete(id int64) error {
	query := `DELETE FROM volunteers WHERE id = $1`
	_, err := r.db.Exec(query, id)
	return err
}
