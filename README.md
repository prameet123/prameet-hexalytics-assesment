A complete User Management Service implementing CRUD operations with PostgreSQL, TypeORM, Express.js, and Redis caching using the cache-aside pattern.

This version supports:

Fully Dockerized setup (Redis + Postgres + Node)

OR run locally without Docker

Environment-based configuration

Fast API performance using Redis caching

🎛️Features

=>PostgreSQL as primary database

=>TypeORM ORM

=>Express.js REST API

=>Redis distributed caching

=>Cache-aside pattern (read from cache → fallback to DB)

=>Automatic cache invalidation on create/update/delete

=>Clean folder structure

=>Docker Compose support

🛠️Tech Stack

| Layer            | Technology              |
| ---------------- | ----------------------- |
| Backend          | Node.js + Express       |
| ORM              | TypeORM                 |
| Database         | PostgreSQL              |
| Cache            | Redis                   |
| Containerization | Docker + Docker Compose |
| Language         | TypeScript              |

📁Project Structure
src/
 ├── config/
 │    ├── data-source.ts
 │    └── redis.ts
 ├── entities/
 │    └── User.ts
 ├── services/
 │    └── user.service.ts
 ├── controllers/
 │    └── user.controller.ts
 ├── routes/
 │    └── user.routes.ts
 ├── app.ts
 └── server.ts
.env
docker-compose.yml
Dockerfile
README.md

🔑 Environment Variables

Create .env file:

# APP
PORT=4000
NODE_ENV=development

# POSTGRES
DB_HOST=postgres
DB_PORT=5432
DB_USER=postgres
DB_PASS=password
DB_NAME=testdb

# REDIS
REDIS_HOST=redis
REDIS_PORT=6379


For local (non-Docker) environment, use this instead:

DB_HOST=localhost
REDIS_HOST=localhost

🐳 Docker Setup
☑️ 1. docker-compose.yml (included in repo)
version: '3.9'

services:
  postgres:
    image: postgres:15
    container_name: pgdb
    restart: always
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB: ${DB_NAME}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7
    container_name: redis_cache
    restart: always
    ports:
      - "6379:6379"

  app:
    build: .
    container_name: user_app
    restart: always
    ports:
      - "${PORT}:4000"
    depends_on:
      - postgres
      - redis
    environment:
      - PORT=4000
      - DB_HOST=postgres
      - DB_PORT=5432
      - DB_USER=${DB_USER}
      - DB_PASS=${DB_PASS}
      - DB_NAME=${DB_NAME}
      - REDIS_HOST=redis
      - REDIS_PORT=6379

volumes:
  pgdata:

🐳 Dockerfile
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN npm run build

EXPOSE 4000

CMD ["npm", "run", "start"]

▶️ Running the Application

🌟Option 1: Run with Docker (Recommended)

🔥 Just run:
docker compose up --build

API runs at:

👉 http://localhost:4000

Option 2: Run Locally (Without Docker)
Install dependencies:
🍢 npm install

👩‍🎨 Start:
npm run dev

📡 API Endpoints
Create User
POST /users

{
  "name": "Alice",
  "email": "alice@example.com"
}

Get User (cached)
GET /users/1

Update User
PUT /users/1

Delete User
DELETE /users/1

Paginated List (cached)
GET /users?page=1&size=10&q=a

⚙️ Caching Strategy (Cache-Aside)
Read flow

Check Redis

If hit → return cached

If miss → query Postgres

Save result to Redis (with TTL)

Return to client

Write flow

After DB commit:

Update/delete user:id:<id>

Invalidate user:list:* cache keys

🔑 Cache Keys
Type	Key Format
Single user	user:id:<id>
User list	user:list:page=<page>:size=<size>:q=<query>

TTL:

Item = 10 minutes

List = 2 minutes

🔄 Cache Invalidation

On create/update/delete:

Update/delete user:id:<id>

Delete all user:list:* keys
(via SCAN or versioned keys)

📈 Flow Diagram
Read
Client → Redis → (hit?) → return
                ↓ (miss)
               DB → Redis.set() → return

Write
Client → DB (transaction) → Redis.update/delete → list invalidation → return