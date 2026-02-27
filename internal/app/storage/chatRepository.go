package storage

import (
	"database/sql"
	"time"
	"volunteermanagement/internal/app/models"
)

// ChatRepository handles database operations for chat rooms and messages
type ChatRepository struct {
	db *sql.DB
}

// NewChatRepository creates a new ChatRepository
func NewChatRepository(db *sql.DB) *ChatRepository {
	return &ChatRepository{db: db}
}

// GetChatRoomByEventID retrieves a chat room by event ID
func (r *ChatRepository) GetChatRoomByEventID(eventID int64) (*models.ChatRoom, error) {
	query := `
                SELECT id, event_id, name, created, updated
                FROM chat_rooms
                WHERE event_id = $1
        `

	chatRoom := &models.ChatRoom{}
	var updated sql.NullTime

	err := r.db.QueryRow(query, eventID).Scan(
		&chatRoom.ID,
		&chatRoom.EventID,
		&chatRoom.Name,
		&chatRoom.Created,
		&updated,
	)

	if err != nil {
		return nil, err
	}

	if updated.Valid {
		chatRoom.Updated = updated.Time
	}

	return chatRoom, nil
}

// CreateChatRoom creates a new chat room for an event
func (r *ChatRepository) CreateChatRoom(chatRoom *models.ChatRoom) error {
	query := `
                INSERT INTO chat_rooms (event_id, name, created)
                VALUES ($1, $2, $3)
                RETURNING id
        `

	// Убедимся, что у нас есть дата создания
	if chatRoom.Created.IsZero() {
		chatRoom.Created = time.Now()
	}

	return r.db.QueryRow(
		query,
		chatRoom.EventID,
		chatRoom.Name,
		chatRoom.Created,
	).Scan(&chatRoom.ID)
}

