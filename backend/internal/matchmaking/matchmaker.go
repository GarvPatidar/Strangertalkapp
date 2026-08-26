package matchmaking

import "context"

type Match struct {
	RoomID string `json:"room_id"`
	PeerID string `json:"peer_id"`
}

type BlockChecker interface {
	IsBlocked(ctx context.Context, userA, userB string) (bool, error)
}

type Matchmaker interface {
	JoinQueue(ctx context.Context, userID string) error
	LeaveQueue(ctx context.Context, userID string) error
	GetMatchChannel(ctx context.Context, userID string) (<-chan Match, error)
}
