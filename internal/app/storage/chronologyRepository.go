package storage

import (
        "database/sql"
        "fmt"
        "log"
        "time"

        "github.com/jmoiron/sqlx"

        "volunteermanagement/internal/app/models"
)

// ChronologyRepository интерфейс репозитория для работы с хронологией мероприятий
// ChronologyRepository interface for event chronology data access
type ChronologyRepository interface {
        // Chronology methods
        CreateChronology(chronology *models.EventChronology) (int64, error)
        UpdateChronology(chronology *models.EventChronology) error
        GetChronologyByID(id int64) (*models.EventChronology, error)
        GetChronologyByEventID(eventID int64) (*models.EventChronology, error)
        GetChronologiesByOrganizationID(orgID int64) ([]models.EventChronology, error)
        DeleteChronology(id int64) error

        // Attendance methods
        CreateAttendance(attendance *models.EventAttendance) (int64, error)
        UpdateAttendance(attendance *models.EventAttendance) error
        GetAttendanceByID(id int64) (*models.EventAttendance, error)
        GetAttendancesByChronologyID(chronologyID int64) ([]models.EventAttendance, error)
        GetAttendanceByChronologyAndVolunteer(chronologyID, volunteerID int64) (*models.EventAttendance, error)
        DeleteAttendance(id int64) error
        DeleteAttendancesByChronologyID(chronologyID int64) error
        
        // Обновляет массово посещаемость для заданного chronologyID
        // Bulk update attendances for a given chronologyID
        BulkUpsertAttendances(chronologyID int64, volunteerIDs []int64) error
        
        // Reviews methods
        CreateVolunteerReview(organizationID, volunteerID, eventID int64, rating int, comment string) (int64, error)
        GetVolunteerReviewsByVolunteerID(volunteerID int64) ([]models.VolunteerReview, error)
        GetVolunteerReviewByEventAndVolunteer(eventID, volunteerID int64) (*models.VolunteerReview, error)
}

// PostgresChronologyRepository реализация ChronologyRepository для PostgreSQL
// PostgresChronologyRepository implementation of ChronologyRepository for PostgreSQL
type PostgresChronologyRepository struct {
        db *sqlx.DB
}

// hasReviewForVolunteer проверяет, есть ли отзыв на волонтера для данного мероприятия
// hasReviewForVolunteer checks if there is a review for a volunteer for a given event
func (r *PostgresChronologyRepository) hasReviewForVolunteer(chronologyID, volunteerID int64) (bool, error) {
        var exists bool
        query := `
                SELECT EXISTS(
                        SELECT 1 FROM volunteer_reviews vr
                        JOIN event_chronology ec ON ec.event_id = vr.event_id
                        WHERE ec.id = $1 AND vr.volunteer_id = $2
                )
        `
        err := r.db.QueryRow(query, chronologyID, volunteerID).Scan(&exists)
        if err != nil {
                return false, err
        }
        return exists, nil
}

// NewPostgresChronologyRepository создает новый экземпляр PostgresChronologyRepository
// NewPostgresChronologyRepository creates a new instance of PostgresChronologyRepository
func NewPostgresChronologyRepository(db *sqlx.DB) *PostgresChronologyRepository {
        return &PostgresChronologyRepository{db: db}
}

// CreateChronology создает новую запись хронологии мероприятия в БД
// CreateChronology creates a new event chronology record in the database
func (r *PostgresChronologyRepository) CreateChronology(chronology *models.EventChronology) (int64, error) {
        query := `
                INSERT INTO event_chronology (
                        event_id, actual_start_date, actual_end_date, actual_start_time, actual_end_time,
                        actual_volunteers_count, status, notes, created, created_by
                ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
                ) RETURNING id
        `

        var id int64
        err := r.db.QueryRow(
                query,
                chronology.EventID,
                chronology.ActualStartDate,
                chronology.ActualEndDate,
                chronology.ActualStartTime,
                chronology.ActualEndTime,
                chronology.ActualVolunteersCount,
                chronology.Status,
                chronology.Notes,
                time.Now(),
                chronology.CreatedBy,
        ).Scan(&id)

        if err != nil {
                return 0, fmt.Errorf("failed to create chronology: %w", err)
        }

        chronology.ID = id
        chronology.Created = time.Now()

        return id, nil
}

