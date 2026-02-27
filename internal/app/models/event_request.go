package models

import (
	"time"
)

// EventRequest represents an event request submitted by an organization
type EventRequest struct {
	ID               int64     `json:"id"`
	Title            string    `json:"title"`
	Description      string    `json:"description"`
	Location         string    `json:"location"`
	EventDate        time.Time `json:"eventDate,omitempty"` // Сохраняем для обратной совместимости
	StartDate        time.Time `json:"startDate,omitempty"` // Дата начала мероприятия
	EndDate          time.Time `json:"endDate,omitempty"`   // Дата окончания мероприятия
	Requirements     string    `json:"requirements"`
	OrganizationID   int64     `json:"organizationId"`
	Status           string    `json:"status"`
	Response         string    `json:"response,omitempty"`
	Created          time.Time `json:"created"`
	Updated          time.Time `json:"updated,omitempty"`
	UpdatedBy        int64     `json:"updatedBy,omitempty"`
	RequiredPeople   int       `json:"requiredPeople"`
	RequiredSkills   []string  `json:"requiredSkills,omitempty"`
	GenderPreference string    `json:"genderPreference"`
}
