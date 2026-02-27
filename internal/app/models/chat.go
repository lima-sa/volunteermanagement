package models

import (
	"time"
)

// ChatRoom represents a chat room for an event
type ChatRoom struct {
	ID      int64     `json:"id"`
	EventID int64     `json:"eventId"`
	Name    string    `json:"name"`
	Created time.Time `json:"created"`
	Updated time.Time `json:"updated"`
}

// ChatMessage represents a message in a chat room
type ChatMessage struct {
	ID         int64     `json:"id"`
	ChatRoomID int64     `json:"chatRoomId"`
	UserID     int64     `json:"userId"`
	Message    string    `json:"message"`
	Created    time.Time `json:"created"`
	// These fields are not stored in DB but populated for API responses
	Username string `json:"username,omitempty"`
	UserRole string `json:"userRole,omitempty"`
}

// ChatParticipant represents a participant in a chat room
type ChatParticipant struct {
	ID                int64     `json:"id"`
	ChatRoomID        int64     `json:"chatRoomId"`
	UserID            int64     `json:"userId"`
	LastReadMessageID *int64    `json:"lastReadMessageId"`
	JoinedAt          time.Time `json:"joinedAt"`
	// These fields are not stored in DB but populated for API responses
	Username string `json:"username,omitempty"`
	UserRole string `json:"userRole,omitempty"`
}
