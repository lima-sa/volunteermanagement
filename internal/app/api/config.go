package api

import (
	"github.com/BurntSushi/toml"
	)

// Config represents the API configuration
type Config struct {
	Server ServerConfig `toml:"server"`
	DB     DBConfig     `toml:"db"`
	JWT    JWTConfig    `toml:"jwt"`
	Admin  AdminConfig  `toml:"admin"`
}

// ServerConfig represents the server configuration
type ServerConfig struct {
	Host         string `toml:"host"`
	Port         int    `toml:"port"`
	ReadTimeout  int    `toml:"read_timeout"`
	WriteTimeout int    `toml:"write_timeout"`
	StaticDir    string `toml:"static_dir"`
}

// DBConfig represents the database configuration
type DBConfig struct {
	Host     string `toml:"host"`
	Port     int    `toml:"port"`
	User     string `toml:"user"`
	Password string `toml:"password"`
	DBName   string `toml:"dbname"`
	SSLMode  string `toml:"sslmode"`
}

// JWTConfig represents the JWT configuration
type JWTConfig struct {
	Secret     string `toml:"secret"`
	Expiration int    `toml:"expiration"` // in hours
}

// AdminConfig represents the admin configuration
type AdminConfig struct {
	Username string `toml:"username"`
	Password string `toml:"password"`
}

// NewConfig creates a new configuration from the given path
func NewConfig(configPath string) (*Config, error) {
	config := &Config{}
	_, err := toml.DecodeFile(configPath, config)
	if err != nil {
		return nil, err
	}
	return config, nil
}
