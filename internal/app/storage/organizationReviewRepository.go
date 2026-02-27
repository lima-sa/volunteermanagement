package storage

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	"github.com/jmoiron/sqlx"
	"volunteermanagement/internal/app/models"
)

// OrganizationReviewRepository определяет методы для работы с отзывами волонтеров об организациях
// OrganizationReviewRepository defines methods for working with volunteer reviews of organizations
type OrganizationReviewRepository interface {
	// Создает отзыв волонтера об организации/мероприятии
	// Creates a volunteer review about an organization/event
	CreateOrganizationReview(volunteerID, organizationID, eventID int64, rating int, comment string) (int64, error)

	// Получает отзыв по ID
	// Gets a review by ID
	GetOrganizationReviewByID(id int64) (*models.OrganizationReview, error)

	// Получает отзывы по ID организации
	// Gets reviews by organization ID
	GetOrganizationReviewsByOrganizationID(organizationID int64) ([]models.OrganizationReview, error)

	// Получает отзывы по ID мероприятия
	// Gets reviews by event ID
	GetOrganizationReviewsByEventID(eventID int64) ([]models.OrganizationReview, error)

	// Получает отзывы по ID волонтера
	// Gets reviews by volunteer ID
	GetOrganizationReviewsByVolunteerID(volunteerID int64) ([]models.OrganizationReview, error)

	// Обновляет отзыв
	// Updates a review
	UpdateOrganizationReview(id, volunteerID int64, rating int, comment string) error

	// Удаляет отзыв
	// Deletes a review
	DeleteOrganizationReview(id, volunteerID int64) error

	// Проверяет, оставил ли волонтер отзыв об организации/мероприятии
	// Checks if a volunteer has left a review for an organization/event
	HasVolunteerReviewedOrganizationEvent(volunteerID, organizationID, eventID int64) (bool, error)

	// Получает количество отзывов для организации
	// Gets the number of reviews for an organization
	GetOrganizationReviewsCount(organizationID int64) (int, error)

	// Получает средний рейтинг организации
	// Gets the average rating of an organization
	GetOrganizationAverageRating(organizationID int64) (float64, error)
}

// PostgresOrganizationReviewRepository реализация OrganizationReviewRepository для PostgreSQL
// PostgresOrganizationReviewRepository implementation of OrganizationReviewRepository for PostgreSQL
type PostgresOrganizationReviewRepository struct {
	db *sqlx.DB
}

// NewPostgresOrganizationReviewRepository создает новый репозиторий отзывов для PostgreSQL
// NewPostgresOrganizationReviewRepository creates a new review repository for PostgreSQL
func NewPostgresOrganizationReviewRepository(db *sqlx.DB) *PostgresOrganizationReviewRepository {
	return &PostgresOrganizationReviewRepository{db: db}
}

// CreateOrganizationReview создает новый отзыв волонтера об организации/мероприятии
// CreateOrganizationReview creates a new volunteer review about an organization/event
func (r *PostgresOrganizationReviewRepository) CreateOrganizationReview(
	volunteerID, organizationID, eventID int64, rating int, comment string) (int64, error) {

	var id int64
	now := time.Now()
	query := `
                INSERT INTO organization_reviews (
                        volunteer_id, organization_id, event_id, rating, comment, created, updated
                ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7
                ) RETURNING id
        `

	// Корректно обрабатываем eventID = 0 как NULL для базы данных
	var eventIDPtr interface{} = nil
	if eventID > 0 {
		eventIDPtr = eventID
	}

	err := r.db.QueryRow(
		query,
		volunteerID,
		organizationID,
		eventIDPtr,
		rating,
		comment,
		now,
		now,
	).Scan(&id)

	if err != nil {
		return 0, fmt.Errorf("failed to create organization review: %w", err)
	}

	return id, nil
}

// GetOrganizationReviewByID получает отзыв по ID
// GetOrganizationReviewByID gets a review by ID
func (r *PostgresOrganizationReviewRepository) GetOrganizationReviewByID(id int64) (*models.OrganizationReview, error) {
	var review models.OrganizationReview
	query := `
                SELECT 
                        r.id, r.volunteer_id, r.organization_id, r.event_id, 
                        r.rating, r.comment, r.created, COALESCE(r.updated, r.created) as updated,
                        v.first_name || ' ' || v.last_name as volunteer_name,
                        u.username as volunteer_username,
                        o.name as organization_name,
                        e.title as event_title
                FROM organization_reviews r
                JOIN volunteers v ON v.id = r.volunteer_id
                JOIN users u ON u.id = v.user_id
                JOIN organizations o ON o.id = r.organization_id
                LEFT JOIN event_requests e ON e.id = r.event_id
                WHERE r.id = $1
        `

	err := r.db.QueryRow(query, id).Scan(
		&review.ID,
		&review.VolunteerID,
		&review.OrganizationID,
		&review.EventID,
		&review.Rating,
		&review.Comment,
		&review.Created,
		&review.Updated,
		&review.VolunteerName,
		&review.VolunteerUsername,
		&review.OrganizationName,
		&review.EventTitle,
	)

	if err != nil {
		return nil, fmt.Errorf("failed to get organization review by ID: %w", err)
	}

	return &review, nil
}

