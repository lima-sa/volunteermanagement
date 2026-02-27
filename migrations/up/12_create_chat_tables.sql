-- Create chat_rooms table
CREATE TABLE IF NOT EXISTS chat_rooms (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES event_requests(id) ON DELETE CASCADE
);

-- Create chat_messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    chat_room_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    created TIMESTAMP NOT NULL,
    FOREIGN KEY (chat_room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create chat_participants table to track participants in each chat
CREATE TABLE IF NOT EXISTS chat_participants (
    id SERIAL PRIMARY KEY,
    chat_room_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    last_read_message_id INTEGER,
    joined_at TIMESTAMP NOT NULL,
    FOREIGN KEY (chat_room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (last_read_message_id) REFERENCES chat_messages(id) ON DELETE SET NULL,
    UNIQUE (chat_room_id, user_id)
);

-- Create index for faster retrieval of messages by chat room (if it doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE indexname = 'idx_chat_messages_chat_room_id'
    ) THEN
        CREATE INDEX idx_chat_messages_chat_room_id ON chat_messages(chat_room_id);
    END IF;
END $$;

-- Create index for faster retrieval of participants by chat room (if it doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE indexname = 'idx_chat_participants_chat_room_id'
    ) THEN
        CREATE INDEX idx_chat_participants_chat_room_id ON chat_participants(chat_room_id);
    END IF;
END $$;

-- Create index for retrieving unread messages (if it doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE indexname = 'idx_chat_participants_last_read'
    ) THEN
        CREATE INDEX idx_chat_participants_last_read ON chat_participants(chat_room_id, last_read_message_id);
    END IF;
END $$;