package rooms

import (
	"testing"
)

func TestRoomManager(t *testing.T) {
	t.Run("Test Create and Get Room", func(t *testing.T) {
		rm := NewRoomManager()

		room, err := rm.CreateRoom("room-123", "user-A", "user-B")
		if err != nil {
			t.Fatalf("CreateRoom failed: %v", err)
		}

		if room.ID != "room-123" || room.UserAID != "user-A" || room.UserBID != "user-B" {
			t.Errorf("Unexpected room data: %+v", room)
		}

		// Retrieve by Room ID
		retrievedRoom, exists := rm.GetRoom("room-123")
		if !exists || retrievedRoom.ID != "room-123" {
			t.Error("Failed to retrieve room by Room ID")
		}

		// Retrieve by User ID
		userRoom, exists := rm.GetUserRoom("user-A")
		if !exists || userRoom.ID != "room-123" {
			t.Error("Failed to retrieve room by User A ID")
		}

		userRoomB, exists := rm.GetUserRoom("user-B")
		if !exists || userRoomB.ID != "room-123" {
			t.Error("Failed to retrieve room by User B ID")
		}
	})

	t.Run("Test Remove Room", func(t *testing.T) {
		rm := NewRoomManager()
		_, _ = rm.CreateRoom("room-123", "user-A", "user-B")

		removed, err := rm.RemoveRoom("room-123")
		if err != nil || removed.ID != "room-123" {
			t.Fatalf("RemoveRoom failed: %v", err)
		}

		// Verify deletion
		_, exists := rm.GetRoom("room-123")
		if exists {
			t.Error("Room still exists after removal")
		}

		_, existsA := rm.GetUserRoom("user-A")
		if existsA {
			t.Error("User A room mapping still exists after removal")
		}
	})
}
