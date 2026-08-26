package websocket

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 512 * 1024 // 512KB message size limit
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Configured via Gin middleware CORS, but allow upgrade
	},
}

type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	userID string
	send   chan []byte
	done   chan struct{}
}

func NewClient(hub *Hub, conn *websocket.Conn, userID string) *Client {
	return &Client{
		hub:    hub,
		conn:   conn,
		userID: userID,
		send:   make(chan []byte, 256),
		done:   make(chan struct{}),
	}
}

func (c *Client) Send(msg []byte) {
	select {
	case c.send <- msg:
	default:
		log.Printf("Send channel full for user %s, dropping message", c.userID)
	}
}

func (c *Client) Close() {
	c.conn.Close()
}

func (c *Client) ReadPump() {
	defer func() {
		c.hub.unregister <- c
		close(c.done)
		c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("websocket read error: %v", err)
			}
			break
		}

		var wsMsg WSMessage
		if err := json.Unmarshal(message, &wsMsg); err != nil {
			log.Printf("invalid json message read: %v", err)
			continue
		}

		c.handleWSMessage(wsMsg)
	}
}

func (c *Client) handleWSMessage(msg WSMessage) {
	ctx := context.Background()

	switch msg.Type {
	case "join_queue":
		log.Printf("User %s requested to join matchmaking queue", c.userID)
		// Inform user they are in matchmaking
		resp, _ := json.Marshal(WSMessage{
			Type: "match_status",
			Payload: map[string]interface{}{
				"status": "waiting",
			},
		})
		c.Send(resp)

		if err := c.hub.matchmaker.JoinQueue(ctx, c.userID); err != nil {
			log.Printf("Error joining queue: %v", err)
			errorResp, _ := json.Marshal(WSMessage{
				Type:    "error",
				Payload: "failed to join matchmaking queue",
			})
			c.Send(errorResp)
		}

	case "leave_queue":
		log.Printf("User %s requested to leave matchmaking queue", c.userID)
		if err := c.hub.matchmaker.LeaveQueue(ctx, c.userID); err != nil {
			log.Printf("Error leaving queue: %v", err)
		}
		resp, _ := json.Marshal(WSMessage{
			Type: "match_status",
			Payload: map[string]interface{}{
				"status": "idle",
			},
		})
		c.Send(resp)

	case "send_message":
		room, exists := c.hub.roomManager.GetUserRoom(c.userID)
		if !exists {
			log.Printf("User %s sent a message but is not in any room", c.userID)
			return
		}

		var payload struct {
			Text string `json:"text"`
		}
		payloadBytes, _ := json.Marshal(msg.Payload)
		if err := json.Unmarshal(payloadBytes, &payload); err != nil {
			log.Printf("Failed to parse chat message payload: %v", err)
			return
		}

		chatMsg := WSMessage{
			Type: "chat_message",
			Payload: ChatMessagePayload{
				Text:      payload.Text,
				SenderID:  c.userID,
				Timestamp: time.Now(),
			},
		}
		chatBytes, _ := json.Marshal(chatMsg)

		// Send to recipient
		c.hub.BroadcastToRoom(room.ID, chatBytes, c.userID)

	case "next_stranger":
		log.Printf("User %s requested next stranger", c.userID)
		// 1. Remove current room
		c.hub.HandleUserDisconnect(c.userID)

		// 2. Put user back in matchmaking
		resp, _ := json.Marshal(WSMessage{
			Type: "match_status",
			Payload: map[string]interface{}{
				"status": "waiting",
			},
		})
		c.Send(resp)

		if err := c.hub.matchmaker.JoinQueue(ctx, c.userID); err != nil {
			log.Printf("Error re-joining queue: %v", err)
		}

	case "leave_chat":
		log.Printf("User %s requested leave chat", c.userID)
		c.hub.HandleUserDisconnect(c.userID)
		resp, _ := json.Marshal(WSMessage{
			Type: "match_status",
			Payload: map[string]interface{}{
				"status": "idle",
			},
		})
		c.Send(resp)

	case "rtc_signal":
		room, exists := c.hub.roomManager.GetUserRoom(c.userID)
		if !exists {
			log.Printf("User %s sent RTC signal but is not in any room", c.userID)
			return
		}

		// Forward SDP or ICE candidate to the peer in the same room
		rtcMsg := WSMessage{
			Type:    "rtc_signal",
			Payload: msg.Payload, // Contains data directly
		}
		rtcBytes, _ := json.Marshal(rtcMsg)
		c.hub.BroadcastToRoom(room.ID, rtcBytes, c.userID)
	}
}

func (c *Client) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			// Add queued chat messages to the current websocket message
			n := len(c.send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})
				w.Write(<-c.send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func ServeWs(hub *Hub, c *gin.Context, userID string) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("failed to upgrade websocket connection: %v", err)
		return
	}

	client := NewClient(hub, conn, userID)
	hub.register <- client

	// Let the client know they are successfully connected and authenticated
	welcomeMsg, _ := json.Marshal(WSMessage{
		Type: "connection_status",
		Payload: map[string]interface{}{
			"status":  "connected",
			"user_id": userID,
		},
	})
	client.Send(welcomeMsg)

	go client.WritePump()
	go client.ReadPump()
}