// UpdateChronology обновляет существующую запись хронологии мероприятия в БД
// UpdateChronology updates an existing event chronology record in the database
func (r *PostgresChronologyRepository) UpdateChronology(chronology *models.EventChronology) error {
        query := `
                UPDATE event_chronology SET
                        actual_start_date = $1,
                        actual_end_date = $2,
                        actual_start_time = $3,
                        actual_end_time = $4,
                        actual_volunteers_count = $5,
                        status = $6,
                        notes = $7,
                        updated = $8
                WHERE id = $9
        `

        _, err := r.db.Exec(
                query,
                chronology.ActualStartDate,
                chronology.ActualEndDate,
                chronology.ActualStartTime,
                chronology.ActualEndTime,
                chronology.ActualVolunteersCount,
                chronology.Status,
                chronology.Notes,
                time.Now(),
                chronology.ID,
        )

        if err != nil {
                return fmt.Errorf("failed to update chronology: %w", err)
        }

        chronology.Updated = time.Now()

        return nil
}

// GetChronologyByID получает запись хронологии мероприятия по ID
// GetChronologyByID gets a chronology record by ID
func (r *PostgresChronologyRepository) GetChronologyByID(id int64) (*models.EventChronology, error) {
        query := `
                SELECT 
                    ec.id, 
                    ec.event_id, 
                    ec.actual_start_date, 
                    ec.actual_end_date, 
                    ec.actual_start_time, 
                    ec.actual_end_time,
                    ec.actual_volunteers_count, 
                    ec.status, 
                    ec.notes, 
                    ec.created, 
                    ec.created_by,
                    e.title as event_title,
                    ec.updated
                FROM event_chronology ec
                JOIN event_requests e ON e.id = ec.event_id
                WHERE ec.id = $1
        `

        row := r.db.QueryRow(query, id)
        
        var (
            chronology models.EventChronology
            updatedNull sql.NullTime
        )
        
        err := row.Scan(
            &chronology.ID,
            &chronology.EventID,
            &chronology.ActualStartDate,
            &chronology.ActualEndDate,
            &chronology.ActualStartTime,
            &chronology.ActualEndTime,
            &chronology.ActualVolunteersCount,
            &chronology.Status,
            &chronology.Notes,
            &chronology.Created,
            &chronology.CreatedBy,
            &chronology.EventTitle,
            &updatedNull,
        )
        
        if err != nil {
            if err == sql.ErrNoRows {
                return nil, nil
            }
            return nil, fmt.Errorf("failed to get chronology by ID: %w", err)
        }
        
        // Process nullable fields
        if updatedNull.Valid {
            chronology.Updated = updatedNull.Time
        }

        // Получаем информацию о посещаемости
        attendances, err := r.GetAttendancesByChronologyID(chronology.ID)
        if err != nil {
                log.Printf("Error getting attendances: %v", err)
        } else {
                chronology.Attendances = attendances
        }

        return &chronology, nil
}

// GetChronologyByEventID получает запись хронологии мероприятия по ID мероприятия
// GetChronologyByEventID gets a chronology record by event ID
func (r *PostgresChronologyRepository) GetChronologyByEventID(eventID int64) (*models.EventChronology, error) {
        query := `
                SELECT 
                    ec.id, 
                    ec.event_id, 
                    ec.actual_start_date, 
                    ec.actual_end_date, 
                    ec.actual_start_time, 
                    ec.actual_end_time,
                    ec.actual_volunteers_count, 
                    ec.status, 
                    ec.notes, 
                    ec.created, 
                    ec.created_by,
                    e.title as event_title, 
                    o.name as organization_name,
                    ec.updated
                FROM event_chronology ec
                JOIN event_requests e ON e.id = ec.event_id
                JOIN organizations o ON o.id = e.organization_id
                WHERE ec.event_id = $1
        `

        row := r.db.QueryRowx(query, eventID)
        
        var (
            chronology models.EventChronology
            updatedNull sql.NullTime
        )
        
        err := row.Scan(
            &chronology.ID,
            &chronology.EventID,
            &chronology.ActualStartDate,
            &chronology.ActualEndDate,
            &chronology.ActualStartTime,
            &chronology.ActualEndTime,
            &chronology.ActualVolunteersCount,
            &chronology.Status,
            &chronology.Notes,
            &chronology.Created,
            &chronology.CreatedBy,
            &chronology.EventTitle,
            &chronology.OrganizationName,
            &updatedNull,
        )
        
        if err != nil {
            if err == sql.ErrNoRows {
                return nil, nil
            }
            return nil, fmt.Errorf("failed to get chronology by event ID: %w", err)
        }
        
        // Process nullable fields
        if updatedNull.Valid {
            chronology.Updated = updatedNull.Time
        }

        // Получаем информацию о посещаемости
        attendances, err := r.GetAttendancesByChronologyID(chronology.ID)
        if err != nil {
                log.Printf("Error getting attendances: %v", err)
        } else {
                chronology.Attendances = attendances
        }

        return &chronology, nil
}

