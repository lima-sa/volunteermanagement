package models

import (
	"time"
)

// Project represents a volunteering project/opportunity
type Project struct {
	ID                 int64     `json:"id"`
	OrganizationID     int64     `json:"organizationId"`
	Title              string    `json:"title"`
	Description        string    `json:"description"`
	Location           string    `json:"location"`
	Category           string    `json:"category"`
	StartDate          time.Time `json:"startDate"`
	EndDate            time.Time `json:"endDate"`
	Requirements       string    `json:"requirements"`
	RequiredSkills     []string  `json:"requiredSkills"`
	VolunteersRequired int       `json:"volunteersRequired"`
	Verified           bool      `json:"verified"`
	ModeratorMessage   string    `json:"moderatorMessage,omitempty"`
	VerifiedBy         *int64    `json:"verifiedBy,omitempty"`
	Created            time.Time `json:"created"`
	Updated            time.Time `json:"updated"`
}
