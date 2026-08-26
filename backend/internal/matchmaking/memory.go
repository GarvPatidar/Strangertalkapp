package matchmaking

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"sync"
)

type MemoryMatchmaker struct {
	mu           sync.Mutex
	queue        []string
	channels     map[string]chan Match
	blockChecker BlockChecker
}

func NewMemoryMatchmaker(checker BlockChecker) *MemoryMatchmaker {
	return &MemoryMatchmaker{
		queue:        make([]string, 0),
		channels:     make(map[string]chan Match),
		blockChecker: checker,
	}
}

func (m *MemoryMatchmaker) GetMatchChannel(ctx context.Context, userID string) (<-chan Match, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	ch, exists := m.channels[userID]
	if !exists {
		ch = make(chan Match, 1)
		m.channels[userID] = ch
	}
	return ch, nil
}

func (m *MemoryMatchmaker) JoinQueue(ctx context.Context, userID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	// Ensure channel exists
	ch, exists := m.channels[userID]
	if !exists {
		ch = make(chan Match, 1)
		m.channels[userID] = ch
	}

	// Check if already in queue
	for _, id := range m.queue {
		if id == userID {
			return nil
		}
	}

	// Try to find a match
	matchIdx := -1
	for i, peerID := range m.queue {
		if peerID == userID {
			continue
		}

		// Check blocks
		if m.blockChecker != nil {
			blocked, err := m.blockChecker.IsBlocked(ctx, userID, peerID)
			if err == nil && blocked {
				continue
			}
			blockedByPeer, err := m.blockChecker.IsBlocked(ctx, peerID, userID)
			if err == nil && blockedByPeer {
				continue
			}
		}

		matchIdx = i
		break
	}

	if matchIdx != -1 {
		// Match found!
		peerID := m.queue[matchIdx]
		// Remove peer from queue
		m.queue = append(m.queue[:matchIdx], m.queue[matchIdx+1:]...)

		roomID, err := generateRandomID()
		if err != nil {
			return err
		}

		peerChan, peerExists := m.channels[peerID]

		// Notify both
		ch <- Match{RoomID: roomID, PeerID: peerID}
		if peerExists {
			peerChan <- Match{RoomID: roomID, PeerID: userID}
		}

		// Clean up channels mapping (they will re-subscribe if they match again)
		delete(m.channels, userID)
		delete(m.channels, peerID)

		return nil
	}

	// No match, join queue
	m.queue = append(m.queue, userID)
	return nil
}

func (m *MemoryMatchmaker) LeaveQueue(ctx context.Context, userID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	// Remove from queue
	for i, id := range m.queue {
		if id == userID {
			m.queue = append(m.queue[:i], m.queue[i+1:]...)
			break
		}
	}

	// Close and delete channel
	if ch, exists := m.channels[userID]; exists {
		close(ch)
		delete(m.channels, userID)
	}

	return nil
}

func generateRandomID() (string, error) {
	bytes := make([]byte, 16)
	if _, err := rand.Read(bytes); err != nil {
		return "", errors.New("failed to generate random ID")
	}
	return hex.EncodeToString(bytes), nil
}
