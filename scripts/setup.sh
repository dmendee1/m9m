#!/bin/bash
set -e
GREEN='\033[0;32m'; NC='\033[0m'
log() { echo -e "${GREEN}[m9m]${NC} $1"; }

log "1. Checking pnpm..."
which pnpm || npm install -g pnpm@9

log "2. Installing dependencies..."
pnpm install

log "3. Creating .env from example..."
[ ! -f .env ] && cp .env.example .env && echo "  → .env created. Edit your secrets!"

log "4. Starting infrastructure (Docker)..."
pnpm docker:up

log "5. Waiting for PostgreSQL..."
sleep 5

log "6. Running DB migrations..."
pnpm db:migrate

log "7. Generating Prisma client..."
pnpm db:generate

echo ""
echo -e "${GREEN}══════════════════════════════${NC}"
echo -e "${GREEN}  m9m setup complete!${NC}"
echo -e "${GREEN}══════════════════════════════${NC}"
echo ""
echo "Start dev servers:"
echo "  pnpm dev"
echo ""
echo "URLs:"
echo "  Web:      http://localhost:5173"
echo "  API:      http://localhost:3000/api/v1"
echo "  pgAdmin:  http://localhost:5050"
echo "  MinIO:    http://localhost:9001"
