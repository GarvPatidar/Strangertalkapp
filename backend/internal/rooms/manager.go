package rooms

import (
	"errors"
	"sync"
	"time"
	"stranger-talk/internal/models"
)

type RoomManager struct {
	mu        sync.RWMutex
	rooms     map[string]*models.Room
	userRooms map[string]string // userID -> roomID
}

func NewRoomManager() *RoomManager {
	return &RoomManager{
		rooms:     make(map[string]*models.Room),
		userRooms: make(map[string]string),
	}
}

func (rm *RoomManager) CreateRoom(roomID, userA, userB string) (*models.Room, error) {
	rm.mu.Lock()
	defer rm.mu.Unlock()

	// If either user is already in a room, error or clean it up
	if oldRoomID, exists := rm.userRooms[userA]; exists {
		rm.removeRoomInternal(oldRoomID)
	}
	if oldRoomID, exists := rm.userRooms[userB]; exists {
		rm.removeRoomInternal(oldRoomID)
	}

	room := &models.Room{
		ID:        roomID,
		UserAID:   userA,
		UserBID:   userB,
		CreatedAt: time.Now(),
	}

	rm.rooms[roomID] = room
	rm.userRooms[userA] = roomID
	rm.userRooms[userB] = roomID

	return room, nil
}

func (rm *RoomManager) GetRoom(roomID string) (*models.Room, bool) {
	rm.mu.RLock()
	defer rm.mu.RUnlock()

	room, exists := rm.rooms[roomID]
	return room, exists
}

func (rm *RoomManager) GetUserRoom(userID string) (*models.Room, bool) {
	rm.mu.RLock()
	defer rm.mu.RUnlock()

	roomID, exists := rm.userRooms[userID]
	if !exists {
		return nil, false
	}
	room, exists := rm.rooms[roomID]
	return room, exists
}

func (rm *RoomManager) RemoveRoom(roomID string) (*models.Room, error) {
	rm.mu.Lock()
	defer rm.mu.Unlock()

	room, exists := rm.rooms[roomID]
	if !exists {
		return nil, errors.New("room not found")
	}

	rm.removeRoomInternal(roomID)
	return room, nil
}

func (rm *RoomManager) removeRoomInternal(roomID string) {
	if room, exists := rm.rooms[roomID]; exists {
		delete(rm.userRooms, room.UserAID)
		delete(rm.userRooms, room.UserBID)
		delete(rm.rooms, roomID)
	}
}
