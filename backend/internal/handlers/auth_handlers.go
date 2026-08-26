package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"stranger-talk/internal/models"
	"stranger-talk/internal/repository"
)

type AuthHandler struct {
	repo repository.Repository
}

func NewAuthHandler(repo repository.Repository) *AuthHandler {
	return &AuthHandler{repo: repo}
}

type CreateSessionRequest struct {
	Nickname string `json:"nickname" binding:"required,min=2,max=30"`
}

func (h *AuthHandler) CreateSession(c *gin.Context) {
	var req CreateSessionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nickname is required (between 2 and 30 characters)"})
		return
	}

	user, err := h.repo.CreateUser(c.Request.Context(), req.Nickname)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create anonymous user"})
		return
	}

	tokenBytes := make([]byte, 32)
	if _, err := rand.Read(tokenBytes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate session token"})
		return
	}
	token := hex.EncodeToString(tokenBytes)

	// Session is valid for 24 hours
	expiresAt := time.Now().Add(24 * time.Hour)

	session := &models.Session{
		Token:     token,
		UserID:    user.ID,
		ExpiresAt: expiresAt,
	}

	if err := h.repo.CreateSession(c.Request.Context(), session); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save session"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token":      token,
		"user_id":    user.ID,
		"expires_at": expiresAt,
	})
}

func HealthCheck(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "healthy", "timestamp": time.Now()})
}
