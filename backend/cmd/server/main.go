package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/lib/pq"
	"github.com/redis/go-redis/v9"
	"stranger-talk/internal/config"
	"stranger-talk/internal/handlers"
	"stranger-talk/internal/matchmaking"
	"stranger-talk/internal/middleware"
	"stranger-talk/internal/repository"
	"stranger-talk/internal/rooms"
	"stranger-talk/internal/websocket"
)

func main() {
	log.Println("Starting Stranger Talk Backend...")

	// 1. Load Configurations
	cfg := config.LoadConfig()

	// 2. Initialize storage repository (Postgres with fallback to Memory)
	var repo repository.Repository
	var db *sql.DB

	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=%s connect_timeout=3",
		cfg.DBHost, cfg.DBPort, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBSslMode)

	dbConn, err := sql.Open("postgres", dsn)
	if err == nil {
		// Ping database to make sure it's alive
		pingCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		err = dbConn.PingContext(pingCtx)
		cancel()
	}

	if err == nil {
		log.Println("Connected to PostgreSQL successfully. Using SQL repository.")
		db = dbConn
		repo = repository.NewPostgresRepository(db)

		// Run DB schema migration automatically
		schemaBytes, ferr := os.ReadFile("migrations/000001_init.up.sql")
		if ferr == nil {
			log.Println("Applying database migrations...")
			if merr := repo.InitializeSchema(context.Background(), string(schemaBytes)); merr != nil {
				log.Printf("Failed to run schema migrations: %v", merr)
			} else {
				log.Println("Schema migrations applied successfully.")
			}
		} else {
			log.Printf("Could not read schema migrations file: %v", ferr)
		}
	} else {
		log.Printf("PostgreSQL not available (%v). Falling back to In-Memory repository.", err)
		repo = repository.NewMemoryRepository()
	}

	// 3. Initialize matchmaking service (Redis with fallback to Memory)
	var matchmaker matchmaking.Matchmaker
	var rdb *redis.Client

	if cfg.MatchmakerType == "redis" {
		rdb = redis.NewClient(&redis.Options{
			Addr:     cfg.RedisAddr,
			Password: cfg.RedisPassword,
			DB:       0,
		})

		pingCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		_, rerr := rdb.Ping(pingCtx).Result()
		cancel()

		if rerr == nil {
			log.Println("Connected to Redis successfully. Using Redis matchmaking.")
			matchmaker = matchmaking.NewRedisMatchmaker(rdb, repo)
		} else {
			log.Printf("Redis not available (%v). Falling back to In-Memory matchmaking.", rerr)
			matchmaker = matchmaking.NewMemoryMatchmaker(repo)
		}
	} else {
		log.Println("Matchmaker type configured to in-memory. Using In-Memory matchmaking.")
		matchmaker = matchmaking.NewMemoryMatchmaker(repo)
	}

	// 4. Initialize room manager
	roomManager := rooms.NewRoomManager()

	// 5. Initialize and start WebSocket Hub
	hub := websocket.NewHub(matchmaker, roomManager)
	go hub.Run()

	// 6. Set up Gin router
	router := gin.Default()

	// Configure CORS
	router.Use(corsMiddleware(cfg.AllowedOrigins))

	// 7. Setup Handlers
	authHandler := handlers.NewAuthHandler(repo)
	
	// Social handler needs disconnect callback to notify matching client when blocked
	socialHandler := handlers.NewSocialHandler(repo, roomManager, func(userID string) {
		hub.HandleUserDisconnect(userID)
	})

	// Public Routes
	router.GET("/api/health", handlers.HealthCheck)
	router.POST("/api/session", authHandler.CreateSession)

	// Authenticated Routes
	authRoutes := router.Group("/api")
	authRoutes.Use(middleware.AuthMiddleware(repo))
	{
		authRoutes.POST("/report", socialHandler.ReportUser)
		authRoutes.POST("/block", socialHandler.BlockUser)
	}

	// WebSocket upgrading endpoint
	router.GET("/ws", func(c *gin.Context) {
		token := c.Query("token")
		if token == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "token query parameter is required"})
			return
		}

		session, err := repo.GetSession(c.Request.Context(), token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid or expired session token"})
			return
		}

		websocket.ServeWs(hub, c, session.UserID)
	})

	// 8. Graceful Server Shutdown
	server := &http.Server{
		Addr:    ":" + cfg.Port,
		Handler: router,
	}

	go func() {
		log.Printf("Server is running on port %s", cfg.Port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen error: %s\n", err)
		}
	}()

	// Wait for interrupt signal to gracefully shutdown the server
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down server...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := server.Shutdown(ctx); err != nil {
		log.Fatal("Server forced to shutdown:", err)
	}

	// Close database and Redis resources
	if closer, ok := matchmaker.(interface{ Close() }); ok {
		log.Println("Closing Matchmaker tick loop...")
		closer.Close()
	}
	if db != nil {
		log.Println("Closing PostgreSQL connection...")
		db.Close()
	}
	if rdb != nil {
		log.Println("Closing Redis connection...")
		rdb.Close()
	}

	log.Println("Server exiting")
}

func corsMiddleware(allowedOrigins string) gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		if allowedOrigins == "*" || allowedOrigins == origin {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
		}
		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}
