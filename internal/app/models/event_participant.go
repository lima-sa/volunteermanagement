package models

import (
	"time"
)

// EventParticipant represents a volunteer participant for an event
type EventParticipant struct {
	ID          int64     `json:"id"`
	EventID     int64     `json:"eventId"`
	VolunteerID int64     `json:"volunteerId"`
	Status      string    `json:"status"`
	Message     string    `json:"message,omitempty"`
	Created     time.Time `json:"created"`
	Updated     time.Time `json:"updated,omitempty"`
	UpdatedBy   int64     `json:"updatedBy,omitempty"`
}
