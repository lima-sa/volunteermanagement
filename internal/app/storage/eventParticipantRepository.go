package storage

import (
        "database/sql"
        "fmt"
        "log"

        "volunteermanagement/internal/app/models"
)

// EventParticipantRepository handles database operations for event participants
type EventParticipantRepository struct {
        db *sql.DB
}

// NewEventParticipantRepository creates a new EventParticipantRepository
func NewEventParticipantRepository(db *sql.DB) *EventParticipantRepository {
        return &EventParticipantRepository{db: db}
}

// Create inserts a new event participant into the database
func (r *EventParticipantRepository) Create(participant *models.EventParticipant) error {
        query := `
                                                                INSERT INTO event_participants (
                                                                                                event_id, volunteer_id, status, message, created
                                                                ) VALUES ($1, $2, $3, $4, $5)
                                                                RETURNING id
                                `

        return r.db.QueryRow(
                query,
                participant.EventID,
                participant.VolunteerID,
                participant.Status,
                participant.Message,
                participant.Created,
        ).Scan(&participant.ID)
}

// GetByID retrieves an event participant by its ID
func (r *EventParticipantRepository) GetByID(id int64) (*models.EventParticipant, error) {
        query := `
                                                                SELECT 
                                                                                                id, event_id, volunteer_id, status, message, created, updated, updated_by
                                                                FROM event_participants 
                                                                WHERE id = $1
                                `

        participant := &models.EventParticipant{}
        var updated sql.NullTime
        var message sql.NullString
        var updatedBy sql.NullInt64

        err := r.db.QueryRow(query, id).Scan(
                &participant.ID,
                &participant.EventID,
                &participant.VolunteerID,
                &participant.Status,
                &message,
                &participant.Created,
                &updated,
                &updatedBy,
        )

        if err != nil {
                return nil, err
        }

        if message.Valid {
                participant.Message = message.String
        }

        if updated.Valid {
                participant.Updated = updated.Time
        }

        if updatedBy.Valid {
                participant.UpdatedBy = updatedBy.Int64
        }

        return participant, nil
}

// GetByEventID retrieves all participants for a specific event
func (r *EventParticipantRepository) GetByEventID(eventID int64) ([]*models.EventParticipant, error) {
        query := `
                                                                SELECT 
                                                                                                id, event_id, volunteer_id, status, message, created, updated, updated_by
                                                                FROM event_participants 
                                                                WHERE event_id = $1
                                                                ORDER BY created DESC
                                `

        rows, err := r.db.Query(query, eventID)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        participants := []*models.EventParticipant{}

        for rows.Next() {
                participant := &models.EventParticipant{}
                var updated sql.NullTime
                var message sql.NullString
                var updatedBy sql.NullInt64

                err := rows.Scan(
                        &participant.ID,
                        &participant.EventID,
                        &participant.VolunteerID,
                        &participant.Status,
                        &message,
                        &participant.Created,
                        &updated,
                        &updatedBy,
                )

                if err != nil {
                        return nil, err
                }

                if message.Valid {
                        participant.Message = message.String
                }

                if updated.Valid {
                        participant.Updated = updated.Time
                }

                if updatedBy.Valid {
                        participant.UpdatedBy = updatedBy.Int64
                }

                participants = append(participants, participant)
        }

        if err = rows.Err(); err != nil {
                return nil, err
        }

        return participants, nil
}

// GetByVolunteerID retrieves all event participations for a specific volunteer
func (r *EventParticipantRepository) GetByVolunteerID(volunteerID int64) ([]*models.EventParticipant, error) {
        query := `
                                                                SELECT 
                                                                                                id, event_id, volunteer_id, status, message, created, updated, updated_by
                                                                FROM event_participants 
                                                                WHERE volunteer_id = $1
                                                                ORDER BY created DESC
                                `

        rows, err := r.db.Query(query, volunteerID)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        participants := []*models.EventParticipant{}

        for rows.Next() {
                participant := &models.EventParticipant{}
                var updated sql.NullTime
                var message sql.NullString
                var updatedBy sql.NullInt64

                err := rows.Scan(
                        &participant.ID,
                        &participant.EventID,
                        &participant.VolunteerID,
                        &participant.Status,
                        &message,
                        &participant.Created,
                        &updated,
                        &updatedBy,
                )

                if err != nil {
                        return nil, err
                }

                if message.Valid {
                        participant.Message = message.String
                }

                if updated.Valid {
                        participant.Updated = updated.Time
                }

                if updatedBy.Valid {
                        participant.UpdatedBy = updatedBy.Int64
                }

                participants = append(participants, participant)
        }

        if err = rows.Err(); err != nil {
                return nil, err
        }

        return participants, nil
}

