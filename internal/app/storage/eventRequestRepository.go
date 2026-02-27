package storage

import (
	"database/sql"
	"volunteermanagement/internal/app/models"
)

// EventRequestRepository handles database operations for event requests
type EventRequestRepository struct {
	db *sql.DB
}

// NewEventRequestRepository creates a new EventRequestRepository
func NewEventRequestRepository(db *sql.DB) *EventRequestRepository {
	return &EventRequestRepository{db: db}
}

// Create inserts a new event request into the database
func (r *EventRequestRepository) Create(request *models.EventRequest) error {
	query := `
								INSERT INTO event_requests (
												title, description, location, event_date, start_date, end_date, requirements, 
												organization_id, status, created, required_people, gender_preference
								) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
								RETURNING id
				`

	return r.db.QueryRow(
		query,
		request.Title,
		request.Description,
		request.Location,
		request.EventDate,
		request.StartDate,
		request.EndDate,
		request.Requirements,
		request.OrganizationID,
		request.Status,
		request.Created,
		request.RequiredPeople,
		request.GenderPreference,
	).Scan(&request.ID)
}

// GetByID retrieves an event request by its ID
func (r *EventRequestRepository) GetByID(id int64) (*models.EventRequest, error) {
	query := `
								SELECT 
												id, title, description, location, event_date, start_date, end_date, requirements,
												organization_id, status, response, created, updated, updated_by,
												required_people, gender_preference
								FROM event_requests 
								WHERE id = $1
				`

	request := &models.EventRequest{}
	var eventDate, startDate, endDate, updated sql.NullTime
	var response, genderPreference sql.NullString
	var updatedBy, requiredPeople sql.NullInt64

	err := r.db.QueryRow(query, id).Scan(
		&request.ID,
		&request.Title,
		&request.Description,
		&request.Location,
		&eventDate,
		&startDate,
		&endDate,
		&request.Requirements,
		&request.OrganizationID,
		&request.Status,
		&response,
		&request.Created,
		&updated,
		&updatedBy,
		&requiredPeople,
		&genderPreference,
	)

	if err != nil {
		return nil, err
	}

	if eventDate.Valid {
		request.EventDate = eventDate.Time
	}

	if startDate.Valid {
		request.StartDate = startDate.Time
	} else if eventDate.Valid {
		// Для обратной совместимости, если start_date не заполнен
		request.StartDate = eventDate.Time
	}

	if endDate.Valid {
		request.EndDate = endDate.Time
	} else if eventDate.Valid {
		// Для обратной совместимости, если end_date не заполнен
		request.EndDate = eventDate.Time
	}

	if response.Valid {
		request.Response = response.String
	}

	if updated.Valid {
		request.Updated = updated.Time
	}

	if updatedBy.Valid {
		request.UpdatedBy = updatedBy.Int64
	}

	if requiredPeople.Valid {
		request.RequiredPeople = int(requiredPeople.Int64)
	}

	if genderPreference.Valid {
		request.GenderPreference = genderPreference.String
	}

	return request, nil
}

