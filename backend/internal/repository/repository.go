package repository

import (
	"context"
	"stranger-talk/internal/models"
)

type Repository interface {
	CreateUser(ctx context.Context, nickname string) (*models.User, error)
	GetUser(ctx context.Context, id string) (*models.User, error)

	CreateSession(ctx context.Context, session *models.Session) error
	GetSession(ctx context.Context, token string) (*models.Session, error)
	DeleteSession(ctx context.Context, token string) error

	CreateRoom(ctx context.Context, room *models.Room) error
	EndRoom(ctx context.Context, id string) error

	CreateReport(ctx context.Context, report *models.Report) error
	CreateBlock(ctx context.Context, block *models.Block) error
	IsBlocked(ctx context.Context, userA, userB string) (bool, error)
	InitializeSchema(ctx context.Context, schema string) error
}