// CheckExistingApplication checks if a volunteer has already applied to an event
func (r *EventParticipantRepository) CheckExistingApplication(eventID, volunteerID int64) (bool, error) {
        query := `
                                                                SELECT EXISTS(
                                                                                                SELECT 1 FROM event_participants 
                                                                                                WHERE event_id = $1 AND volunteer_id = $2
                                                                )
                                `

        var exists bool
        err := r.db.QueryRow(query, eventID, volunteerID).Scan(&exists)
        return exists, err
}

// GetByEventAndVolunteerID retrieves a participant record for a specific event and volunteer
func (r *EventParticipantRepository) GetByEventAndVolunteerID(eventID, volunteerID int64) (*models.EventParticipant, error) {
        query := `
                                                                SELECT 
                                                                                                id, event_id, volunteer_id, status, message, created, updated, updated_by
                                                                FROM event_participants 
                                                                WHERE event_id = $1 AND volunteer_id = $2
                                                                LIMIT 1
                                `

        participant := &models.EventParticipant{}
        var updated sql.NullTime
        var message sql.NullString
        var updatedBy sql.NullInt64

        err := r.db.QueryRow(query, eventID, volunteerID).Scan(
                &participant.ID,
                &participant.EventID,
                &participant.VolunteerID,
                &participant.Status,
                &message,
                &participant.Created,
                &updated,
                &updatedBy,
        )

        if err != nil {
                return nil, err
        }

        if message.Valid {
                participant.Message = message.String
        }

        if updated.Valid {
                participant.Updated = updated.Time
        }

        if updatedBy.Valid {
                participant.UpdatedBy = updatedBy.Int64
        }

        return participant, nil
}

// Update updates an existing event participant record
func (r *EventParticipantRepository) Update(participant *models.EventParticipant) error {
        query := `
                                                                UPDATE event_participants
                                                                SET 
                                                                                                status = $1, 
                                                                                                message = $2, 
                                                                                                updated = $3, 
                                                                                                updated_by = $4
                                                                WHERE id = $5
                                `

        _, err := r.db.Exec(
                query,
                participant.Status,
                participant.Message,
                participant.Updated,
                participant.UpdatedBy,
                participant.ID,
        )

        return err
}

// Delete deletes an event participant record
func (r *EventParticipantRepository) Delete(id int64) error {
        query := "DELETE FROM event_participants WHERE id = $1"
        _, err := r.db.Exec(query, id)
        return err
}

// HasVolunteerParticipatedInEvent проверяет, участвовал ли волонтер в определенном мероприятии
// HasVolunteerParticipatedInEvent checks if a volunteer has participated in a specific event
func (r *EventParticipantRepository) HasVolunteerParticipatedInEvent(volunteerID, eventID int64) (bool, error) {
        log.Printf("Checking if volunteer %d participated in event %d", volunteerID, eventID)
        
        query := `
                SELECT EXISTS (
                        SELECT 1
                        FROM event_participants
                        WHERE volunteer_id = $1 AND event_id = $2 AND status = 'approved'
                )
        `

        var exists bool
        err := r.db.QueryRow(query, volunteerID, eventID).Scan(&exists)
        
        if err != nil {
                log.Printf("Error checking volunteer participation: %v", err)
        } else {
                log.Printf("Volunteer %d participation in event %d: %v", volunteerID, eventID, exists)
        }
        
        return exists, err
}
// CheckVolunteerParticipation проверяет, участвует/участвовал ли волонтер в мероприятии
// CheckVolunteerParticipation checks if a volunteer participates/participated in an event
func (r *EventParticipantRepository) CheckVolunteerParticipation(volunteerID, eventID int64) (bool, error) {
	query := `
		SELECT EXISTS (
			SELECT 1 FROM event_participants
			WHERE volunteer_id = $1 AND event_id = $2 AND status = 'approved'
		)
	`
	
	var exists bool
	err := r.db.QueryRow(query, volunteerID, eventID).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("failed to check volunteer participation: %w", err)
	}
	
	return exists, nil
}