package storage

import (
        "database/sql"
        "fmt"
        "time"
        "volunteermanagement/internal/app/models"
)

// ReviewRepository handles review-related database operations
type ReviewRepository struct {
        db *sql.DB
}

// NewReviewRepository creates a new ReviewRepository
func NewReviewRepository(db *sql.DB) *ReviewRepository {
        return &ReviewRepository{
                db: db,
        }
}

// CreateOrganizationReview creates a new review for an organization
func (r *ReviewRepository) CreateOrganizationReview(review *models.OrganizationReview) error {
        query := `
                INSERT INTO organization_reviews (volunteer_id, organization_id, event_id, rating, comment, created)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id
        `

        err := r.db.QueryRow(
                query,
                review.VolunteerID,
                review.OrganizationID,
                review.EventID,
                review.Rating,
                review.Comment,
                review.Created,
        ).Scan(&review.ID)

        return err
}

// CreateVolunteerReview creates a new review for a volunteer or updates an existing one
func (r *ReviewRepository) CreateVolunteerReview(review *models.VolunteerReview) error {
        // Сначала проверяем, существует ли уже отзыв от этой организации для этого волонтера
        var existingID int64
        var existingQuery string
        
        if review.EventID > 0 {
                existingQuery = `
                        SELECT id FROM volunteer_reviews 
                        WHERE organization_id = $1 AND volunteer_id = $2 AND event_id = $3
                `
                err := r.db.QueryRow(existingQuery, review.OrganizationID, review.VolunteerID, review.EventID).Scan(&existingID)
                if err != nil && err != sql.ErrNoRows {
                        return fmt.Errorf("error checking for existing review: %w", err)
                }
        } else {
                existingQuery = `
                        SELECT id FROM volunteer_reviews 
                        WHERE organization_id = $1 AND volunteer_id = $2
                `
                err := r.db.QueryRow(existingQuery, review.OrganizationID, review.VolunteerID).Scan(&existingID)
                if err != nil && err != sql.ErrNoRows {
                        return fmt.Errorf("error checking for existing review: %w", err)
                }
        }
        
        var err error
        
        // Если отзыв существует, обновляем его
        if existingID > 0 {
                review.ID = existingID
                
                updateQuery := `
                        UPDATE volunteer_reviews 
                        SET rating = $1, comment = $2, updated = $3
                        WHERE id = $4
                `
                
                _, err = r.db.Exec(
                        updateQuery,
                        review.Rating,
                        review.Comment,
                        time.Now(),
                        existingID,
                )
                
                if err != nil {
                        return fmt.Errorf("error updating review: %w", err)
                }
                
                return nil
        }
        
        // Если отзыв не существует, создаем новый
        var insertQuery string
        
        // Если указан eventId, используем его
        if review.EventID > 0 {
                insertQuery = `
                        INSERT INTO volunteer_reviews (organization_id, volunteer_id, event_id, rating, comment, created)
                        VALUES ($1, $2, $3, $4, $5, $6)
                        RETURNING id
                `
                
                err = r.db.QueryRow(
                        insertQuery,
                        review.OrganizationID,
                        review.VolunteerID,
                        review.EventID,
                        review.Rating,
                        review.Comment,
                        review.Created,
                ).Scan(&review.ID)
        } else {
                insertQuery = `
                        INSERT INTO volunteer_reviews (organization_id, volunteer_id, rating, comment, created)
                        VALUES ($1, $2, $3, $4, $5)
                        RETURNING id
                `
                
                err = r.db.QueryRow(
                        insertQuery,
                        review.OrganizationID,
                        review.VolunteerID,
                        review.Rating,
                        review.Comment,
                        review.Created,
                ).Scan(&review.ID)
        }

        if err != nil {
                return fmt.Errorf("error creating review: %w", err)
        }
        
        return nil
}

// GetByOrganizationID retrieves reviews for an organization
func (r *ReviewRepository) GetByOrganizationID(organizationID int64) ([]*models.OrganizationReview, error) {
        query := `
                SELECT r.id, r.volunteer_id, r.organization_id, r.event_id, r.rating, r.comment, r.created, r.updated,
                        v.first_name as volunteer_first_name, v.last_name as volunteer_last_name
                FROM organization_reviews r
                JOIN volunteers v ON r.volunteer_id = v.id
                WHERE r.organization_id = $1
                ORDER BY r.created DESC
        `

        rows, err := r.db.Query(query, organizationID)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        var reviews []*models.OrganizationReview
        for rows.Next() {
                review := &models.OrganizationReview{}
                var volunteerFirstName, volunteerLastName sql.NullString
                var updatedTime sql.NullTime
                var eventID sql.NullInt64

                err := rows.Scan(
                        &review.ID,
                        &review.VolunteerID,
                        &review.OrganizationID,
                        &eventID,
                        &review.Rating,
                        &review.Comment,
                        &review.Created,
                        &updatedTime,
                        &volunteerFirstName,
                        &volunteerLastName,
                )
                if err != nil {
                        return nil, err
                }
                
                if updatedTime.Valid {
                        review.Updated = updatedTime.Time
                }
                
                if eventID.Valid {
                        review.EventID = eventID.Int64
                }
                
                if volunteerFirstName.Valid && volunteerLastName.Valid {
                        review.VolunteerName = volunteerFirstName.String + " " + volunteerLastName.String
                }
                
                reviews = append(reviews, review)
        }

        if err := rows.Err(); err != nil {
                return nil, err
        }

        return reviews, nil
}

