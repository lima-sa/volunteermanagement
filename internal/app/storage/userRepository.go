package storage

import (
	"database/sql"
	"fmt"
	"volunteermanagement/internal/app/models"
)

// UserRepository handles user-related database operations
type UserRepository struct {
	db *sql.DB
}

// NewUserRepository creates a new UserRepository
func NewUserRepository(db *sql.DB) *UserRepository {
	return &UserRepository{
		db: db,
	}
}

// Create creates a new user
func (r *UserRepository) Create(user *models.User) error {
	query := `
                INSERT INTO users (username, password, role, active, created, updated)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id
        `

	err := r.db.QueryRow(
		query,
		user.Username,
		user.Password,
		user.Role,
		user.Active,
		user.Created,
		user.Updated,
	).Scan(&user.ID)

	return err
}

// GetByID retrieves a user by ID
func (r *UserRepository) GetByID(id int64) (*models.User, error) {
	user := &models.User{}
	query := `
                SELECT id, username, password, role, active, created, updated
                FROM users
                WHERE id = $1
        `

	err := r.db.QueryRow(query, id).Scan(
		&user.ID,
		&user.Username,
		&user.Password,
		&user.Role,
		&user.Active,
		&user.Created,
		&user.Updated,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("user not found")
		}
		return nil, err
	}

	return user, nil
}

// GetByUsername retrieves a user by username
func (r *UserRepository) GetByUsername(username string) (*models.User, error) {
	user := &models.User{}
	query := `
                SELECT id, username, password, role, active, created, updated
                FROM users
                WHERE username = $1
        `

	err := r.db.QueryRow(query, username).Scan(
		&user.ID,
		&user.Username,
		&user.Password,
		&user.Role,
		&user.Active,
		&user.Created,
		&user.Updated,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("user not found")
		}
		return nil, err
	}

	return user, nil
}

// GetByRole retrieves all users with a specific role
func (r *UserRepository) GetByRole(role string) ([]*models.User, error) {
	query := `
                SELECT id, username, password, role, active, created, updated
                FROM users
                WHERE role = $1
        `

	rows, err := r.db.Query(query, role)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []*models.User
	for rows.Next() {
		user := &models.User{}
		err := rows.Scan(
			&user.ID,
			&user.Username,
			&user.Password,
			&user.Role,
			&user.Active,
			&user.Created,
			&user.Updated,
		)
		if err != nil {
			return nil, err
		}
		users = append(users, user)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return users, nil
}

// Update updates a user
func (r *UserRepository) Update(user *models.User) error {
	query := `
                UPDATE users
                SET username = $1, password = $2, role = $3, active = $4, updated = $5
                WHERE id = $6
        `

	_, err := r.db.Exec(
		query,
		user.Username,
		user.Password,
		user.Role,
		user.Active,
		user.Updated,
		user.ID,
	)

	return err
}

// Delete deletes a user
func (r *UserRepository) Delete(id int64) error {
	query := `DELETE FROM users WHERE id = $1`
	_, err := r.db.Exec(query, id)
	return err
}

// CountByRole counts users with a specific role
func (r *UserRepository) CountByRole(role string) (int, error) {
	var count int
	query := `SELECT COUNT(*) FROM users WHERE role = $1`
	err := r.db.QueryRow(query, role).Scan(&count)
	return count, err
}
