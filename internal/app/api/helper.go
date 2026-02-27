package api

import (
        "context"
        "encoding/json"
        "fmt"
        "net/http"
        "strconv"
        "time"

        "github.com/dgrijalva/jwt-go"
)

// Error response structure
type ErrorResponse struct {
        Error string `json:"error"`
}

// respondWithError is a helper function to respond with an error
func respondWithError(w http.ResponseWriter, code int, message string) {
        respondWithJSON(w, code, ErrorResponse{Error: message})
}

// respondWithJSON is a helper function to respond with JSON
func respondWithJSON(w http.ResponseWriter, code int, payload interface{}) {
        response, err := json.Marshal(payload)
        if err != nil {
                w.WriteHeader(http.StatusInternalServerError)
                w.Write([]byte(`{"error": "Failed to marshal JSON response"}`))
                return
        }

        w.Header().Set("Content-Type", "application/json")
        w.WriteHeader(code)
        w.Write(response)
}

// Claims represents the JWT claims
type Claims struct {
        UserID   int64  `json:"user_id"`
        Username string `json:"username"`
        Role     string `json:"role"`
        jwt.StandardClaims
}

// generateJWT generates a new JWT token
func generateJWT(userID int64, username, role, secret string, expirationHours int) (string, error) {
        expirationTime := time.Now().Add(time.Duration(expirationHours) * time.Hour)
        claims := &Claims{
                UserID:   userID,
                Username: username,
                Role:     role,
                StandardClaims: jwt.StandardClaims{
                        ExpiresAt: expirationTime.Unix(),
                        IssuedAt:  time.Now().Unix(),
                },
        }

        token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
        tokenString, err := token.SignedString([]byte(secret))
        if err != nil {
                return "", err
        }

        return tokenString, nil
}

// getUserIDFromRequest extracts the user ID from the request context
func getUserIDFromRequest(r *http.Request) int64 {
        userIDValue := r.Context().Value("userID")
        if userIDValue == nil {
                fmt.Printf("Ошибка: ID пользователя не найден в контексте\n")
                return 0
        }

        userIDStr, ok := userIDValue.(string)
        if !ok {
                fmt.Printf("Ошибка: ID пользователя не является строкой\n")
                return 0
        }

        userID, err := strconv.ParseInt(userIDStr, 10, 64)
        if err != nil {
                fmt.Printf("Ошибка при конвертации ID пользователя (%s): %v\n", userIDStr, err)
                return 0
        }

        return userID
}

// getUserRoleFromRequest extracts the user role from the request context
func getUserRoleFromRequest(r *http.Request) string {
        roleValue := r.Context().Value("role")
        if roleValue == nil {
                return ""
        }

        role, ok := roleValue.(string)
        if !ok {
                return ""
        }

        return role
}

// getUserInfoFromRequest получает ID пользователя, имя пользователя и роль из контекста запроса
func getUserInfoFromRequest(r *http.Request) (int64, string, string) {
        userID := getUserIDFromRequest(r)
        
        usernameValue := r.Context().Value("username")
        usernameStr := ""
        if usernameValue != nil {
                username, ok := usernameValue.(string)
                if ok {
                        usernameStr = username
                }
        }
        
        roleStr := getUserRoleFromRequest(r)
        
        return userID, usernameStr, roleStr
}

// parseJWT parses a JWT token
func parseJWT(tokenString, secret string) (*Claims, error) {
        claims := &Claims{}
        token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
                if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
                        return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
                }
                return []byte(secret), nil
        })

        if err != nil {
                return nil, err
        }

        if !token.Valid {
                return nil, fmt.Errorf("invalid token")
        }

        return claims, nil
}

// createUserContext creates a new context with user information
func createUserContext(ctx context.Context, userID int64, role string) context.Context {
        ctx = context.WithValue(ctx, "userID", fmt.Sprintf("%d", userID))
        ctx = context.WithValue(ctx, "role", role)
        return ctx
}

// getUserInfoFromContext extracts user information from the request context
func getUserInfoFromContext(r *http.Request) (int64, string, string, error) {
        // Get user ID
        userIDValue := r.Context().Value("userID")
        if userIDValue == nil {
                return 0, "", "", fmt.Errorf("user ID not found in context")
        }

        userIDStr, ok := userIDValue.(string)
        if !ok {
                return 0, "", "", fmt.Errorf("user ID is not a string")
        }

        userID, err := strconv.ParseInt(userIDStr, 10, 64)
        if err != nil {
                return 0, "", "", fmt.Errorf("failed to parse user ID: %v", err)
        }

        // Get role
        roleValue := r.Context().Value("role")
        if roleValue == nil {
                return userID, "", "", fmt.Errorf("role not found in context")
        }

        role, ok := roleValue.(string)
        if !ok {
                return userID, "", "", fmt.Errorf("role is not a string")
        }

        // Get username - in this context we don't have username stored
        // This could be enhanced in the future if needed
        username := ""

        return userID, username, role, nil
}
