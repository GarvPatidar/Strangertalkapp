package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"stranger-talk/internal/models"
	"stranger-talk/internal/repository"
	"stranger-talk/internal/rooms"
)

type SocialHandler struct {
	repo        repository.Repository
	roomManager *rooms.RoomManager
	// We can pass a callback or room manager to break connection if they are currently matched
	disconnectUser func(userID string)
}

func NewSocialHandler(repo repository.Repository, rm *rooms.RoomManager, disconnectFunc func(string)) *SocialHandler {
	return &SocialHandler{
		repo:           repo,
		roomManager:    rm,
		disconnectUser: disconnectFunc,
	}
}

type ReportRequest struct {
	ReportedID string `json:"reported_id" binding:"required"`
	Reason     string `json:"reason" binding:"required"`
}

func (h *SocialHandler) ReportUser(c *gin.Context) {
	reporterID := c.MustGet("userID").(string)

	var req ReportRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if reporterID == req.ReportedID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "you cannot report yourself"})
		return
	}

	report := &models.Report{
		ReporterID: reporterID,
		ReportedID: req.ReportedID,
		Reason:     req.Reason,
		CreatedAt:  time.Now(),
	}

	if err := h.repo.CreateReport(c.Request.Context(), report); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save report"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "user reported successfully"})
}

type BlockRequest struct {
	BlockedID string `json:"blocked_id" binding:"required"`
}

func (h *SocialHandler) BlockUser(c *gin.Context) {
	blockerID := c.MustGet("userID").(string)

	var req BlockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if blockerID == req.BlockedID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "you cannot block yourself"})
		return
	}

	block := &models.Block{
		BlockerID: blockerID,
		BlockedID: req.BlockedID,
		CreatedAt: time.Now(),
	}

	if err := h.repo.CreateBlock(c.Request.Context(), block); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save block"})
		return
	}

	// If blocker is currently matched with blocked user, disconnect the room
	if room, exists := h.roomManager.GetUserRoom(blockerID); exists {
		if room.UserAID == req.BlockedID || room.UserBID == req.BlockedID {
			// Trigger disconnection cleanup
			if h.disconnectUser != nil {
				h.disconnectUser(blockerID)
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "user blocked successfully"})
}
