package storage

import (
        "database/sql"
        "fmt"
        "volunteermanagement/internal/app/models"
)

// OrganizationRepository handles organization-related database operations
type OrganizationRepository struct {
        db *sql.DB
}

// NewOrganizationRepository creates a new OrganizationRepository
func NewOrganizationRepository(db *sql.DB) *OrganizationRepository {
        return &OrganizationRepository{
                db: db,
        }
}

// Create creates a new organization profile
func (r *OrganizationRepository) Create(organization *models.Organization) error {
        query := `
                                                                INSERT INTO organizations (user_id, name, email, phone, description, website, location, verified, verified_by, created, updated)
                                                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                                                                RETURNING id
                                `

        err := r.db.QueryRow(
                query,
                organization.UserID,
                organization.Name,
                organization.Email,
                organization.Phone,
                organization.Description,
                organization.Website,
                organization.Location,
                organization.Verified,
                organization.VerifiedBy,
                organization.Created,
                organization.Updated,
        ).Scan(&organization.ID)

        return err
}

// GetByID retrieves an organization by ID
func (r *OrganizationRepository) GetByID(id int64) (*models.Organization, error) {
        organization := &models.Organization{}
        query := `
                                                                SELECT id, user_id, name, email, phone, description, website, location, verified, verified_by, created, updated
                                                                FROM organizations
                                                                WHERE id = $1
                                `

        err := r.db.QueryRow(query, id).Scan(
                &organization.ID,
                &organization.UserID,
                &organization.Name,
                &organization.Email,
                &organization.Phone,
                &organization.Description,
                &organization.Website,
                &organization.Location,
                &organization.Verified,
                &organization.VerifiedBy,
                &organization.Created,
                &organization.Updated,
        )

        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, fmt.Errorf("organization not found")
                }
                return nil, err
        }

        return organization, nil
}

// GetByUserID retrieves an organization by user ID
func (r *OrganizationRepository) GetByUserID(userID int64) (*models.Organization, error) {
        organization := &models.Organization{}
        query := `
                                                                SELECT id, user_id, name, email, phone, description, website, location, verified, verified_by, created, updated
                                                                FROM organizations
                                                                WHERE user_id = $1
                                `

        err := r.db.QueryRow(query, userID).Scan(
                &organization.ID,
                &organization.UserID,
                &organization.Name,
                &organization.Email,
                &organization.Phone,
                &organization.Description,
                &organization.Website,
                &organization.Location,
                &organization.Verified,
                &organization.VerifiedBy,
                &organization.Created,
                &organization.Updated,
        )

        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, fmt.Errorf("organization not found")
                }
                return nil, err
        }

        return organization, nil
}

// GetByVerified retrieves organizations by verification status
func (r *OrganizationRepository) GetByVerified(verified bool) ([]*models.Organization, error) {
        query := `
                                                                SELECT id, user_id, name, email, phone, description, website, location, verified, verified_by, created, updated
                                                                FROM organizations
                                                                WHERE verified = $1
                                `

        rows, err := r.db.Query(query, verified)
        if err != nil {
                return nil, err
        }
        defer rows.Close()

        var organizations []*models.Organization
        for rows.Next() {
                organization := &models.Organization{}
                err := rows.Scan(
                        &organization.ID,
                        &organization.UserID,
                        &organization.Name,
                        &organization.Email,
                        &organization.Phone,
                        &organization.Description,
                        &organization.Website,
                        &organization.Location,
                        &organization.Verified,
                        &organization.VerifiedBy,
                        &organization.Created,
                        &organization.Updated,
                )
                if err != nil {
                        return nil, err
                }
                organizations = append(organizations, organization)
        }

        if err := rows.Err(); err != nil {
                return nil, err
        }

        return organizations, nil
}

// Update updates an organization profile
func (r *OrganizationRepository) Update(organization *models.Organization) error {
        query := `
                                                                UPDATE organizations
                                                                SET name = $1, email = $2, phone = $3, description = $4, website = $5, location = $6, verified = $7, verified_by = $8, updated = $9
                                                                WHERE id = $10
                                `

        _, err := r.db.Exec(
                query,
                organization.Name,
                organization.Email,
                organization.Phone,
                organization.Description,
                organization.Website,
                organization.Location,
                organization.Verified,
                organization.VerifiedBy,
                organization.Updated,
                organization.ID,
        )

        return err
}

// Delete deletes an organization profile
func (r *OrganizationRepository) Delete(id int64) error {
        query := `DELETE FROM organizations WHERE id = $1`
        _, err := r.db.Exec(query, id)
        return err
}

// GetByEventID retrieves an organization by event ID
func (r *OrganizationRepository) GetByEventID(eventID int64) (*models.Organization, error) {
        organization := &models.Organization{}
        query := `
                                                                SELECT o.id, o.user_id, o.name, o.email, o.phone, o.description, o.website, o.location, o.verified, o.verified_by, o.created, o.updated 
                                                                FROM organizations o
                                                                JOIN event_requests e ON o.id = e.organization_id
                                                                WHERE e.id = $1
                                `

        err := r.db.QueryRow(query, eventID).Scan(
                &organization.ID,
                &organization.UserID,
                &organization.Name,
                &organization.Email,
                &organization.Phone,
                &organization.Description,
                &organization.Website,
                &organization.Location,
                &organization.Verified,
                &organization.VerifiedBy,
                &organization.Created,
                &organization.Updated,
        )

        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, fmt.Errorf("organization not found for event ID: %d", eventID)
                }
                return nil, err
        }

        return organization, nil
}

// CountByVerified counts organizations by verification status
func (r *OrganizationRepository) CountByVerified(verified bool) (int, error) {
        var count int
        query := `SELECT COUNT(*) FROM organizations WHERE verified = $1`
        err := r.db.QueryRow(query, verified).Scan(&count)
        return count, err
}

// GetFirst возвращает первую организацию из базы данных
// GetFirst returns the first organization from the database
func (r *OrganizationRepository) GetFirst() (models.Organization, error) {
        organization := models.Organization{}
        query := `
                SELECT id, user_id, name, email, phone, description, website, location, verified, verified_by, created, updated
                FROM organizations
                ORDER BY id
                LIMIT 1
        `

        err := r.db.QueryRow(query).Scan(
                &organization.ID,
                &organization.UserID,
                &organization.Name,
                &organization.Email,
                &organization.Phone,
                &organization.Description,
                &organization.Website,
                &organization.Location,
                &organization.Verified,
                &organization.VerifiedBy,
                &organization.Created,
                &organization.Updated,
        )

        if err != nil {
                if err == sql.ErrNoRows {
                        return organization, fmt.Errorf("no organizations found in database")
                }
                return organization, err
        }

        return organization, nil
}
