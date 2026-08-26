package repository

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"time"

	_ "github.com/lib/pq"
	"stranger-talk/internal/models"
)

type PostgresRepository struct {
	db *sql.DB
}

func NewPostgresRepository(db *sql.DB) *PostgresRepository {
	return &PostgresRepository{db: db}
}

func (r *PostgresRepository) CreateUser(ctx context.Context, nickname string) (*models.User, error) {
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

	query := `INSERT INTO users (id, nickname, created_at) VALUES ($1, $2, $3)`
	_, err := r.db.ExecContext(ctx, query, u.ID, u.Nickname, u.CreatedAt)
	if err != nil {
		return nil, err
	}

	return u, nil
}

func (r *PostgresRepository) GetUser(ctx context.Context, id string) (*models.User, error) {
	query := `SELECT id, nickname, created_at FROM users WHERE id = $1`
	row := r.db.QueryRowContext(ctx, query, id)

	var u models.User
	err := row.Scan(&u.ID, &u.Nickname, &u.CreatedAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, errors.New("user not found")
		}
		return nil, err
	}

	return &u, nil
}

func (r *PostgresRepository) CreateSession(ctx context.Context, session *models.Session) error {
	query := `INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`
	_, err := r.db.ExecContext(ctx, query, session.Token, session.UserID, session.ExpiresAt)
	return err
}

func (r *PostgresRepository) GetSession(ctx context.Context, token string) (*models.Session, error) {
	query := `SELECT token, user_id, expires_at FROM sessions WHERE token = $1`
	row := r.db.QueryRowContext(ctx, query, token)

	var s models.Session
	err := row.Scan(&s.Token, &s.UserID, &s.ExpiresAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, errors.New("session not found")
		}
		return nil, err
	}

	if time.Now().After(s.ExpiresAt) {
		return nil, errors.New("session expired")
	}

	return &s, nil
}

func (r *PostgresRepository) DeleteSession(ctx context.Context, token string) error {
	query := `DELETE FROM sessions WHERE token = $1`
	_, err := r.db.ExecContext(ctx, query, token)
	return err
}

func (r *PostgresRepository) CreateRoom(ctx context.Context, room *models.Room) error {
	query := `INSERT INTO rooms (id, user_a_id, user_b_id, created_at, ended_at) VALUES ($1, $2, $3, $4, $5)`
	_, err := r.db.ExecContext(ctx, query, room.ID, room.UserAID, room.UserBID, room.CreatedAt, room.EndedAt)
	return err
}

func (r *PostgresRepository) EndRoom(ctx context.Context, id string) error {
	query := `UPDATE rooms SET ended_at = $1 WHERE id = $2`
	_, err := r.db.ExecContext(ctx, query, time.Now(), id)
	return err
}

func (r *PostgresRepository) CreateReport(ctx context.Context, report *models.Report) error {
	query := `INSERT INTO reports (reporter_id, reported_id, reason, created_at) VALUES ($1, $2, $3, $4) RETURNING id`
	err := r.db.QueryRowContext(ctx, query, report.ReporterID, report.ReportedID, report.Reason, report.CreatedAt).Scan(&report.ID)
	return err
}

func (r *PostgresRepository) CreateBlock(ctx context.Context, block *models.Block) error {
	query := `INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`
	_, err := r.db.ExecContext(ctx, query, block.BlockerID, block.BlockedID, block.CreatedAt)
	return err
}

func (r *PostgresRepository) IsBlocked(ctx context.Context, userA, userB string) (bool, error) {
	query := `SELECT EXISTS(SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2)`
	var exists bool
	err := r.db.QueryRowContext(ctx, query, userA, userB).Scan(&exists)
	if err != nil {
		return false, err
	}
	return exists, nil
}

func (r *PostgresRepository) InitializeSchema(ctx context.Context, schema string) error {
	_, err := r.db.ExecContext(ctx, schema)
	return err
}
