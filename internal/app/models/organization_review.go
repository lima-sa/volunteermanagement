package models

import (
	"time"
)

// OrganizationReview представляет отзыв волонтера об организации
// OrganizationReview represents a volunteer's review of an organization
type OrganizationReview struct {
	ID             int64     `json:"id" db:"id"`
	VolunteerID    int64     `json:"volunteerId" db:"volunteer_id"`
	OrganizationID int64     `json:"organizationId" db:"organization_id"`
	EventID        int64     `json:"eventId,omitempty" db:"event_id"`
	Rating         int       `json:"rating" db:"rating"`
	Comment        string    `json:"comment" db:"comment"`
	Created        time.Time `json:"created" db:"created"`
	Updated        time.Time `json:"updated,omitempty" db:"updated"`

	// Вычисляемые поля
	// Computed fields
	VolunteerName     string `json:"volunteerName,omitempty" db:"volunteer_name"`
	VolunteerUsername string `json:"volunteerUsername,omitempty" db:"volunteer_username"`
	OrganizationName  string `json:"organizationName,omitempty" db:"organization_name"`
	EventTitle        string `json:"eventTitle,omitempty" db:"event_title"`
}

// OrganizationReviewRequest представляет запрос на создание отзыва об организации
// OrganizationReviewRequest represents a request to create a review for an organization
type OrganizationReviewRequest struct {
	OrganizationID int    `json:"organizationId"`
	EventID        int    `json:"eventId"`
	Rating         int    `json:"rating"`
	Comment        string `json:"comment"`
}