// GetChronologiesByOrganizationID получает записи хронологии мероприятий по ID организации
// GetChronologiesByOrganizationID gets chronology records by organization ID
func (r *PostgresChronologyRepository) GetChronologiesByOrganizationID(orgID int64) ([]models.EventChronology, error) {
        query := `
                SELECT 
                    ec.id, 
                    ec.event_id, 
                    ec.actual_start_date, 
                    ec.actual_end_date, 
                    ec.actual_start_time, 
                    ec.actual_end_time,
                    ec.actual_volunteers_count, 
                    ec.status, 
                    ec.notes, 
                    ec.created, 
                    ec.created_by,
                    e.title as event_title, 
                    o.name as organization_name,
                    ec.updated
                FROM event_chronology ec
                JOIN event_requests e ON e.id = ec.event_id
                JOIN organizations o ON o.id = e.organization_id
                WHERE e.organization_id = $1
                ORDER BY ec.actual_start_date DESC, ec.actual_start_time DESC
        `

        rows, err := r.db.Query(query, orgID)
        if err != nil {
                return nil, fmt.Errorf("failed to get chronologies by organization ID: %w", err)
        }
        defer rows.Close()

        var chronologies []models.EventChronology
        for rows.Next() {
                var (
                    chronology models.EventChronology
                    updatedNull sql.NullTime
                )
                
                err := rows.Scan(
                    &chronology.ID,
                    &chronology.EventID,
                    &chronology.ActualStartDate,
                    &chronology.ActualEndDate,
                    &chronology.ActualStartTime,
                    &chronology.ActualEndTime,
                    &chronology.ActualVolunteersCount,
                    &chronology.Status,
                    &chronology.Notes,
                    &chronology.Created,
                    &chronology.CreatedBy,
                    &chronology.EventTitle,
                    &chronology.OrganizationName,
                    &updatedNull,
                )
                
                if err != nil {
                    return nil, fmt.Errorf("failed to scan chronology: %w", err)
                }
                
                // Process nullable fields
                if updatedNull.Valid {
                    chronology.Updated = updatedNull.Time
                }

                // Получаем информацию о посещаемости для каждой хронологии
                attendances, err := r.GetAttendancesByChronologyID(chronology.ID)
                if err != nil {
                        log.Printf("Error getting attendances for chronology %d: %v", chronology.ID, err)
                } else {
                        chronology.Attendances = attendances
                }

                chronologies = append(chronologies, chronology)
        }

        if err = rows.Err(); err != nil {
                return nil, fmt.Errorf("error iterating chronology rows: %w", err)
        }

        return chronologies, nil
}

// DeleteChronology удаляет запись хронологии мероприятия
// DeleteChronology deletes a chronology record
func (r *PostgresChronologyRepository) DeleteChronology(id int64) error {
        query := `DELETE FROM event_chronology WHERE id = $1`
        _, err := r.db.Exec(query, id)
        if err != nil {
                return fmt.Errorf("failed to delete chronology: %w", err)
        }
        return nil
}

// CreateAttendance создает новую запись о посещении мероприятия
// CreateAttendance creates a new event attendance record
func (r *PostgresChronologyRepository) CreateAttendance(attendance *models.EventAttendance) (int64, error) {
        query := `
                INSERT INTO event_attendance (
                        chronology_id, volunteer_id, attended, attendance_confirmed_at, notes, created
                ) VALUES (
                        $1, $2, $3, $4, $5, $6
                ) RETURNING id
        `

        var id int64
        err := r.db.QueryRow(
                query,
                attendance.ChronologyID,
                attendance.VolunteerID,
                attendance.Attended,
                time.Now(),
                attendance.Notes,
                time.Now(),
        ).Scan(&id)

        if err != nil {
                return 0, fmt.Errorf("failed to create attendance: %w", err)
        }

        attendance.ID = id
        attendance.Created = time.Now()
        attendance.AttendanceConfirmedAt = time.Now()

        return id, nil
}

