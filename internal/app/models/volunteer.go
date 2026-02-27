package models

import (
	"time"
)

// Volunteer represents a volunteer profile
type Volunteer struct {
	ID        int64     `json:"id"`
	UserID    int64     `json:"userId"`
	FirstName string    `json:"firstName"`
	LastName  string    `json:"lastName"`
	Email     string    `json:"email"`
	Phone     string    `json:"phone"`
	Location  string    `json:"location"`
	Skills    []string  `json:"skills"`
	Interests []string  `json:"interests"`
	Created   time.Time `json:"created"`
	Updated   time.Time `json:"updated"`
}
