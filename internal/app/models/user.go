package models

import (
	"time"
)

// User represents a user in the system
type User struct {
	ID       int64     `json:"id"`
	Username string    `json:"username"`
	Email    string    `json:"email"`
	Password string    `json:"-"`    // Don't expose password in JSON responses
	Role     string    `json:"role"` // admin, moderator, volunteer, organization
	Active   bool      `json:"active"`
	Created  time.Time `json:"created"`
	Updated  time.Time `json:"updated"`
}
