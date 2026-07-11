# m9m

No-code process automation platform — workflow-уудыг визуал байдлаар зурж, node-ууд (HTTP, Condition, Code) холбон, дарааллаар (queue) гүйцэтгэдэг систем.

## Технологи

| Давхарга | Технологи |
|----------|-----------|
| Monorepo | pnpm workspace + Turborepo |
| Web | React + Vite |
| API | NestJS (REST + WebSocket) |
| Worker | NestJS + BullMQ |
| DB | PostgreSQL + Prisma |
| Queue / Cache | Redis |
| Object storage | MinIO (S3-compatible) |
| Code node sandbox | isolated-vm |

### Бүтэц

```
m9m/
├── apps/
│   ├── web/        # Vite frontend (port 5173)
│   ├── api/        # NestJS REST API (port 3000, /api/v1)
│   └── worker/     # BullMQ workflow executor
├── packages/
│   ├── shared-types/     # Хуваалцсан TypeScript type-ууд
│   ├── node-sdk/         # Node-уудын тодорхойлолт (HTTP/Condition/Code)
│   ├── database/         # Prisma schema + client
│   └── workflow-runtime/ # DAG executor
├── docker/         # docker-compose (Postgres, Redis, MinIO)
└── scripts/        # setup.sh, e2e-smoke.mjs
```

## Шаардлага

- **Node.js ≥ 20** (24 дээр ажиллана)
- **pnpm 9** — суулгаагүй бол: `corepack enable && corepack prepare pnpm@9 --activate`
- **Docker Desktop** — Postgres, Redis, MinIO-г ажиллуулахад

## Эхлүүлэх (анх удаа)

```bash
# 1. Dependencies суулгах (postinstall дээр prisma generate автоматаар ажиллана)
pnpm install

# 2. .env үүсгэх
cp .env.example .env        # шаардлагатай бол secret-үүдээ засна

# 3. Infrastructure асаах (Docker Desktop асаалттай байх ёстой)
pnpm docker:up              # Postgres + Redis + MinIO

# 4. Prisma client + DB хүснэгтүүд
pnpm db:generate            # @prisma/client үүсгэнэ
pnpm db:migrate             # migration ажиллуулна (анх удаа нэр асуувал: init)

# 5. Бүх dev server асаах
pnpm dev
```

> Богино хувилбар: `pnpm setup` нь install / .env / docker / migrate / generate-г бүгдийг хийдэг, дараа нь `pnpm dev`.

Асаалтын дараа:

| Үйлчилгээ | URL |
|-----------|-----|
| Web | http://localhost:5173 |
| API | http://localhost:3000/api/v1 |
| MinIO console | http://localhost:9001 |

Dev хэрэгслүүд (pgAdmin 5050, RedisInsight 8001) нь `tools` profile-д байгаа тул тусад нь асаана:

```bash
docker compose -f docker/docker-compose.yml --profile tools up -d
```

## Өдөр тутмын ажиллагаа

```bash
pnpm dev          # бүх app-ийг watch горимоор асаах
pnpm build        # бүгдийг build хийх
pnpm typecheck    # TypeScript шалгах
pnpm lint         # ESLint
pnpm e2e          # end-to-end smoke test (доороос үз)
```

Database:

```bash
pnpm db:generate          # schema өөрчилсний дараа client дахин үүсгэх
pnpm db:migrate           # шинэ migration үүсгэх / ажиллуулах
pnpm db:studio            # Prisma Studio (DB browser)
pnpm docker:up            # infra асаах
pnpm docker:down          # infra унтраах
```

## Нэвтрэлт (Authentication)

Web аппын нэвтрэх хуудас: **http://localhost:5173/login** (и-мэйл + нууц үг). Нэвтрэлгүй бол бусад хуудас автоматаар `/login` руу шилжүүлнэ.

Систем **JWT (Bearer token)** ашигладаг:

- Token нь browser-ийн `localStorage`-д `m9m-auth` нэрээр хадгалагдана (zustand persist).
- Хүсэлт бүрт `Authorization: Bearer <token>` автоматаар нэмэгдэнэ.
- `401` хариу ирвэл автоматаар logout хийж `/login` руу шилжинэ.

### Эхний хэрэглэгч үүсгэх

Одоогоор web дээр **бүртгүүлэх (signup) хуудас байхгүй**, зөвхөн нэвтрэх форм байгаа. Тиймээс эхний хэрэглэгчээ API-аар үүсгэнэ (API асаалттай байх ёстой):

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "you@example.com",
    "name": "Your Name",
    "password": "yourpassword"
  }'
```

`register` нь хэрэглэгчид зориулж **workspace автоматаар үүсгээд** `{ accessToken, userId, workspaceId }` буцаана. Дараа нь http://localhost:5173/login дээр энэ и-мэйл/нууц үгээрээ нэвтэрнэ.

### Auth endpoint-ууд

| Method | Endpoint | Body | Тайлбар |
|--------|----------|------|---------|
| `POST` | `/api/v1/auth/register` | `{ email, name, password }` | Шинэ хэрэглэгч + workspace үүсгэх |
| `POST` | `/api/v1/auth/login` | `{ email, password }` | Нэвтрэх, токен авах |

> `/workflows`, `/nodes`, `/credentials` зэрэг бусад endpoint-ууд бүгд Bearer токен шаарддаг (`JwtAuthGuard`).

## End-to-end тест

`pnpm dev` асаалттай (Docker + migrate хийгдсэн) үед өөр terminal дээр:

```bash
pnpm e2e
```

Энэ скрипт нь stack-ийг бүхэлд нь шалгана: web холболт → API auth (register/login) → JWT guard → node registry → workflow CRUD → queue/worker execution → cleanup. Алхам бүрийг ✓/✗-ээр харуулж, бүгд амжилттай бол exit 0 буцаана.

Тохиргоо (default утгууд):

```bash
API_URL=http://localhost:3000/api/v1 WEB_URL=http://localhost:5173 pnpm e2e
```

## Орчны хувьсагч (.env)

Гол утгууд (`/.env`, `.env.example`-аас хуулна):

| Хувьсагч | Тайлбар |
|----------|---------|
| `DATABASE_URL` | PostgreSQL холболт |
| `REDIS_HOST` / `REDIS_PORT` | BullMQ queue |
| `JWT_SECRET` | Auth токен (≥32 тэмдэгт) |
| `ENCRYPTION_KEY` | Credential vault (32 байт) |
| `MINIO_*` | Object storage |

> `packages/database/.env` нь root `.env` руу symlink хийгдсэн тул Prisma команд (`migrate`, `studio`) `DATABASE_URL`-ийг автоматаар олно.

## Түгээмэл алдаа

**`isolated-vm` compile алдаа (C++20 required)** — Node-ийн хувилбар хэт шинэ. Энэ project `isolated-vm@6.1.2` ашигладаг бөгөөд Node 22/24-д бэлэн binary-тэй. `pnpm install` дахин ажиллуул.

**`turbo: command not found`** — dependencies суугаагүй. `pnpm install`.

**`Cannot find module dist/main`** — хуучирсан `.tsbuildinfo`. `rm -f apps/*/tsconfig*.tsbuildinfo` дараа нь `pnpm dev`.

**`@prisma/client did not initialize`** — `pnpm db:generate` ажиллуулаагүй.

**`Environment variable not found: DATABASE_URL`** — `.env` байхгүй эсвэл `packages/database/.env` symlink алга. `cp .env.example .env`.

**`pnpm docker:up` алдаа** — Docker Desktop асаалтгүй байна.
