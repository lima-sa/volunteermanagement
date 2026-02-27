package models

import (
        "time"
)

// VolunteerReview представляет отзыв организации о волонтере
// VolunteerReview represents an organization's review of a volunteer
type VolunteerReview struct {
        ID             int64     `json:"id" db:"id"`
        OrganizationID int64     `json:"organizationId" db:"organization_id"`
        VolunteerID    int64     `json:"volunteerId" db:"volunteer_id"`
        EventID        int64     `json:"eventId" db:"event_id"`
        Rating         int       `json:"rating" db:"rating"`
        Comment        string    `json:"comment" db:"comment"`
        Created        time.Time `json:"created" db:"created"`
        Updated        time.Time `json:"updated,omitempty" db:"updated"`

        // Вычисляемые поля
        // Computed fields
        OrganizationName string `json:"organizationName,omitempty" db:"organization_name"`
        EventTitle       string `json:"eventTitle,omitempty" db:"event_title"`
}