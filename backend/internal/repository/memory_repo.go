package repository

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"sync"
	"time"
	"stranger-talk/internal/models"
)

type MemoryRepository struct {
	mu       sync.RWMutex
	users    map[string]*models.User
	sessions map[string]*models.Session
	rooms    map[string]*models.Room
	reports  []*models.Report
	blocks   map[string]map[string]bool // blocker_id -> blocked_id -> true
}

func NewMemoryRepository() *MemoryRepository {
	return &MemoryRepository{
		users:    make(map[string]*models.User),
		sessions: make(map[string]*models.Session),
		rooms:    make(map[string]*models.Room),
		reports:  make([]*models.Report, 0),
		blocks:   make(map[string]map[string]bool),
	}
}

func (r *MemoryRepository) CreateUser(ctx context.Context, nickname string) (*models.User, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	bytes := make([]byte, 16)
	if _, err := rand.Read(bytes); err != nil {
		return nil, errors.New("failed to generate user ID")
	}
	id := hex.EncodeToString(bytes)

	u := &models.User{
		ID:        id,
		Nickname:  nickname,
		CreatedAt: time.Now(),
	}
	r.users[id] = u
	return u, nil
}

func (r *MemoryRepository) GetUser(ctx context.Context, id string) (*models.User, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	u, exists := r.users[id]
	if !exists {
		return nil, errors.New("user not found")
	}
	return u, nil
}

func (r *MemoryRepository) CreateSession(ctx context.Context, session *models.Session) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	r.sessions[session.Token] = session
	return nil
}

func (r *MemoryRepository) GetSession(ctx context.Context, token string) (*models.Session, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	session, exists := r.sessions[token]
	if !exists {
		return nil, errors.New("session not found")
	}
	if time.Now().After(session.ExpiresAt) {
		return nil, errors.New("session expired")
	}
	return session, nil
}

func (r *MemoryRepository) DeleteSession(ctx context.Context, token string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	delete(r.sessions, token)
	return nil
}

func (r *MemoryRepository) CreateRoom(ctx context.Context, room *models.Room) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	r.rooms[room.ID] = room
	return nil
}

func (r *MemoryRepository) EndRoom(ctx context.Context, id string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	room, exists := r.rooms[id]
	if !exists {
		return errors.New("room not found")
	}
	now := time.Now()
	room.EndedAt = &now
	return nil
}

func (r *MemoryRepository) CreateReport(ctx context.Context, report *models.Report) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	report.ID = len(r.reports) + 1
	report.CreatedAt = time.Now()
	r.reports = append(r.reports, report)
	return nil
}

func (r *MemoryRepository) CreateBlock(ctx context.Context, block *models.Block) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	if _, exists := r.blocks[block.BlockerID]; !exists {
		r.blocks[block.BlockerID] = make(map[string]bool)
	}
	r.blocks[block.BlockerID][block.BlockedID] = true
	return nil
}

func (r *MemoryRepository) IsBlocked(ctx context.Context, userA, userB string) (bool, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	// Check if userA blocked userB
	if blockedList, exists := r.blocks[userA]; exists {
		if blocked := blockedList[userB]; blocked {
			return true, nil
		}
	}
	return false, nil
}

func (r *MemoryRepository) InitializeSchema(ctx context.Context, schema string) error {
	return nil
}
