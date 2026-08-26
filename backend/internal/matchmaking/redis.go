package matchmaking

import (
	"context"
	"encoding/json"
	"log"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

type RedisMatchmaker struct {
	client       *redis.Client
	blockChecker BlockChecker
	mu           sync.RWMutex
	channels     map[string]chan Match
	ctx          context.Context
	cancel       context.CancelFunc
}

type PubSubMatchEvent struct {
	RoomID string `json:"room_id"`
	UserA  string `json:"user_a"`
	UserB  string `json:"user_b"`
}

const (
	redisQueueKey     = "strangertalk:queue"
	redisPubSubChan   = "strangertalk:matches"
	redisLockKey      = "strangertalk:lock"
	redisLockDuration = 500 * time.Millisecond
)

func NewRedisMatchmaker(client *redis.Client, checker BlockChecker) *RedisMatchmaker {
	ctx, cancel := context.WithCancel(context.Background())
	rm := &RedisMatchmaker{
		client:       client,
		blockChecker: checker,
		channels:     make(map[string]chan Match),
		ctx:          ctx,
		cancel:       cancel,
	}

	// 1. Subscribe to match events
	go rm.listenToPubSub()

	// 2. Start the matchmaking tick loop
	go rm.startMatchmakerLoop()

	return rm
}

func (m *RedisMatchmaker) GetMatchChannel(ctx context.Context, userID string) (<-chan Match, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	ch, exists := m.channels[userID]
	if !exists {
		ch = make(chan Match, 1)
		m.channels[userID] = ch
	}
	return ch, nil
}

func (m *RedisMatchmaker) JoinQueue(ctx context.Context, userID string) error {
	// Add user to the Redis list queue (only if not already there, we can do LREM first to ensure uniqueness)
	pipe := m.client.Pipeline()
	pipe.LRem(ctx, redisQueueKey, 0, userID)
	pipe.LPush(ctx, redisQueueKey, userID)
	_, err := pipe.Exec(ctx)
	return err
}

func (m *RedisMatchmaker) LeaveQueue(ctx context.Context, userID string) error {
	m.mu.Lock()
	if ch, ok := m.channels[userID]; ok {
		close(ch)
		delete(m.channels, userID)
	}
	m.mu.Unlock()

	_, err := m.client.LRem(ctx, redisQueueKey, 0, userID).Result()
	return err
}

func (m *RedisMatchmaker) listenToPubSub() {
	pubsub := m.client.Subscribe(m.ctx, redisPubSubChan)
	defer pubsub.Close()

	ch := pubsub.Channel()
	for {
		select {
		case msg, ok := <-ch:
			if !ok {
				return
			}

			var event PubSubMatchEvent
			if err := json.Unmarshal([]byte(msg.Payload), &event); err != nil {
				log.Printf("Failed to unmarshal match event: %v", err)
				continue
			}

			m.mu.RLock()
			chA, existsA := m.channels[event.UserA]
			chB, existsB := m.channels[event.UserB]
			m.mu.RUnlock()

			if existsA {
				select {
				case chA <- Match{RoomID: event.RoomID, PeerID: event.UserB}:
					m.mu.Lock()
					delete(m.channels, event.UserA)
					m.mu.Unlock()
				default:
				}
			}

			if existsB {
				select {
				case chB <- Match{RoomID: event.RoomID, PeerID: event.UserA}:
					m.mu.Lock()
					delete(m.channels, event.UserB)
					m.mu.Unlock()
				default:
				}
			}

		case <-m.ctx.Done():
			return
		}
	}
}

func (m *RedisMatchmaker) startMatchmakerLoop() {
	ticker := time.NewTicker(redisLockDuration)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			m.tickMatchmaking()
		case <-m.ctx.Done():
			return
		}
	}
}

func (m *RedisMatchmaker) tickMatchmaking() {
	ctx := context.Background()

	// Acquire lock with SETNX
	ok, err := m.client.SetNX(ctx, redisLockKey, "1", 1*time.Second).Result()
	if err != nil || !ok {
		return // Lock held by another instance
	}
	defer m.client.Del(ctx, redisLockKey)

	// Fetch all users in queue
	users, err := m.client.LRange(ctx, redisQueueKey, 0, -1).Result()
	if err != nil || len(users) < 2 {
		return
	}

	matchedUsers := make(map[string]bool)

	for i := 0; i < len(users); i++ {
		userA := users[i]
		if matchedUsers[userA] {
			continue
		}

		for j := i + 1; j < len(users); j++ {
			userB := users[j]
			if matchedUsers[userB] {
				continue
			}

			// Block checks
			if m.blockChecker != nil {
				blocked, err := m.blockChecker.IsBlocked(ctx, userA, userB)
				if err == nil && blocked {
					continue
				}
				blockedByPeer, err := m.blockChecker.IsBlocked(ctx, userB, userA)
				if err == nil && blockedByPeer {
					continue
				}
			}

			// Match found!
			matchedUsers[userA] = true
			matchedUsers[userB] = true

			roomID, err := generateRandomID()
			if err != nil {
				log.Printf("Failed to generate room ID: %v", err)
				continue
			}

			// Remove both from queue
			pipe := m.client.Pipeline()
			pipe.LRem(ctx, redisQueueKey, 1, userA)
			pipe.LRem(ctx, redisQueueKey, 1, userB)
			_, err = pipe.Exec(ctx)
			if err != nil {
				log.Printf("Failed to remove matched users from Redis queue: %v", err)
				continue
			}

			// Publish event to Redis PubSub
			event := PubSubMatchEvent{
				RoomID: roomID,
				UserA:  userA,
				UserB:  userB,
			}
			eventBytes, _ := json.Marshal(event)
			m.client.Publish(ctx, redisPubSubChan, eventBytes)
			break
		}
	}
}

func (m *RedisMatchmaker) Close() {
	m.cancel()
}