// GetChatMessagesForRoom retrieves chat messages for a specific room
func (r *ChatRepository) GetChatMessagesForRoom(chatRoomID int64, limit, offset int) ([]*models.ChatMessage, error) {
	query := `
                SELECT m.id, m.chat_room_id, m.user_id, m.message, m.created, u.username, u.role
                FROM chat_messages m
                JOIN users u ON m.user_id = u.id
                WHERE m.chat_room_id = $1
                ORDER BY m.created DESC
                LIMIT $2 OFFSET $3
        `

	rows, err := r.db.Query(query, chatRoomID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages := []*models.ChatMessage{}

	for rows.Next() {
		message := &models.ChatMessage{}

		err := rows.Scan(
			&message.ID,
			&message.ChatRoomID,
			&message.UserID,
			&message.Message,
			&message.Created,
			&message.Username,
			&message.UserRole,
		)

		if err != nil {
			return nil, err
		}

		messages = append(messages, message)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return messages, nil
}

// CreateChatMessage creates a new chat message
func (r *ChatRepository) CreateChatMessage(message *models.ChatMessage) error {
	query := `
                INSERT INTO chat_messages (chat_room_id, user_id, message, created)
                VALUES ($1, $2, $3, $4)
                RETURNING id
        `

	// Убедимся, что у нас есть дата создания
	if message.Created.IsZero() {
		message.Created = time.Now()
	}

	return r.db.QueryRow(
		query,
		message.ChatRoomID,
		message.UserID,
		message.Message,
		message.Created,
	).Scan(&message.ID)
}

// GetChatRoomsForUser retrieves all chat rooms that a user participates in
func (r *ChatRepository) GetChatRoomsForUser(userID int64) ([]*models.ChatRoom, error) {
	query := `
                SELECT r.id, r.event_id, r.name, r.created, r.updated
                FROM chat_rooms r
                JOIN chat_participants p ON r.id = p.chat_room_id
                WHERE p.user_id = $1
                ORDER BY r.updated DESC NULLS LAST, r.created DESC
        `

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	chatRooms := []*models.ChatRoom{}

	for rows.Next() {
		chatRoom := &models.ChatRoom{}
		var updated sql.NullTime

		err := rows.Scan(
			&chatRoom.ID,
			&chatRoom.EventID,
			&chatRoom.Name,
			&chatRoom.Created,
			&updated,
		)

		if err != nil {
			return nil, err
		}

		if updated.Valid {
			chatRoom.Updated = updated.Time
		}

		chatRooms = append(chatRooms, chatRoom)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return chatRooms, nil
}

// GetChatParticipants retrieves all participants in a chat room
func (r *ChatRepository) GetChatParticipants(chatRoomID int64) ([]*models.ChatParticipant, error) {
	query := `
                SELECT p.id, p.chat_room_id, p.user_id, p.last_read_message_id, p.joined_at, u.username, u.role
                FROM chat_participants p
                JOIN users u ON p.user_id = u.id
                WHERE p.chat_room_id = $1
        `

	rows, err := r.db.Query(query, chatRoomID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	participants := []*models.ChatParticipant{}

	for rows.Next() {
		participant := &models.ChatParticipant{}
		var lastReadID sql.NullInt64

		err := rows.Scan(
			&participant.ID,
			&participant.ChatRoomID,
			&participant.UserID,
			&lastReadID,
			&participant.JoinedAt,
			&participant.Username,
			&participant.UserRole,
		)

		if err != nil {
			return nil, err
		}

		if lastReadID.Valid {
			id := lastReadID.Int64
			participant.LastReadMessageID = &id
		}

		participants = append(participants, participant)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return participants, nil
}

// AddChatParticipant adds a user to a chat room
func (r *ChatRepository) AddChatParticipant(participant *models.ChatParticipant) error {
	query := `
                INSERT INTO chat_participants (chat_room_id, user_id, joined_at)
                VALUES ($1, $2, $3)
                ON CONFLICT (chat_room_id, user_id) DO NOTHING
                RETURNING id
        `

	// Убедимся, что у нас есть дата присоединения
	if participant.JoinedAt.IsZero() {
		participant.JoinedAt = time.Now()
	}

	return r.db.QueryRow(
		query,
		participant.ChatRoomID,
		participant.UserID,
		participant.JoinedAt,
	).Scan(&participant.ID)
}

// UpdateLastReadMessage updates the last read message for a user in a chat room
func (r *ChatRepository) UpdateLastReadMessage(userID, chatRoomID, messageID int64) error {
	query := `
                UPDATE chat_participants
                SET last_read_message_id = $1
                WHERE user_id = $2 AND chat_room_id = $3
        `

	_, err := r.db.Exec(query, messageID, userID, chatRoomID)
	return err
}

// GetUnreadMessagesCount gets the count of unread messages for a user in a chat room
func (r *ChatRepository) GetUnreadMessagesCount(userID, chatRoomID int64) (int, error) {
	query := `
                SELECT COUNT(m.id)
                FROM chat_messages m
                JOIN chat_participants p ON m.chat_room_id = p.chat_room_id
                WHERE m.chat_room_id = $1
                AND p.user_id = $2
                AND (p.last_read_message_id IS NULL OR m.id > p.last_read_message_id)
        `

	var count int
	err := r.db.QueryRow(query, chatRoomID, userID).Scan(&count)
	return count, err
}

// RemoveChatParticipant removes a user from a chat room
func (r *ChatRepository) RemoveChatParticipant(userID, chatRoomID int64) error {
	query := `
                DELETE FROM chat_participants
                WHERE user_id = $1 AND chat_room_id = $2
        `

	_, err := r.db.Exec(query, userID, chatRoomID)
	return err
}

// GetChatRoomByID retrieves a chat room by ID
func (r *ChatRepository) GetChatRoomByID(chatRoomID int64) (*models.ChatRoom, error) {
	query := `
                SELECT id, event_id, name, created, updated
                FROM chat_rooms
                WHERE id = $1
        `

	chatRoom := &models.ChatRoom{}
	var updated sql.NullTime

	err := r.db.QueryRow(query, chatRoomID).Scan(
		&chatRoom.ID,
		&chatRoom.EventID,
		&chatRoom.Name,
		&chatRoom.Created,
		&updated,
	)

	if err != nil {
		return nil, err
	}

	if updated.Valid {
		chatRoom.Updated = updated.Time
	}

	return chatRoom, nil
}

// DeleteChatRoom deletes a chat room
func (r *ChatRepository) DeleteChatRoom(chatRoomID int64) error {
	query := `
                DELETE FROM chat_rooms
                WHERE id = $1
        `

	_, err := r.db.Exec(query, chatRoomID)
	return err
}

// DeleteChatMessages deletes all messages in a chat room
func (r *ChatRepository) DeleteChatMessages(chatRoomID int64) error {
	query := `
                DELETE FROM chat_messages
                WHERE chat_room_id = $1
        `

	_, err := r.db.Exec(query, chatRoomID)
	return err
}

// DeleteChatParticipants deletes all participants in a chat room
func (r *ChatRepository) DeleteChatParticipants(chatRoomID int64) error {
	query := `
                DELETE FROM chat_participants
                WHERE chat_room_id = $1
        `

	_, err := r.db.Exec(query, chatRoomID)
	return err
}