// GetOrganizationReviewsByOrganizationID получает отзывы по ID организации
// GetOrganizationReviewsByOrganizationID gets reviews by organization ID
func (r *PostgresOrganizationReviewRepository) GetOrganizationReviewsByOrganizationID(organizationID int64) ([]models.OrganizationReview, error) {
	query := `
                SELECT 
                        r.id, r.volunteer_id, r.organization_id, r.event_id, 
                        r.rating, r.comment, r.created, COALESCE(r.updated, r.created) as updated,
                        v.first_name || ' ' || v.last_name as volunteer_name,
                        u.username as volunteer_username,
                        o.name as organization_name,
                        e.title as event_title
                FROM organization_reviews r
                JOIN volunteers v ON v.id = r.volunteer_id
                JOIN users u ON u.id = v.user_id
                JOIN organizations o ON o.id = r.organization_id
                LEFT JOIN event_requests e ON e.id = r.event_id
                WHERE r.organization_id = $1
                ORDER BY r.created DESC
        `

	rows, err := r.db.Query(query, organizationID)
	if err != nil {
		return nil, fmt.Errorf("failed to get organization reviews by organization ID: %w", err)
	}
	defer rows.Close()

	var reviews []models.OrganizationReview
	for rows.Next() {
		var review models.OrganizationReview
		err := rows.Scan(
			&review.ID,
			&review.VolunteerID,
			&review.OrganizationID,
			&review.EventID,
			&review.Rating,
			&review.Comment,
			&review.Created,
			&review.Updated,
			&review.VolunteerName,
			&review.VolunteerUsername,
			&review.OrganizationName,
			&review.EventTitle,
		)
		if err != nil {
			log.Printf("Error scanning organization review: %v", err)
			continue
		}
		reviews = append(reviews, review)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating organization reviews: %w", err)
	}

	return reviews, nil
}

// GetOrganizationReviewsByEventID получает отзывы по ID мероприятия
// GetOrganizationReviewsByEventID gets reviews by event ID
func (r *PostgresOrganizationReviewRepository) GetOrganizationReviewsByEventID(eventID int64) ([]models.OrganizationReview, error) {
	query := `
                SELECT 
                        r.id, r.volunteer_id, r.organization_id, r.event_id, 
                        r.rating, r.comment, r.created, COALESCE(r.updated, r.created) as updated,
                        v.first_name || ' ' || v.last_name as volunteer_name,
                        u.username as volunteer_username,
                        o.name as organization_name,
                        e.title as event_title
                FROM organization_reviews r
                JOIN volunteers v ON v.id = r.volunteer_id
                JOIN users u ON u.id = v.user_id
                JOIN organizations o ON o.id = r.organization_id
                LEFT JOIN event_requests e ON e.id = r.event_id
                WHERE r.event_id = $1
                ORDER BY r.created DESC
        `

	rows, err := r.db.Query(query, eventID)
	if err != nil {
		return nil, fmt.Errorf("failed to get organization reviews by event ID: %w", err)
	}
	defer rows.Close()

	var reviews []models.OrganizationReview
	for rows.Next() {
		var review models.OrganizationReview
		err := rows.Scan(
			&review.ID,
			&review.VolunteerID,
			&review.OrganizationID,
			&review.EventID,
			&review.Rating,
			&review.Comment,
			&review.Created,
			&review.Updated,
			&review.VolunteerName,
			&review.VolunteerUsername,
			&review.OrganizationName,
			&review.EventTitle,
		)
		if err != nil {
			log.Printf("Error scanning organization review: %v", err)
			continue
		}
		reviews = append(reviews, review)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating organization reviews: %w", err)
	}

	return reviews, nil
}

