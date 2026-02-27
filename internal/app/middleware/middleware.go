package middleware

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/dgrijalva/jwt-go"
)

// Claims represents the JWT claims
type Claims struct {
	UserID   int64  `json:"user_id"`
	Username string `json:"username"`
	Role     string `json:"role"`
	jwt.StandardClaims
}

// CORSMiddleware adds CORS headers to responses
func CORSMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// LoggingMiddleware logs all requests
func LoggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		log.Printf("%s %s %s", r.Method, r.RequestURI, time.Since(start))
	})
}

// JWTMiddleware validates JWT tokens and enforces role-based access
func JWTMiddleware(secret string, requiredRole string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var tokenString string

			// Extract token from Authorization header
			authHeader := r.Header.Get("Authorization")
			if authHeader != "" {
				// Check if the header has the Bearer prefix
				parts := strings.Split(authHeader, " ")
				if len(parts) == 2 && parts[0] == "Bearer" {
					tokenString = parts[1]
				} else {
					respondWithError(w, http.StatusUnauthorized, "Authorization header must be in the format: Bearer {token}")
					return
				}
			} else {
				// Try to get token from cookie
				cookie, err := r.Cookie("token")
				if err != nil {
					respondWithError(w, http.StatusUnauthorized, "Authentication required")
					return
				}
				tokenString = cookie.Value
			}

			// Parse and validate token
			claims := &Claims{}
			token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
				if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
					return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
				}
				return []byte(secret), nil
			})

			if err != nil {
				if err == jwt.ErrSignatureInvalid {
					respondWithError(w, http.StatusUnauthorized, "Invalid token signature")
					return
				}
				respondWithError(w, http.StatusUnauthorized, "Invalid token")
				return
			}

			if !token.Valid {
				respondWithError(w, http.StatusUnauthorized, "Invalid token")
				return
			}

			// Check if user has the required role
			if requiredRole != "" && claims.Role != requiredRole && claims.Role != "admin" {
				respondWithError(w, http.StatusForbidden, "Insufficient permissions")
				return
			}

			// Add user info to context
			ctx := context.WithValue(r.Context(), "userID", fmt.Sprintf("%d", claims.UserID))
			ctx = context.WithValue(ctx, "username", claims.Username)
			ctx = context.WithValue(ctx, "role", claims.Role)

			// Call the next handler with the augmented context
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// Simple error response
func respondWithError(w http.ResponseWriter, code int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	w.Write([]byte(fmt.Sprintf(`{"error":"%s"}`, message)))
}
