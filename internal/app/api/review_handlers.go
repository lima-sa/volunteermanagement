package api

import (
        "database/sql"
        "encoding/json"
        "fmt"
        "log"
        "net/http"
        "strconv"

        "github.com/gorilla/mux"
        "volunteermanagement/internal/app/models"
)

// safeGetUserIDFromContext безопасно извлекает userID из контекста запроса
// поддерживает как int64, так и string типы
func safeGetUserIDFromContext(r *http.Request) (int64, error) {
        userIDValue := r.Context().Value("userID")
        
        switch v := userIDValue.(type) {
        case int64:
                return v, nil
        case string:
                return strconv.ParseInt(v, 10, 64)
        default:
                log.Printf("Unexpected type for userID: %T", userIDValue)
                return 0, fmt.Errorf("неверный формат ID пользователя")
        }
}

// ========== Обработчики отзывов волонтеров об организациях ==========

// handleVolunteerGetWrittenReviews возвращает все отзывы, написанные волонтером
// handleVolunteerGetWrittenReviews returns all reviews written by a volunteer
func (a *API) handleVolunteerGetWrittenReviews(w http.ResponseWriter, r *http.Request) {
        // Получаем ID волонтера из контекста, установленного в middleware
        userID, err := safeGetUserIDFromContext(r)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Не удалось определить ID пользователя")
                return
        }

        // Получаем дополнительную информацию о волонтере
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting volunteer: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию о волонтере")
                return
        }

        // Получаем все отзывы, написанные этим волонтером
        reviews, err := a.storage.OrganizationReview.GetOrganizationReviewsByVolunteerID(volunteer.ID)
        if err != nil {
                log.Printf("Error getting volunteer reviews: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы")
                return
        }

        // Убедимся, что мы всегда возвращаем массив, даже если он пустой
        if reviews == nil {
                reviews = []models.OrganizationReview{}
        }
        
        log.Printf("Returning %d written reviews for volunteer ID %d", len(reviews), volunteer.ID)
        respondWithJSON(w, http.StatusOK, reviews)
}

// handleVolunteerCreateReview обрабатывает создание нового отзыва волонтером
// handleVolunteerCreateReview handles creating a new review by a volunteer
func (a *API) handleVolunteerCreateReview(w http.ResponseWriter, r *http.Request) {
        // Получаем ID волонтера из контекста, установленного в middleware
        userID, err := safeGetUserIDFromContext(r)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Не удалось определить ID пользователя")
                return
        }

        // Получаем дополнительную информацию о волонтере
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting volunteer: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию о волонтере")
                return
        }

        // Декодируем запрос
        var reviewRequest models.OrganizationReviewRequest
        if err := json.NewDecoder(r.Body).Decode(&reviewRequest); err != nil {
                log.Printf("Error decoding review request: %v", err)
                respondWithError(w, http.StatusBadRequest, "Неверный формат запроса")
                return
        }

        // Проверяем, участвовал ли волонтер в мероприятии, если указан ID мероприятия
        var eventID int64 = 0
        if reviewRequest.EventID > 0 {
                eventID = int64(reviewRequest.EventID)
                
                // Проверяем, существует ли мероприятие
                event, err := a.storage.EventRequest.GetByID(eventID)
                if err != nil {
                        if err == sql.ErrNoRows {
                                respondWithError(w, http.StatusNotFound, "Мероприятие не найдено")
                        } else {
                                log.Printf("Error checking event: %v", err)
                                respondWithError(w, http.StatusInternalServerError, "Ошибка при проверке мероприятия")
                        }
                        return
                }

                // Проверяем, принадлежит ли мероприятие указанной организации
                if event.OrganizationID != int64(reviewRequest.OrganizationID) {
                        respondWithError(w, http.StatusBadRequest, "Мероприятие не принадлежит указанной организации")
                        return
                }

                // Проверяем, участвовал ли волонтер в этом мероприятии
                participated, err := a.storage.EventParticipant.CheckVolunteerParticipation(volunteer.ID, eventID)
                if err != nil {
                        log.Printf("Error checking volunteer participation: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Ошибка при проверке участия в мероприятии")
                        return
                }

                if !participated {
                        respondWithError(w, http.StatusForbidden, "Вы не участвовали в этом мероприятии")
                        return
                }
        } else {
                // Проверяем, взаимодействовал ли волонтер с этой организацией
                hasInteraction, err := a.storage.Application.CheckVolunteerOrganizationInteraction(volunteer.ID, int64(reviewRequest.OrganizationID))
                if err != nil {
                        log.Printf("Error checking volunteer-organization interaction: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Ошибка при проверке взаимодействия с организацией")
                        return
                }

                if !hasInteraction {
                        respondWithError(w, http.StatusForbidden, "У вас нет взаимодействий с этой организацией")
                        return
                }
        }

        // Проверяем, не оставлял ли волонтер уже отзыв об этой организации/мероприятии
        hasReviewed, err := a.storage.OrganizationReview.HasVolunteerReviewedOrganizationEvent(
                volunteer.ID, int64(reviewRequest.OrganizationID), eventID)
        if err != nil {
                log.Printf("Error checking existing review: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Ошибка при проверке существующего отзыва")
                return
        }

        if hasReviewed {
                respondWithError(w, http.StatusConflict, "Вы уже оставили отзыв об этой организации/мероприятии")
                return
        }

        // Проверяем рейтинг (должен быть от 1 до 5)
        if reviewRequest.Rating < 1 || reviewRequest.Rating > 5 {
                respondWithError(w, http.StatusBadRequest, "Рейтинг должен быть от 1 до 5")
                return
        }

        // Создаем отзыв
        reviewID, err := a.storage.OrganizationReview.CreateOrganizationReview(
                volunteer.ID,
                int64(reviewRequest.OrganizationID),
                eventID,
                reviewRequest.Rating,
                reviewRequest.Comment,
        )
        if err != nil {
                log.Printf("Error creating review: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось создать отзыв")
                return
        }

        // Получаем созданный отзыв
        review, err := a.storage.OrganizationReview.GetOrganizationReviewByID(reviewID)
        if err != nil {
                log.Printf("Error getting created review: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Отзыв создан, но не удалось получить его данные")
                return
        }

        respondWithJSON(w, http.StatusCreated, review)
}

