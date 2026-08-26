package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"stranger-talk/internal/repository"
)

func AuthMiddleware(repo repository.Repository) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "authorization header is required"})
			c.Abort()
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "authorization header format must be Bearer <token>"})
			c.Abort()
			return
		}

		token := parts[1]
		session, err := repo.GetSession(c.Request.Context(), token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid or expired session token"})
			c.Abort()
			return
		}

		// Inject userID into context
		c.Set("userID", session.UserID)
		c.Set("token", token)
		c.Next()
	}
}
