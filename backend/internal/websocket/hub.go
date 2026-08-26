package websocket

import (
	"context"
	"encoding/json"
	"log"
	"sync"
	"time"

	"stranger-talk/internal/matchmaking"
	"stranger-talk/internal/repository"
	"stranger-talk/internal/rooms"
)

type Hub struct {
	mu           sync.RWMutex
	clients      map[string]*Client // userID -> Client
	register     chan *Client
	unregister   chan *Client
	matchmaker   matchmaking.Matchmaker
	roomManager  *rooms.RoomManager
	repo         repository.Repository
	ctx          context.Context
	cancel       context.CancelFunc
}

func NewHub(matchmaker matchmaking.Matchmaker, roomManager *rooms.RoomManager, repo repository.Repository) *Hub {
	ctx, cancel := context.WithCancel(context.Background())
	return &Hub{
		clients:     make(map[string]*Client),
		register:    make(chan *Client),
		unregister:  make(chan *Client),
		matchmaker:  matchmaker,
		roomManager: roomManager,
		repo:        repo,
		ctx:         ctx,
		cancel:      cancel,
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			// Clean up previous client connection if any
			if oldClient, ok := h.clients[client.userID]; ok {
				oldClient.Close()
			}
			h.clients[client.userID] = client
			h.mu.Unlock()

			// Start listening for match notifications
			go h.listenForMatches(client)

		case client := <-h.unregister:
			h.mu.Lock()
			if currClient, ok := h.clients[client.userID]; ok && currClient == client {
				delete(h.clients, client.userID)
				// Clean up matchmaking queue
				go h.matchmaker.LeaveQueue(h.ctx, client.userID)
				// Clean up active rooms
				h.HandleUserDisconnect(client.userID)
			}
			h.mu.Unlock()
		}
	}
}

func (h *Hub) HandleUserDisconnect(userID string) {
	if room, exists := h.roomManager.GetUserRoom(userID); exists {
		peerID := room.UserAID
		if userID == room.UserAID {
			peerID = room.UserBID
		}

		h.roomManager.RemoveRoom(room.ID)

		// Notify the peer that the stranger has left
		h.mu.RLock()
		peerClient, active := h.clients[peerID]
		h.mu.RUnlock()

		if active {
			payload, _ := json.Marshal(WSMessage{
				Type: "stranger_left",
			})
			peerClient.Send(payload)
		}
	}
}

func (h *Hub) listenForMatches(client *Client) {
	ch, err := h.matchmaker.GetMatchChannel(h.ctx, client.userID)
	if err != nil {
		log.Printf("Error getting match channel for user %s: %v", client.userID, err)
		return
	}

	for {
		select {
		case match, ok := <-ch:
			if !ok {
				// Channel closed
				return
			}

			peerUser, err := h.repo.GetUser(h.ctx, match.PeerID)
			peerNickname := "Stranger"
			if err == nil {
				peerNickname = peerUser.Nickname
			}

			// Initialize the room in our room manager
			h.roomManager.CreateRoom(match.RoomID, client.userID, match.PeerID)

			// Notify client
			resp, _ := json.Marshal(WSMessage{
				Type: "match_status",
				Payload: map[string]interface{}{
					"status":        "matched",
					"room_id":       match.RoomID,
					"peer_id":       match.PeerID,
					"peer_nickname": peerNickname,
				},
			})
			client.Send(resp)

		case <-client.done:
			return
		case <-h.ctx.Done():
			return
		}
	}
}

func (h *Hub) BroadcastToRoom(roomID string, msg []byte, senderID string) {
	room, exists := h.roomManager.GetRoom(roomID)
	if !exists {
		return
	}

	h.mu.RLock()
	defer h.mu.RUnlock()

	// Send to sender if needed or only recipient
	recipientID := room.UserAID
	if senderID == room.UserAID {
		recipientID = room.UserBID
	}

	if client, ok := h.clients[recipientID]; ok {
		client.Send(msg)
	}
}

type WSMessage struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

type ChatMessagePayload struct {
	Text      string    `json:"text"`
	SenderID  string    `json:"sender_id"`
	Timestamp time.Time `json:"timestamp"`
}
