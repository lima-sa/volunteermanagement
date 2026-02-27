# Volunteer Management Platform

**Web application for connecting volunteers with organizations and managing volunteering activities**

Modern full-stack platform that helps organizations post volunteering opportunities and volunteers find meaningful projects and events.

**Current status (February 2026):** MVP with core functionality — registration, profiles, projects/events, applications, moderation, reviews, chat.

## Features

- Three user roles: **Volunteer**, **Organization**, **Moderator/Admin**
- User registration & authentication (JWT)
- Profiles: volunteer (skills, interests), organization (description, website)
- Projects & one-time events posting
- Application system (pending → approved/rejected)
- Moderation queue for projects and event requests
- Reviews & ratings (volunteer ↔ organization, bidirectional)
- Real-time chat for approved events (WebSocket)
- Calendar of upcoming & past activities (month/week view)
- Basic admin dashboard (moderator statistics, user management)

## Technology Stack

**Backend**
- Go (Golang)
- PostgreSQL
- Gorilla Mux (routing)
- JWT authentication (dgrijalva/jwt-go)
- WebSocket (gorilla/websocket)
- SQL migrations (custom simple applicator)

**Frontend**
- HTML5 + CSS3 (Bootstrap 5)
- Vanilla JavaScript (no heavy frameworks yet)
- WebSocket client
- Custom calendar component

**Other**
- TOML configuration
- Graceful shutdown
- CORS middleware
- Basic input validation & escaping

## Project Structure
volunteer-management/
├── cmd/
│   └── api/                  # main application entry point
├── internal/
│   ├── app/
│   │   ├── api/             # HTTP handlers, routes, middleware, WebSocket
│   │   └── storage/         # database layer, repositories
│   └── models/              # shared data structures
├── static/                  # frontend: css, js, pages/*.html
├── migrations/              # .sql migration files (not included in repo yet)
├── configs/
│   └── api.toml             # configuration file
└── README.md

Платформа управления волонтёрами
Веб-приложение для связи волонтёров с организациями и управления волонтёрской деятельностью
Современная платформа, которая помогает организациям размещать волонтёрские возможности, а волонтёрам — находить интересные проекты и мероприятия.
Текущее состояние (февраль 2026): MVP с основной функциональностью — регистрация, профили, проекты/мероприятия, заявки, модерация, отзывы, чат.
Основные возможности

Три роли: Волонтёр, Организация, Модератор/Админ
Регистрация и авторизация (JWT)
Профили: волонтёр (навыки, интересы), организация (описание, сайт)
Размещение проектов и разовых мероприятий
Система заявок (ожидание → одобрено/отклонено)
Очередь модерации проектов и заявок на мероприятия
Отзывы и рейтинги (в обе стороны)
Чат в реальном времени для одобренных мероприятий (WebSocket)
Календарь активностей (месяц / неделя)
Базовая админ-панель (статистика модераторов, управление пользователями)

Технологический стек
Бэкенд

Go (Golang)
PostgreSQL
Gorilla Mux (роутинг)
JWT (dgrijalva/jwt-go)
WebSocket (gorilla/websocket)
Простая система миграций

Фронтенд

HTML5 + CSS3 (Bootstrap 5)
Чистый JavaScript (без тяжёлых фреймворков)
Клиент WebSocket
Собственный компонент календаря

Прочее

Конфигурация в TOML
Graceful shutdown
CORS middleware
Базовая валидация и экранирование