// handleVolunteerUpdateReview обрабатывает обновление отзыва волонтером
// handleVolunteerUpdateReview handles updating a review by a volunteer
func (a *API) handleVolunteerUpdateReview(w http.ResponseWriter, r *http.Request) {
        // Получаем ID волонтера из контекста, установленного в middleware
        userID, err := safeGetUserIDFromContext(r)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Не удалось определить ID пользователя")
                return
        }

        // Получаем дополнительную информацию о волонтере
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting volunteer: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию о волонтере")
                return
        }

        // Получаем ID отзыва из URL
        vars := mux.Vars(r)
        reviewIDStr := vars["id"]
        reviewID, err := strconv.ParseInt(reviewIDStr, 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Неверный формат ID отзыва")
                return
        }

        // Декодируем запрос
        var reviewUpdate struct {
                Rating  int    `json:"rating"`
                Comment string `json:"comment"`
        }
        if err := json.NewDecoder(r.Body).Decode(&reviewUpdate); err != nil {
                log.Printf("Error decoding review update: %v", err)
                respondWithError(w, http.StatusBadRequest, "Неверный формат запроса")
                return
        }

        // Проверяем рейтинг (должен быть от 1 до 5)
        if reviewUpdate.Rating < 1 || reviewUpdate.Rating > 5 {
                respondWithError(w, http.StatusBadRequest, "Рейтинг должен быть от 1 до 5")
                return
        }

        // Обновляем отзыв
        err = a.storage.OrganizationReview.UpdateOrganizationReview(
                reviewID,
                volunteer.ID,
                reviewUpdate.Rating,
                reviewUpdate.Comment,
        )
        if err != nil {
                // Обрабатываем ошибку, когда отзыв не найден или не принадлежит волонтеру
                if err.Error() == "organization review not found or not owned by volunteer" {
                        respondWithError(w, http.StatusNotFound, "Отзыв не найден или вы не являетесь его автором")
                } else {
                        log.Printf("Error updating review: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось обновить отзыв")
                }
                return
        }

        // Получаем обновленный отзыв
        review, err := a.storage.OrganizationReview.GetOrganizationReviewByID(reviewID)
        if err != nil {
                log.Printf("Error getting updated review: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Отзыв обновлен, но не удалось получить его данные")
                return
        }

        respondWithJSON(w, http.StatusOK, review)
}

