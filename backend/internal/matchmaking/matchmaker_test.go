package matchmaking

import (
	"context"
	"sync"
	"testing"
	"time"
)

type mockBlockChecker struct {
	blockedMap map[string]map[string]bool
}

func (m *mockBlockChecker) IsBlocked(ctx context.Context, userA, userB string) (bool, error) {
	if list, exists := m.blockedMap[userA]; exists {
		return list[userB], nil
	}
	return false, nil
}

func TestMemoryMatchmaker(t *testing.T) {
	checker := &mockBlockChecker{
		blockedMap: make(map[string]map[string]bool),
	}

	t.Run("Test Join and Successful Matching", func(t *testing.T) {
		m := NewMemoryMatchmaker(checker)
		ctx := context.Background()

		ch1, _ := m.GetMatchChannel(ctx, "user-1")
		ch2, _ := m.GetMatchChannel(ctx, "user-2")

		var wg sync.WaitGroup
		wg.Add(2)

		var match1, match2 Match

		go func() {
			defer wg.Done()
			select {
			case match1 = <-ch1:
			case <-time.After(2 * time.Second):
				t.Error("Timeout waiting for match 1")
			}
		}()

		go func() {
			defer wg.Done()
			select {
			case match2 = <-ch2:
			case <-time.After(2 * time.Second):
				t.Error("Timeout waiting for match 2")
			}
		}()

		err1 := m.JoinQueue(ctx, "user-1")
		err2 := m.JoinQueue(ctx, "user-2")

		if err1 != nil || err2 != nil {
			t.Fatalf("JoinQueue failed: %v, %v", err1, err2)
		}

		wg.Wait()

		if match1.PeerID != "user-2" {
			t.Errorf("Expected user-1 match peer to be user-2, got %s", match1.PeerID)
		}
		if match2.PeerID != "user-1" {
			t.Errorf("Expected user-2 match peer to be user-1, got %s", match2.PeerID)
		}
		if match1.RoomID == "" || match1.RoomID != match2.RoomID {
			t.Errorf("Room IDs do not match or are empty: %s vs %s", match1.RoomID, match2.RoomID)
		}
	})

	t.Run("Test Leave Queue", func(t *testing.T) {
		m := NewMemoryMatchmaker(checker)
		ctx := context.Background()

		m.GetMatchChannel(ctx, "user-1")
		_ = m.JoinQueue(ctx, "user-1")

		// Leave queue
		err := m.LeaveQueue(ctx, "user-1")
		if err != nil {
			t.Errorf("LeaveQueue returned error: %v", err)
		}

		// Double-check queue is empty by joining user-2 (should not match immediately)
		ch2, _ := m.GetMatchChannel(ctx, "user-2")
		_ = m.JoinQueue(ctx, "user-2")

		select {
		case <-ch2:
			t.Error("Should not match since user-1 left the queue")
		case <-time.After(100 * time.Millisecond):
			// Success, no match happened
		}
	})

	t.Run("Test Matching Blocked Users Prevents Match", func(t *testing.T) {
		// Mock blocks: user-1 blocks user-2
		checker.blockedMap["user-1"] = map[string]bool{"user-2": true}
		defer func() {
			delete(checker.blockedMap, "user-1")
		}()

		m := NewMemoryMatchmaker(checker)
		ctx := context.Background()

		ch1, _ := m.GetMatchChannel(ctx, "user-1")
		ch2, _ := m.GetMatchChannel(ctx, "user-2")

		_ = m.JoinQueue(ctx, "user-1")
		_ = m.JoinQueue(ctx, "user-2")

		select {
		case <-ch1:
			t.Error("Blocked users should not be matched")
		case <-ch2:
			t.Error("Blocked users should not be matched")
		case <-time.After(100 * time.Millisecond):
			// Success
		}
	})
}
