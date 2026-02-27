package models

import (
	"time"
)

// Organization represents an organization profile
type Organization struct {
	ID          int64     `json:"id"`
	UserID      int64     `json:"userId"`
	Name        string    `json:"name"`
	Email       string    `json:"email"`
	Phone       string    `json:"phone"`
	Description string    `json:"description"`
	Website     string    `json:"website"`
	Location    string    `json:"location"`
	Verified    bool      `json:"verified"`
	VerifiedBy  *int64    `json:"verifiedBy,omitempty"`
	Created     time.Time `json:"created"`
	Updated     time.Time `json:"updated"`
}