// handleVolunteerDeleteReview обрабатывает удаление отзыва волонтером
// handleVolunteerDeleteReview handles deleting a review by a volunteer
func (a *API) handleVolunteerDeleteReview(w http.ResponseWriter, r *http.Request) {
        // Получаем ID волонтера из контекста, установленного в middleware
        userID, err := safeGetUserIDFromContext(r)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Не удалось определить ID пользователя")
                return
        }

        // Получаем дополнительную информацию о волонтере
        volunteer, err := a.storage.Volunteer.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting volunteer: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию о волонтере")
                return
        }

        // Получаем ID отзыва из URL
        vars := mux.Vars(r)
        reviewIDStr := vars["id"]
        reviewID, err := strconv.ParseInt(reviewIDStr, 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Неверный формат ID отзыва")
                return
        }

        // Удаляем отзыв
        err = a.storage.OrganizationReview.DeleteOrganizationReview(reviewID, volunteer.ID)
        if err != nil {
                // Обрабатываем ошибку, когда отзыв не найден или не принадлежит волонтеру
                if err.Error() == "organization review not found or not owned by volunteer" {
                        respondWithError(w, http.StatusNotFound, "Отзыв не найден или вы не являетесь его автором")
                } else {
                        log.Printf("Error deleting review: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось удалить отзыв")
                }
                return
        }

        // Возвращаем успешный ответ без содержимого
        w.WriteHeader(http.StatusNoContent)
}

// handleGetOrganizationReviews возвращает все отзывы об организации для текущего пользователя
// handleGetOrganizationReviews returns all reviews about organization for current user
func (a *API) handleGetOrganizationReviews(w http.ResponseWriter, r *http.Request) {
        // Получаем ID организации из контекста, установленного в middleware
        userID, err := safeGetUserIDFromContext(r)
        if err != nil {
                respondWithError(w, http.StatusInternalServerError, "Не удалось определить ID пользователя")
                return
        }

        // Получаем дополнительную информацию об организации
        organization, err := a.storage.Organization.GetByUserID(userID)
        if err != nil {
                log.Printf("Error getting organization: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию об организации")
                return
        }

        // Проверяем, получить все отзывы или только по конкретному мероприятию
        eventIDStr := r.URL.Query().Get("eventId")
        var reviews []models.OrganizationReview

        if eventIDStr != "" {
                // Если указан ID мероприятия, получаем отзывы только по этому мероприятию
                eventID, err := strconv.ParseInt(eventIDStr, 10, 64)
                if err != nil {
                        respondWithError(w, http.StatusBadRequest, "Неверный формат ID мероприятия")
                        return
                }

                // Проверяем, что мероприятие принадлежит этой организации
                event, err := a.storage.EventRequest.GetByID(eventID)
                if err != nil {
                        if err == sql.ErrNoRows {
                                respondWithError(w, http.StatusNotFound, "Мероприятие не найдено")
                        } else {
                                log.Printf("Error checking event: %v", err)
                                respondWithError(w, http.StatusInternalServerError, "Ошибка при проверке мероприятия")
                        }
                        return
                }

                if event.OrganizationID != organization.ID {
                        respondWithError(w, http.StatusForbidden, "Мероприятие не принадлежит вашей организации")
                        return
                }

                // Получаем отзывы по мероприятию
                reviews, err = a.storage.OrganizationReview.GetOrganizationReviewsByEventID(eventID)
                if err != nil {
                        log.Printf("Error getting event reviews: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы о мероприятии")
                        return
                }
        } else {
                // Получаем все отзывы об организации
                reviews, err = a.storage.OrganizationReview.GetOrganizationReviewsByOrganizationID(organization.ID)
                if err != nil {
                        log.Printf("Error getting organization reviews: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы об организации")
                        return
                }
        }

        // Собираем статистику отзывов
        var reviewsResponse struct {
                Reviews    []models.OrganizationReview `json:"reviews"`
                AvgRating  float64                     `json:"avgRating"`
                ReviewCount int                        `json:"reviewCount"`
        }

        reviewsResponse.Reviews = reviews
        reviewsResponse.ReviewCount = len(reviews)

        // Вычисляем средний рейтинг
        var totalRating int
        for _, review := range reviews {
                totalRating += review.Rating
        }

        if reviewsResponse.ReviewCount > 0 {
                reviewsResponse.AvgRating = float64(totalRating) / float64(reviewsResponse.ReviewCount)
        }

        respondWithJSON(w, http.StatusOK, reviewsResponse)
}

