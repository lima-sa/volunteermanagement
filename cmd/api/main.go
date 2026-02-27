package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"

	"volunteermanagement/internal/app/api"
	"volunteermanagement/internal/app/storage"
)

func main() {
	// Configuration flags
	configPath := flag.String("config", "configs/api.toml", "path to config file")
	flag.Parse()

	// Initialize config
	config, err := api.NewConfig(*configPath)
	if err != nil {
		log.Fatalf("Failed to load configuration: %v", err)
	}

	// Initialize storage
	storageConfig := storage.NewConfig(
		config.DB.Host,
		config.DB.Port,
		config.DB.User,
		config.DB.Password,
		config.DB.DBName,
		config.DB.SSLMode,
	)

	store, err := storage.NewStorage(storageConfig)
	if err != nil {
		log.Fatalf("Failed to initialize storage: %v", err)
	}
	defer store.Close()

	// Apply database migrations
	if err := store.ApplyMigrations("migrations/up"); err != nil {
		log.Fatalf("Failed to apply migrations: %v", err)
	}

	// Initialize API server
	apiServer := api.NewAPI(config, store)

	// Ensure the default admin user exists
	if err := apiServer.EnsureAdminExists(); err != nil {
		log.Fatalf("Failed to ensure admin exists: %v", err)
	}

	// Start the server
	go func() {
		if err := apiServer.Start(); err != nil {
			log.Fatalf("Error starting server: %v", err)
		}
	}()

	fmt.Printf("Server started on %s:%d\n", config.Server.Host, config.Server.Port)

	// Setup graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	fmt.Println("Shutting down server...")
	if err := apiServer.Shutdown(); err != nil {
		log.Fatalf("Error during server shutdown: %v", err)
	}
	fmt.Println("Server stopped")
}
