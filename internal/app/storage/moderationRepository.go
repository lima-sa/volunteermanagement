package storage

import (
	"database/sql"
)

// ModerationRepository handles moderation-related database operations
type ModerationRepository struct {
	db *sql.DB
}

// NewModerationRepository creates a new ModerationRepository
func NewModerationRepository(db *sql.DB) *ModerationRepository {
	return &ModerationRepository{
		db: db,
	}
}

// GetApprovalCount gets the total number of approvals by a moderator
func (r *ModerationRepository) GetApprovalCount(moderatorID int64) (int, error) {
	// Count project approvals
	projectQuery := `
                SELECT COUNT(*) FROM projects
                WHERE verified = true AND verified_by = $1
        `

	var projectCount int
	err := r.db.QueryRow(projectQuery, moderatorID).Scan(&projectCount)
	if err != nil {
		return 0, err
	}

	// Count organization approvals
	orgQuery := `
                SELECT COUNT(*) FROM organizations
                WHERE verified = true AND verified_by = $1
        `

	var orgCount int
	err = r.db.QueryRow(orgQuery, moderatorID).Scan(&orgCount)
	if err != nil {
		return 0, err
	}

	return projectCount + orgCount, nil
}

// GetRejectionCount gets the total number of rejections by a moderator
func (r *ModerationRepository) GetRejectionCount(moderatorID int64) (int, error) {
	// Count project rejections
	projectQuery := `
                SELECT COUNT(*) FROM projects
                WHERE verified = false AND verified_by = $1
        `

	var projectCount int
	err := r.db.QueryRow(projectQuery, moderatorID).Scan(&projectCount)
	if err != nil {
		return 0, err
	}

	// Count organization rejections
	orgQuery := `
                SELECT COUNT(*) FROM organizations
                WHERE verified = false AND verified_by = $1
        `

	var orgCount int
	err = r.db.QueryRow(orgQuery, moderatorID).Scan(&orgCount)
	if err != nil {
		return 0, err
	}

	return projectCount + orgCount, nil
}

// CountTotalDecisions counts the total number of moderation decisions
func (r *ModerationRepository) CountTotalDecisions() (int, error) {
	// Count project decisions
	projectQuery := `
                SELECT COUNT(*) FROM projects
                WHERE verified_by IS NOT NULL
        `

	var projectCount int
	err := r.db.QueryRow(projectQuery).Scan(&projectCount)
	if err != nil {
		return 0, err
	}

	// Count organization decisions
	orgQuery := `
                SELECT COUNT(*) FROM organizations
                WHERE verified_by IS NOT NULL
        `

	var orgCount int
	err = r.db.QueryRow(orgQuery).Scan(&orgCount)
	if err != nil {
		return 0, err
	}

	return projectCount + orgCount, nil
}

// CountTotalApprovals counts the total number of moderation approvals
func (r *ModerationRepository) CountTotalApprovals() (int, error) {
	// Count project approvals
	projectQuery := `
                SELECT COUNT(*) FROM projects
                WHERE verified = true AND verified_by IS NOT NULL
        `

	var projectCount int
	err := r.db.QueryRow(projectQuery).Scan(&projectCount)
	if err != nil {
		return 0, err
	}

	// Count organization approvals
	orgQuery := `
                SELECT COUNT(*) FROM organizations
                WHERE verified = true AND verified_by IS NOT NULL
        `

	var orgCount int
	err = r.db.QueryRow(orgQuery).Scan(&orgCount)
	if err != nil {
		return 0, err
	}

	return projectCount + orgCount, nil
}

// CountOrganizationsApproved counts organizations approved by a moderator
func (r *ModerationRepository) CountOrganizationsApproved(moderatorID int64) (int, error) {
	query := `
                SELECT COUNT(*) FROM organizations
                WHERE verified = true AND verified_by = $1
        `

	var count int
	err := r.db.QueryRow(query, moderatorID).Scan(&count)
	return count, err
}

// CountOrganizationsRejected counts organizations rejected by a moderator
func (r *ModerationRepository) CountOrganizationsRejected(moderatorID int64) (int, error) {
	query := `
                SELECT COUNT(*) FROM organizations
                WHERE verified = false AND verified_by = $1
        `

	var count int
	err := r.db.QueryRow(query, moderatorID).Scan(&count)
	return count, err
}

// CountProjectsApproved counts projects approved by a moderator
func (r *ModerationRepository) CountProjectsApproved(moderatorID int64) (int, error) {
	query := `
                SELECT COUNT(*) FROM projects
                WHERE verified = true AND verified_by = $1
        `

	var count int
	err := r.db.QueryRow(query, moderatorID).Scan(&count)
	return count, err
}

// CountProjectsRejected counts projects rejected by a moderator
func (r *ModerationRepository) CountProjectsRejected(moderatorID int64) (int, error) {
	query := `
                SELECT COUNT(*) FROM projects
                WHERE verified = false AND verified_by = $1
        `

	var count int
	err := r.db.QueryRow(query, moderatorID).Scan(&count)
	return count, err
}
