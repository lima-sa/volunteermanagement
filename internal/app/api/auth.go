package api

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"strings"

	"github.com/dgrijalva/jwt-go"
)

// contextKey is a custom type for context keys
type contextKey string

// UserInfoKey is the key used to store user information in context
const UserInfoKey = contextKey("userInfo")

// UserInfo contains information about the authenticated user
type UserInfo struct {
	ID       int64
	Username string
	Role     string
}

// authMiddleware is middleware that validates JWT tokens
func (a *API) authMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Check for Authorization header
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			respondWithError(w, http.StatusUnauthorized, "Authorization header required")
			return
		}

		// Extract token string from the Authorization header
		tokenParts := strings.Split(authHeader, " ")
		if len(tokenParts) != 2 || tokenParts[0] != "Bearer" {
			respondWithError(w, http.StatusUnauthorized, "Invalid authorization format")
			return
		}

		tokenString := tokenParts[1]

		// Validate token
		userID, username, role, err := validateJWT(tokenString, a.config.JWT.Secret)
		if err != nil {
			log.Printf("Token validation error: %v", err)
			respondWithError(w, http.StatusUnauthorized, "Invalid token")
			return
		}

		// Store user info in request context
		userInfo := UserInfo{
			ID:       userID,
			Username: username,
			Role:     role,
		}

		ctx := context.WithValue(r.Context(), UserInfoKey, userInfo)
		ctx = context.WithValue(ctx, contextKey("jwtSecret"), a.config.JWT.Secret)

		// Call the next handler with the updated context
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// validateJWT validates a JWT token and returns user information
func validateJWT(tokenString, secret string) (int64, string, string, error) {
	// Parse token
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		// Validate signing method
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(secret), nil
	})

	if err != nil {
		return 0, "", "", err
	}

	// Check if token is valid
	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		// Безопасное преобразование
		var userID int64
		// Проверяем оба возможных ключа - "sub" и "user_id"
		if id, ok := claims["sub"]; ok {
			if idFloat, ok := id.(float64); ok {
				userID = int64(idFloat)
			}
		} else if id, ok := claims["user_id"]; ok {
			if idFloat, ok := id.(float64); ok {
				userID = int64(idFloat)
			}
		}

		// Получение username
		var username string
		if u, ok := claims["username"]; ok {
			if us, ok := u.(string); ok {
				username = us
			}
		}

		// Получение role
		var role string
		if r, ok := claims["role"]; ok {
			if ro, ok := r.(string); ok {
				role = ro
			}
		}

		if userID > 0 && username != "" && role != "" {
			return userID, username, role, nil
		}

		return 0, "", "", fmt.Errorf("недостаточно данных в токене")
	}

	return 0, "", "", fmt.Errorf("invalid token")
}

// roleCheckMiddleware checks if the user has the required role
func (a *API) roleCheckMiddleware(requiredRoles []string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userInfo, ok := r.Context().Value(UserInfoKey).(UserInfo)
			if !ok {
				respondWithError(w, http.StatusUnauthorized, "User information not found")
				return
			}

			// Check if user has one of the required roles
			hasRole := false
			for _, role := range requiredRoles {
				if userInfo.Role == role {
					hasRole = true
					break
				}
			}

			if !hasRole {
				respondWithError(w, http.StatusForbidden, "Insufficient permissions")
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}