// GetOrganizationReviewsByVolunteerID получает отзывы по ID волонтера
// GetOrganizationReviewsByVolunteerID gets reviews by volunteer ID
func (r *PostgresOrganizationReviewRepository) GetOrganizationReviewsByVolunteerID(volunteerID int64) ([]models.OrganizationReview, error) {
	query := `
                SELECT 
                        r.id, r.volunteer_id, r.organization_id, r.event_id, 
                        r.rating, r.comment, r.created, COALESCE(r.updated, r.created) as updated,
                        v.first_name || ' ' || v.last_name as volunteer_name,
                        u.username as volunteer_username,
                        o.name as organization_name,
                        e.title as event_title
                FROM organization_reviews r
                JOIN volunteers v ON v.id = r.volunteer_id
                JOIN users u ON u.id = v.user_id
                JOIN organizations o ON o.id = r.organization_id
                LEFT JOIN event_requests e ON e.id = r.event_id
                WHERE r.volunteer_id = $1
                ORDER BY r.created DESC
        `

	rows, err := r.db.Query(query, volunteerID)
	if err != nil {
		log.Printf("SQL error when getting volunteer reviews: %v", err)
		return nil, fmt.Errorf("failed to get organization reviews by volunteer ID: %w", err)
	}
	defer rows.Close()

	var reviews []models.OrganizationReview
	for rows.Next() {
		var review models.OrganizationReview
		var eventTitle sql.NullString // Используем sql.NullString для поля event_title, т.к. оно может быть NULL

		err := rows.Scan(
			&review.ID,
			&review.VolunteerID,
			&review.OrganizationID,
			&review.EventID,
			&review.Rating,
			&review.Comment,
			&review.Created,
			&review.Updated,
			&review.VolunteerName,
			&review.VolunteerUsername,
			&review.OrganizationName,
			&eventTitle,
		)
		if err != nil {
			log.Printf("Error scanning organization review: %v", err)
			continue
		}

		// Преобразуем NULL строку в пустую строку если нужно
		if eventTitle.Valid {
			review.EventTitle = eventTitle.String
		} else {
			review.EventTitle = ""
		}

		reviews = append(reviews, review)
	}

	if err = rows.Err(); err != nil {
		log.Printf("Error iterating rows: %v", err)
		return nil, fmt.Errorf("error iterating organization reviews: %w", err)
	}

	// Если не нашли отзывов, инициализируем пустым массивом
	if reviews == nil {
		reviews = []models.OrganizationReview{}
	}

	log.Printf("Returning %d written reviews for volunteer ID %d", len(reviews), volunteerID)
	return reviews, nil
}

// UpdateOrganizationReview обновляет отзыв
// UpdateOrganizationReview updates a review
func (r *PostgresOrganizationReviewRepository) UpdateOrganizationReview(id, volunteerID int64, rating int, comment string) error {
	query := `
                UPDATE organization_reviews
                SET rating = $1, comment = $2, updated = $3
                WHERE id = $4 AND volunteer_id = $5
        `

	result, err := r.db.Exec(query, rating, comment, time.Now(), id, volunteerID)
	if err != nil {
		return fmt.Errorf("failed to update organization review: %w", err)
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("failed to get rows affected: %w", err)
	}

	if rowsAffected == 0 {
		return fmt.Errorf("organization review not found or not owned by volunteer")
	}

	return nil
}

// DeleteOrganizationReview удаляет отзыв
// DeleteOrganizationReview deletes a review
func (r *PostgresOrganizationReviewRepository) DeleteOrganizationReview(id, volunteerID int64) error {
	query := "DELETE FROM organization_reviews WHERE id = $1 AND volunteer_id = $2"

	result, err := r.db.Exec(query, id, volunteerID)
	if err != nil {
		return fmt.Errorf("failed to delete organization review: %w", err)
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("failed to get rows affected: %w", err)
	}

	if rowsAffected == 0 {
		return fmt.Errorf("organization review not found or not owned by volunteer")
	}

	return nil
}

// HasVolunteerReviewedOrganizationEvent проверяет, оставил ли волонтер отзыв об организации/мероприятии
// HasVolunteerReviewedOrganizationEvent checks if a volunteer has left a review for an organization/event
func (r *PostgresOrganizationReviewRepository) HasVolunteerReviewedOrganizationEvent(volunteerID, organizationID, eventID int64) (bool, error) {
	var exists bool
	var query string
	var args []interface{}

	if eventID > 0 {
		query = `
                        SELECT EXISTS(
                                SELECT 1 FROM organization_reviews
                                WHERE volunteer_id = $1 AND organization_id = $2 AND event_id = $3
                        )
                `
		args = []interface{}{volunteerID, organizationID, eventID}
	} else {
		query = `
                        SELECT EXISTS(
                                SELECT 1 FROM organization_reviews
                                WHERE volunteer_id = $1 AND organization_id = $2 AND event_id IS NULL
                        )
                `
		args = []interface{}{volunteerID, organizationID}
	}

	err := r.db.QueryRow(query, args...).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("failed to check if volunteer has reviewed organization/event: %w", err)
	}

	return exists, nil
}

// GetOrganizationReviewsCount получает количество отзывов для организации
// GetOrganizationReviewsCount gets the number of reviews for an organization
func (r *PostgresOrganizationReviewRepository) GetOrganizationReviewsCount(organizationID int64) (int, error) {
	var count int
	query := "SELECT COUNT(*) FROM organization_reviews WHERE organization_id = $1"

	err := r.db.QueryRow(query, organizationID).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to get organization reviews count: %w", err)
	}

	return count, nil
}

// GetOrganizationAverageRating получает средний рейтинг организации
// GetOrganizationAverageRating gets the average rating of an organization
func (r *PostgresOrganizationReviewRepository) GetOrganizationAverageRating(organizationID int64) (float64, error) {
	var avgRating float64
	query := "SELECT COALESCE(AVG(rating), 0) FROM organization_reviews WHERE organization_id = $1"

	err := r.db.QueryRow(query, organizationID).Scan(&avgRating)
	if err != nil {
		return 0, fmt.Errorf("failed to get organization average rating: %w", err)
	}

	return avgRating, nil
}