// UpdateAttendance обновляет существующую запись о посещении мероприятия
// UpdateAttendance updates an existing event attendance record
func (r *PostgresChronologyRepository) UpdateAttendance(attendance *models.EventAttendance) error {
        query := `
                UPDATE event_attendance SET
                        attended = $1,
                        notes = $2,
                        updated = $3
                WHERE id = $4
        `

        _, err := r.db.Exec(
                query,
                attendance.Attended,
                attendance.Notes,
                time.Now(),
                attendance.ID,
        )

        if err != nil {
                return fmt.Errorf("failed to update attendance: %w", err)
        }

        attendance.Updated = time.Now()

        return nil
}

// GetAttendanceByID получает запись о посещении мероприятия по ID
// GetAttendanceByID gets an attendance record by ID
func (r *PostgresChronologyRepository) GetAttendanceByID(id int64) (*models.EventAttendance, error) {
        query := `
                SELECT ea.*, v.name as volunteer_name, u.username as volunteer_username
                FROM event_attendance ea
                JOIN volunteers v ON v.id = ea.volunteer_id
                JOIN users u ON u.id = v.user_id
                WHERE ea.id = $1
        `

        var attendance models.EventAttendance
        err := r.db.QueryRowx(query, id).StructScan(&attendance)
        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, nil
                }
                return nil, fmt.Errorf("failed to get attendance by ID: %w", err)
        }

        // Проверяем, есть ли отзыв от организации для этого волонтера и мероприятия
        hasReview, err := r.hasReviewForVolunteer(attendance.ChronologyID, attendance.VolunteerID)
        if err != nil {
                log.Printf("Error checking if volunteer has review: %v", err)
        } else {
                attendance.HasReview = hasReview
        }

        return &attendance, nil
}

// GetAttendancesByChronologyID получает записи о посещении мероприятия по ID хронологии
// GetAttendancesByChronologyID gets attendance records by chronology ID
func (r *PostgresChronologyRepository) GetAttendancesByChronologyID(chronologyID int64) ([]models.EventAttendance, error) {
        query := `
                SELECT 
                    ea.id, 
                    ea.chronology_id,
                    ea.volunteer_id,
                    ea.attended,
                    ea.attendance_confirmed_at,
                    ea.notes,
                    ea.created,
                    ea.updated,
                    CONCAT(v.first_name, ' ', v.last_name) as volunteer_name, 
                    u.username as volunteer_username
                FROM event_attendance ea
                JOIN volunteers v ON v.id = ea.volunteer_id
                JOIN users u ON u.id = v.user_id
                WHERE ea.chronology_id = $1
                ORDER BY v.first_name, v.last_name
        `

        rows, err := r.db.Query(query, chronologyID)
        if err != nil {
                return nil, fmt.Errorf("failed to get attendances by chronology ID: %w", err)
        }
        defer rows.Close()

        var attendances []models.EventAttendance
        for rows.Next() {
                var (
                    attendance models.EventAttendance
                    updatedNull sql.NullTime
                    confirmedAtNull sql.NullTime
                    notesNull sql.NullString
                )
                
                err := rows.Scan(
                    &attendance.ID,
                    &attendance.ChronologyID,
                    &attendance.VolunteerID,
                    &attendance.Attended,
                    &confirmedAtNull,
                    &notesNull,
                    &attendance.Created,
                    &updatedNull,
                    &attendance.VolunteerName,
                    &attendance.VolunteerUsername,
                )
                
                if err != nil {
                    return nil, fmt.Errorf("failed to scan attendance: %w", err)
                }
                
                // Handle null values
                if updatedNull.Valid {
                    attendance.Updated = updatedNull.Time
                }
                if confirmedAtNull.Valid {
                    attendance.AttendanceConfirmedAt = confirmedAtNull.Time
                }
                if notesNull.Valid {
                    attendance.Notes = notesNull.String
                }

                // Проверяем, есть ли отзыв от организации для этого волонтера и мероприятия
                hasReview, err := r.hasReviewForVolunteer(chronologyID, attendance.VolunteerID)
                if err != nil {
                        log.Printf("Error checking if volunteer has review: %v", err)
                } else {
                        attendance.HasReview = hasReview
                }

                attendances = append(attendances, attendance)
        }

        if err = rows.Err(); err != nil {
                return nil, fmt.Errorf("error iterating attendance rows: %w", err)
        }

        return attendances, nil
}