// GetByOrganizationID retrieves all event requests for a specific organization
func (r *EventRequestRepository) GetByOrganizationID(organizationID int64) ([]*models.EventRequest, error) {
	query := `
								SELECT 
												id, title, description, location, event_date, start_date, end_date, requirements,
												organization_id, status, response, created, updated, updated_by,
												required_people, gender_preference
								FROM event_requests 
								WHERE organization_id = $1
								ORDER BY created DESC
				`

	rows, err := r.db.Query(query, organizationID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	requests := []*models.EventRequest{}

	for rows.Next() {
		request := &models.EventRequest{}
		var eventDate, startDate, endDate, updated sql.NullTime
		var response, genderPreference sql.NullString
		var updatedBy, requiredPeople sql.NullInt64

		err := rows.Scan(
			&request.ID,
			&request.Title,
			&request.Description,
			&request.Location,
			&eventDate,
			&startDate,
			&endDate,
			&request.Requirements,
			&request.OrganizationID,
			&request.Status,
			&response,
			&request.Created,
			&updated,
			&updatedBy,
			&requiredPeople,
			&genderPreference,
		)

		if err != nil {
			return nil, err
		}

		if eventDate.Valid {
			request.EventDate = eventDate.Time
		}

		if startDate.Valid {
			request.StartDate = startDate.Time
		} else if eventDate.Valid {
			// Для обратной совместимости, если start_date не заполнен
			request.StartDate = eventDate.Time
		}

		if endDate.Valid {
			request.EndDate = endDate.Time
		} else if eventDate.Valid {
			// Для обратной совместимости, если end_date не заполнен
			request.EndDate = eventDate.Time
		}

		if response.Valid {
			request.Response = response.String
		}

		if updated.Valid {
			request.Updated = updated.Time
		}

		if updatedBy.Valid {
			request.UpdatedBy = updatedBy.Int64
		}

		if requiredPeople.Valid {
			request.RequiredPeople = int(requiredPeople.Int64)
		}

		if genderPreference.Valid {
			request.GenderPreference = genderPreference.String
		}

		requests = append(requests, request)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return requests, nil
}

// GetByStatus retrieves all event requests with a specific status
func (r *EventRequestRepository) GetByStatus(status string) ([]*models.EventRequest, error) {
	query := `
								SELECT 
												id, title, description, location, event_date, start_date, end_date, requirements,
												organization_id, status, response, created, updated, updated_by,
												required_people, gender_preference
								FROM event_requests 
								WHERE status = $1
								ORDER BY created DESC
				`

	rows, err := r.db.Query(query, status)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	requests := []*models.EventRequest{}

	for rows.Next() {
		request := &models.EventRequest{}
		var eventDate, startDate, endDate, updated sql.NullTime
		var response, genderPreference sql.NullString
		var updatedBy, requiredPeople sql.NullInt64

		err := rows.Scan(
			&request.ID,
			&request.Title,
			&request.Description,
			&request.Location,
			&eventDate,
			&startDate,
			&endDate,
			&request.Requirements,
			&request.OrganizationID,
			&request.Status,
			&response,
			&request.Created,
			&updated,
			&updatedBy,
			&requiredPeople,
			&genderPreference,
		)

		if err != nil {
			return nil, err
		}

		if eventDate.Valid {
			request.EventDate = eventDate.Time
		}

		if startDate.Valid {
			request.StartDate = startDate.Time
		} else if eventDate.Valid {
			// Для обратной совместимости, если start_date не заполнен
			request.StartDate = eventDate.Time
		}

		if endDate.Valid {
			request.EndDate = endDate.Time
		} else if eventDate.Valid {
			// Для обратной совместимости, если end_date не заполнен
			request.EndDate = eventDate.Time
		}

		if response.Valid {
			request.Response = response.String
		}

		if updated.Valid {
			request.Updated = updated.Time
		}

		if updatedBy.Valid {
			request.UpdatedBy = updatedBy.Int64
		}

		if requiredPeople.Valid {
			request.RequiredPeople = int(requiredPeople.Int64)
		}

		if genderPreference.Valid {
			request.GenderPreference = genderPreference.String
		}

		requests = append(requests, request)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return requests, nil
}

// Update updates an existing event request
func (r *EventRequestRepository) Update(request *models.EventRequest) error {
	query := `
								UPDATE event_requests
								SET 
												title = $1, 
												description = $2, 
												location = $3, 
												event_date = $4, 
												start_date = $5,
												end_date = $6,
												requirements = $7,
												status = $8, 
												response = $9, 
												updated = $10, 
												updated_by = $11,
												required_people = $12,
												gender_preference = $13
								WHERE id = $14
				`

	_, err := r.db.Exec(
		query,
		request.Title,
		request.Description,
		request.Location,
		request.EventDate,
		request.StartDate,
		request.EndDate,
		request.Requirements,
		request.Status,
		request.Response,
		request.Updated,
		request.UpdatedBy,
		request.RequiredPeople,
		request.GenderPreference,
		request.ID,
	)

	return err
}

// Delete deletes an event request
func (r *EventRequestRepository) Delete(id int64) error {
	query := "DELETE FROM event_requests WHERE id = $1"
	_, err := r.db.Exec(query, id)
	return err
}