// GetByVolunteerID retrieves reviews for a volunteer
func (r *ReviewRepository) GetByVolunteerID(volunteerID int64) ([]*models.VolunteerReview, error) {
        query := `
                SELECT r.id, r.organization_id, r.volunteer_id, r.event_id, r.rating, r.comment, r.created, r.updated,
                        o.name as organization_name, e.title as event_title
                FROM volunteer_reviews r
                JOIN organizations o ON r.organization_id = o.id
                LEFT JOIN event_requests e ON r.event_id = e.id
                WHERE r.volunteer_id = $1
                ORDER BY r.created DESC
        `

        rows, err := r.db.Query(query, volunteerID)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        var reviews []*models.VolunteerReview
        for rows.Next() {
                review := &models.VolunteerReview{}
                var organizationName string
                var updatedTime sql.NullTime
                var eventTitle sql.NullString
                var eventID sql.NullInt64

                err := rows.Scan(
                        &review.ID,
                        &review.OrganizationID,
                        &review.VolunteerID,
                        &eventID,
                        &review.Rating,
                        &review.Comment,
                        &review.Created,
                        &updatedTime,
                        &organizationName,
                        &eventTitle,
                )
                if err != nil {
                        return nil, err
                }
                
                review.OrganizationName = organizationName
                
                if updatedTime.Valid {
                        review.Updated = updatedTime.Time
                }
                
                if eventID.Valid {
                        review.EventID = eventID.Int64
                }
                
                if eventTitle.Valid {
                        review.EventTitle = eventTitle.String
                }
                
                reviews = append(reviews, review)
        }

        if err := rows.Err(); err != nil {
                return nil, err
        }

        return reviews, nil
}

// HasVolunteerReviewedOrganization checks if a volunteer has already reviewed an organization
func (r *ReviewRepository) HasVolunteerReviewedOrganization(volunteerID, organizationID int64) (bool, error) {
        query := `
                SELECT EXISTS (
                        SELECT 1
                        FROM organization_reviews
                        WHERE volunteer_id = $1 AND organization_id = $2
                )
        `

        var exists bool
        err := r.db.QueryRow(query, volunteerID, organizationID).Scan(&exists)
        return exists, err
}

// GetVolunteerReviews получает все отзывы об указанном волонтере
// GetVolunteerReviews gets all reviews for a specific volunteer
func (r *ReviewRepository) GetVolunteerReviews(volunteerID int64) ([]*models.VolunteerReview, error) {
        query := `
                SELECT vr.id, vr.organization_id, vr.volunteer_id, vr.event_id, vr.rating, vr.comment, vr.created, vr.updated,
                       o.name as organization_name, e.title as event_title
                FROM volunteer_reviews vr
                LEFT JOIN organizations o ON vr.organization_id = o.id
                LEFT JOIN event_requests e ON vr.event_id = e.id
                WHERE vr.volunteer_id = $1
                ORDER BY vr.created DESC
        `

        rows, err := r.db.Query(query, volunteerID)
        if err != nil {
                return nil, fmt.Errorf("ошибка запроса отзывов о волонтере: %w", err)
        }
        defer rows.Close()

        reviews := []*models.VolunteerReview{}
        for rows.Next() {
                review := &models.VolunteerReview{}
                var updatedTime sql.NullTime
                var eventTitle sql.NullString

                err := rows.Scan(
                        &review.ID,
                        &review.OrganizationID,
                        &review.VolunteerID,
                        &review.EventID,
                        &review.Rating,
                        &review.Comment,
                        &review.Created,
                        &updatedTime,
                        &review.OrganizationName,
                        &eventTitle,
                )
                if err != nil {
                        return nil, fmt.Errorf("ошибка сканирования отзыва: %w", err)
                }

                if updatedTime.Valid {
                        review.Updated = updatedTime.Time
                }
                if eventTitle.Valid {
                        review.EventTitle = eventTitle.String
                }

                reviews = append(reviews, review)
        }

        if err = rows.Err(); err != nil {
                return nil, fmt.Errorf("ошибка итерации по строкам: %w", err)
        }

        return reviews, nil
}