// GetAttendanceByChronologyAndVolunteer получает запись о посещении по ID хронологии и ID волонтера
// GetAttendanceByChronologyAndVolunteer gets an attendance record by chronology ID and volunteer ID
func (r *PostgresChronologyRepository) GetAttendanceByChronologyAndVolunteer(chronologyID, volunteerID int64) (*models.EventAttendance, error) {
        query := `
                SELECT ea.*, v.name as volunteer_name, u.username as volunteer_username
                FROM event_attendance ea
                JOIN volunteers v ON v.id = ea.volunteer_id
                JOIN users u ON u.id = v.user_id
                WHERE ea.chronology_id = $1 AND ea.volunteer_id = $2
        `

        var attendance models.EventAttendance
        err := r.db.QueryRowx(query, chronologyID, volunteerID).StructScan(&attendance)
        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, nil
                }
                return nil, fmt.Errorf("failed to get attendance by chronology and volunteer IDs: %w", err)
        }

        // Проверяем, есть ли отзыв от организации для этого волонтера и мероприятия
        hasReview, err := r.hasReviewForVolunteer(chronologyID, volunteerID)
        if err != nil {
                log.Printf("Error checking if volunteer has review: %v", err)
        } else {
                attendance.HasReview = hasReview
        }

        return &attendance, nil
}

// DeleteAttendance удаляет запись о посещении мероприятия
// DeleteAttendance deletes an attendance record
func (r *PostgresChronologyRepository) DeleteAttendance(id int64) error {
        query := `DELETE FROM event_attendance WHERE id = $1`
        _, err := r.db.Exec(query, id)
        if err != nil {
                return fmt.Errorf("failed to delete attendance: %w", err)
        }
        return nil
}

// DeleteAttendancesByChronologyID удаляет все записи о посещении для данной хронологии
// DeleteAttendancesByChronologyID deletes all attendance records for a chronology
func (r *PostgresChronologyRepository) DeleteAttendancesByChronologyID(chronologyID int64) error {
        query := `DELETE FROM event_attendance WHERE chronology_id = $1`
        _, err := r.db.Exec(query, chronologyID)
        if err != nil {
                return fmt.Errorf("failed to delete attendances for chronology ID %d: %w", chronologyID, err)
        }
        return nil
}

// BulkUpsertAttendances массово обновляет/добавляет записи о посещении для заданного ID хронологии
// BulkUpsertAttendances performs bulk upsert of attendance records for a given chronology ID
func (r *PostgresChronologyRepository) BulkUpsertAttendances(chronologyID int64, volunteerIDs []int64) error {
        tx, err := r.db.Beginx()
        if err != nil {
                return fmt.Errorf("failed to begin transaction: %w", err)
        }
        defer func() {
                if err != nil {
                        _ = tx.Rollback()
                }
        }()

        // Сначала отмечаем всех как не присутствовавших
        _, err = tx.Exec(`
                UPDATE event_attendance
                SET attended = false, updated = $1
                WHERE chronology_id = $2
        `, time.Now(), chronologyID)
        if err != nil {
                return fmt.Errorf("failed to reset attendances: %w", err)
        }

        // Если список пустой, то все волонтеры уже отмечены как отсутствующие выше
        if len(volunteerIDs) == 0 {
                log.Printf("Нет отмеченных волонтеров для хронологии %d", chronologyID)
                // Просто коммитим транзакцию, так как обновление "отсутствия" уже выполнено
                if err = tx.Commit(); err != nil {
                        return fmt.Errorf("failed to commit transaction: %w", err)
                }
                return nil
        }

        // Затем отмечаем выбранных волонтеров как присутствовавших
        for _, volunteerID := range volunteerIDs {
                // Проверяем, существует ли уже запись
                var exists bool
                err = tx.QueryRow(`
                        SELECT EXISTS(
                                SELECT 1 FROM event_attendance 
                                WHERE chronology_id = $1 AND volunteer_id = $2
                        )
                `, chronologyID, volunteerID).Scan(&exists)
                if err != nil {
                        return fmt.Errorf("failed to check attendance existence: %w", err)
                }

                if exists {
                        // Обновляем существующую запись
                        _, err = tx.Exec(`
                                UPDATE event_attendance
                                SET attended = true, updated = $1, attendance_confirmed_at = $1
                                WHERE chronology_id = $2 AND volunteer_id = $3
                        `, time.Now(), chronologyID, volunteerID)
                        if err != nil {
                                return fmt.Errorf("failed to update attendance: %w", err)
                        }
                        log.Printf("Обновлена запись о присутствии волонтера %d в хронологии %d", volunteerID, chronologyID)
                } else {
                        // Создаем новую запись
                        _, err = tx.Exec(`
                                INSERT INTO event_attendance (
                                        chronology_id, volunteer_id, attended, attendance_confirmed_at, created
                                ) VALUES (
                                        $1, $2, true, $3, $3
                                )
                        `, chronologyID, volunteerID, time.Now())
                        if err != nil {
                                return fmt.Errorf("failed to create attendance: %w", err)
                        }
                        log.Printf("Создана новая запись о присутствии волонтера %d в хронологии %d", volunteerID, chronologyID)
                }
        }

        // Commit транзакции
        if err = tx.Commit(); err != nil {
                return fmt.Errorf("failed to commit transaction: %w", err)
        }

        return nil
}