// handleGetVolunteerReviewsByID возвращает все отзывы о волонтере по ID
// handleGetVolunteerReviewsByID returns all reviews about a volunteer by ID
func (a *API) handleGetVolunteerReviewsByID(w http.ResponseWriter, r *http.Request) {
        // Получаем ID волонтера из URL
        vars := mux.Vars(r)
        volunteerIDStr := vars["id"]
        volunteerID, err := strconv.ParseInt(volunteerIDStr, 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Неверный формат ID волонтера")
                return
        }
        
        log.Printf("Getting reviews for volunteer ID: %d", volunteerID)
        
        // Проверяем, что волонтер существует
        _, err = a.storage.Volunteer.GetByID(volunteerID)
        if err != nil {
                if err == sql.ErrNoRows {
                        respondWithError(w, http.StatusNotFound, "Волонтер не найден")
                } else {
                        log.Printf("Error getting volunteer by ID: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию о волонтере")
                }
                return
        }
        
        // Получаем отзывы об этом волонтере
        reviews, err := a.storage.Review.GetByVolunteerID(volunteerID)
        if err != nil {
                log.Printf("Error getting volunteer reviews: %v", err)
                respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы о волонтере")
                return
        }
        
        // Собираем статистику отзывов
        var reviewsResponse struct {
                Reviews    []*models.VolunteerReview `json:"reviews"`
                AvgRating  float64                   `json:"avgRating"`
                ReviewCount int                      `json:"reviewCount"`
        }
        
        reviewsResponse.Reviews = reviews
        reviewsResponse.ReviewCount = len(reviews)
        
        // Вычисляем средний рейтинг
        var totalRating int
        for _, review := range reviews {
                totalRating += review.Rating
        }
        
        if reviewsResponse.ReviewCount > 0 {
                reviewsResponse.AvgRating = float64(totalRating) / float64(reviewsResponse.ReviewCount)
        }
        
        log.Printf("Found %d reviews for volunteer ID %d", reviewsResponse.ReviewCount, volunteerID)
        respondWithJSON(w, http.StatusOK, reviewsResponse)
}

// handleGetOrganizationReviewsByID возвращает все отзывы об организации по ID
// handleGetOrganizationReviewsByID returns all reviews about organization by ID
func (a *API) handleGetOrganizationReviewsByID(w http.ResponseWriter, r *http.Request) {
        // Получаем ID организации из URL
        vars := mux.Vars(r)
        organizationIDStr := vars["id"]
        organizationID, err := strconv.ParseInt(organizationIDStr, 10, 64)
        if err != nil {
                respondWithError(w, http.StatusBadRequest, "Неверный формат ID организации")
                return
        }
        
        // Проверяем, что организация существует
        // Нам не нужно использовать переменную organization, поэтому используем "_"
        _, err = a.storage.Organization.GetByID(organizationID)
        if err != nil {
                if err == sql.ErrNoRows {
                        respondWithError(w, http.StatusNotFound, "Организация не найдена")
                } else {
                        log.Printf("Error getting organization by ID: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось получить информацию об организации")
                }
                return
        }
        
        // Проверяем, получить все отзывы или только по конкретному мероприятию
        eventIDStr := r.URL.Query().Get("eventId")
        var reviews []models.OrganizationReview

        if eventIDStr != "" {
                // Если указан ID мероприятия, получаем отзывы только по этому мероприятию
                eventID, err := strconv.ParseInt(eventIDStr, 10, 64)
                if err != nil {
                        respondWithError(w, http.StatusBadRequest, "Неверный формат ID мероприятия")
                        return
                }

                // Проверяем, что мероприятие принадлежит этой организации
                event, err := a.storage.EventRequest.GetByID(eventID)
                if err != nil {
                        if err == sql.ErrNoRows {
                                respondWithError(w, http.StatusNotFound, "Мероприятие не найдено")
                        } else {
                                log.Printf("Error checking event: %v", err)
                                respondWithError(w, http.StatusInternalServerError, "Ошибка при проверке мероприятия")
                        }
                        return
                }

                if event.OrganizationID != organizationID {
                        respondWithError(w, http.StatusForbidden, "Мероприятие не принадлежит указанной организации")
                        return
                }

                // Получаем отзывы по мероприятию для указанной организации
                reviews, err = a.storage.OrganizationReview.GetOrganizationReviewsByEventID(eventID)
                if err != nil {
                        log.Printf("Error getting event reviews: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы о мероприятии")
                        return
                }
        } else {
                // Получаем все отзывы об указанной организации
                reviews, err = a.storage.OrganizationReview.GetOrganizationReviewsByOrganizationID(organizationID)
                if err != nil {
                        log.Printf("Error getting organization reviews: %v", err)
                        respondWithError(w, http.StatusInternalServerError, "Не удалось получить отзывы об организации")
                        return
                }
        }

        // Собираем статистику отзывов
        var reviewsResponse struct {
                Reviews    []models.OrganizationReview `json:"reviews"`
                AvgRating  float64                     `json:"avgRating"`
                ReviewCount int                        `json:"reviewCount"`
        }

        reviewsResponse.Reviews = reviews
        reviewsResponse.ReviewCount = len(reviews)

        // Вычисляем средний рейтинг
        var totalRating int
        for _, review := range reviews {
                totalRating += review.Rating
        }

        if reviewsResponse.ReviewCount > 0 {
                reviewsResponse.AvgRating = float64(totalRating) / float64(reviewsResponse.ReviewCount)
        }

        respondWithJSON(w, http.StatusOK, reviewsResponse)
}