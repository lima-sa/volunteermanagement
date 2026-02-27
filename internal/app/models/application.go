package models

import (
	"time"
)

// Application represents a volunteer's application to a project
type Application struct {
	ID                   int64     `json:"id"`
	VolunteerID          int64     `json:"volunteerId"`
	ProjectID            int64     `json:"projectId"`
	Status               string    `json:"status"` // pending, approved, rejected, cancelled, completed
	Message              string    `json:"message"`
	OrganizationFeedback string    `json:"organizationFeedback,omitempty"`
	Created              time.Time `json:"created"`
	Updated              time.Time `json:"updated"`

	// Non-persistent fields (for API responses)
	ProjectTitle string `json:"projectTitle,omitempty"`
}

// Review represents a review left by a volunteer for an organization or vice versa
type Review struct {
	ID             int64     `json:"id"`
	VolunteerID    int64     `json:"volunteerId"`
	OrganizationID int64     `json:"organizationId"`
	EventID        int64     `json:"eventId,omitempty"`
	Rating         int       `json:"rating"` // 1-5
	Comment        string    `json:"comment"`
	Created        time.Time `json:"created"`
}