// CreateVolunteerReview создает новый отзыв об волонтере
// CreateVolunteerReview creates a new review for a volunteer
func (r *PostgresChronologyRepository) CreateVolunteerReview(organizationID, volunteerID, eventID int64, rating int, comment string) (int64, error) {
        query := `
                INSERT INTO volunteer_reviews (
                        organization_id, volunteer_id, event_id, rating, comment, created
                ) VALUES (
                        $1, $2, $3, $4, $5, $6
                ) RETURNING id
        `

        var id int64
        err := r.db.QueryRow(
                query,
                organizationID,
                volunteerID,
                eventID,
                rating,
                comment,
                time.Now(),
        ).Scan(&id)

        if err != nil {
                return 0, fmt.Errorf("failed to create volunteer review: %w", err)
        }

        return id, nil
}

// GetVolunteerReviewsByVolunteerID получает отзывы об волонтере по ID волонтера
// GetVolunteerReviewsByVolunteerID gets reviews for a volunteer by volunteer ID
func (r *PostgresChronologyRepository) GetVolunteerReviewsByVolunteerID(volunteerID int64) ([]models.VolunteerReview, error) {
        query := `
                SELECT vr.*, o.name as organization_name, e.title as event_title
                FROM volunteer_reviews vr
                JOIN organizations o ON o.id = vr.organization_id
                LEFT JOIN event_requests e ON e.id = vr.event_id
                WHERE vr.volunteer_id = $1
                ORDER BY vr.created DESC
        `

        rows, err := r.db.Queryx(query, volunteerID)
        if err != nil {
                return nil, fmt.Errorf("failed to get volunteer reviews: %w", err)
        }
        defer rows.Close()

        var reviews []models.VolunteerReview
        for rows.Next() {
                var review models.VolunteerReview
                if err := rows.StructScan(&review); err != nil {
                        return nil, fmt.Errorf("failed to scan volunteer review: %w", err)
                }
                reviews = append(reviews, review)
        }

        if err = rows.Err(); err != nil {
                return nil, fmt.Errorf("error iterating volunteer review rows: %w", err)
        }

        return reviews, nil
}

// GetVolunteerReviewByEventAndVolunteer получает отзыв об волонтере по ID мероприятия и ID волонтера
// GetVolunteerReviewByEventAndVolunteer gets a review for a volunteer by event ID and volunteer ID
func (r *PostgresChronologyRepository) GetVolunteerReviewByEventAndVolunteer(eventID, volunteerID int64) (*models.VolunteerReview, error) {
        query := `
                SELECT vr.*, o.name as organization_name, e.title as event_title
                FROM volunteer_reviews vr
                JOIN organizations o ON o.id = vr.organization_id
                LEFT JOIN event_requests e ON e.id = vr.event_id
                WHERE vr.event_id = $1 AND vr.volunteer_id = $2
                LIMIT 1
        `

        var review models.VolunteerReview
        err := r.db.QueryRowx(query, eventID, volunteerID).StructScan(&review)
        if err != nil {
                if err == sql.ErrNoRows {
                        return nil, nil
                }
                return nil, fmt.Errorf("failed to get volunteer review: %w", err)
        }

        return &review, nil
}

// Эта функция реализована выше
// This function is implemented above