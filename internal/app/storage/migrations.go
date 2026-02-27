package storage

import (
        "fmt"
        "log"
        "os"
        "path/filepath"
        "sort"
        "strings"
)

// ApplyMigrations applies all migration files in the given directory
func (s *Storage) ApplyMigrations(migrationsDir string) error {
        log.Printf("Applying migrations from %s", migrationsDir)

        // Read all migration files
        files, err := os.ReadDir(migrationsDir)
        if err != nil {
                return fmt.Errorf("failed to read migrations directory: %v", err)
        }

        // Filter and sort migration files
        var migrationFiles []string
        for _, file := range files {
                if !file.IsDir() && strings.HasSuffix(file.Name(), ".sql") {
                        migrationFiles = append(migrationFiles, file.Name())
                }
        }

        sort.Strings(migrationFiles)

        // Apply each migration
        for _, file := range migrationFiles {
                filePath := filepath.Join(migrationsDir, file)
                content, err := os.ReadFile(filePath)
                if err != nil {
                        return fmt.Errorf("failed to read migration file %s: %v", file, err)
                }

                log.Printf("Applying migration: %s", file)

                // Execute the SQL statements
                _, err = s.DB.Exec(string(content))
                if err != nil {
                        return fmt.Errorf("failed to execute migration %s: %v", file, err)
                }

                log.Printf("Successfully applied migration: %s", file)
        }

        log.Printf("All migrations applied successfully")
        return nil
}
