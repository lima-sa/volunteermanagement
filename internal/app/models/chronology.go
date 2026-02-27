package models

import (
        "time"
)

// EventChronology представляет фактические даты и время проведения мероприятия
// EventChronology represents the actual dates and times of an event
type EventChronology struct {
        ID                  int64     `json:"id" db:"id"`
        EventID             int64     `json:"eventId" db:"event_id"`
        ActualStartDate     time.Time `json:"actualStartDate" db:"actual_start_date"`
        ActualEndDate       time.Time `json:"actualEndDate" db:"actual_end_date"`
        ActualStartTime     string    `json:"actualStartTime" db:"actual_start_time"`
        ActualEndTime       string    `json:"actualEndTime" db:"actual_end_time"`
        ActualVolunteersCount int     `json:"actualVolunteersCount" db:"actual_volunteers_count"`
        Status              string    `json:"status" db:"status"`
        Notes               string    `json:"notes" db:"notes"`
        Created             time.Time `json:"created" db:"created"`
        Updated             time.Time `json:"updated,omitempty" db:"updated"`
        CreatedBy           int64     `json:"createdBy" db:"created_by"`

        // Вычисляемые поля
        // Computed fields
        EventTitle          string    `json:"eventTitle,omitempty" db:"event_title"`
        OrganizationName    string    `json:"organizationName,omitempty" db:"organization_name"`
        Attendances         []EventAttendance `json:"attendances,omitempty" db:"-"`
}

// EventAttendanceRequest представляет запрос на добавление/обновление посещаемости
// EventAttendanceRequest represents a request to add/update attendance
type EventAttendanceRequest struct {
        VolunteerIDs []int64  `json:"volunteerIds"` // ID волонтеров, которые присутствовали
        Notes        string `json:"notes,omitempty"`
}

// EventChronologyRequest представляет запрос на создание/обновление хронологии
// EventChronologyRequest represents a request to create/update chronology
type EventChronologyRequest struct {
        EventID             int       `json:"eventId"`
        ActualStartDate     string    `json:"actualStartDate"`
        ActualEndDate       string    `json:"actualEndDate"`
        ActualStartTime     string    `json:"actualStartTime"`
        ActualEndTime       string    `json:"actualEndTime"`
        ActualVolunteersCount int     `json:"actualVolunteersCount"`
        Status              string    `json:"status"`
        Notes               string    `json:"notes,omitempty"`
        Attendances         []int     `json:"attendances,omitempty"` // Список ID волонтеров, которые присутствовали
}

// EventAttendance представляет информацию о посещении мероприятия волонтером
// EventAttendance represents information about a volunteer's attendance at an event
type EventAttendance struct {
        ID                  int64     `json:"id" db:"id"`
        ChronologyID        int64     `json:"chronologyId" db:"chronology_id"`
        VolunteerID         int64     `json:"volunteerId" db:"volunteer_id"`
        Attended            bool      `json:"attended" db:"attended"`
        AttendanceConfirmedAt time.Time `json:"attendanceConfirmedAt,omitempty" db:"attendance_confirmed_at"`
        Notes               string    `json:"notes,omitempty" db:"notes"`
        Created             time.Time `json:"created" db:"created"`
        Updated             time.Time `json:"updated,omitempty" db:"updated"`

        // Вычисляемые поля
        // Computed fields
        VolunteerName       string    `json:"volunteerName,omitempty" db:"-"`
        VolunteerUsername   string    `json:"volunteerUsername,omitempty" db:"-"`
        HasReview           bool      `json:"hasReview,omitempty" db:"-"`
}

// VolunteerReviewRequest представляет запрос на создание отзыва о волонтере
// VolunteerReviewRequest represents a request to create a review for a volunteer
type VolunteerReviewRequest struct {
        VolunteerID int    `json:"volunteerId"`
        EventID     int    `json:"eventId"`
        Rating      int    `json:"rating"`
        Comment     string `json:"comment"`
}