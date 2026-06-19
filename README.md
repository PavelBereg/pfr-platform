# PFR Platform for Student Report

Полноценная веб-платформа для подготовки, сдачи и проверки учебных отчётов. PFR объединяет студента, преподавателя и администратора в одной системе: от задания и дедлайна до рецензирования, аналитики и генерации DOCX по ГОСТ.

## Возможности

| Студент | Преподаватель | Администратор |
| --- | --- | --- |
| Задания и календарь дедлайнов | Очередь собственных отчётов | Пользователи, группы и роли |
| Загрузка PDF, DOCX и ZIP | Фильтры по группе, дисциплине и статусу | Дисциплины и назначение преподавателей |
| Статусы, версии и комментарии | Комментарии и решение по работе | Задания и дедлайны |
| Повторная отправка после доработки | KPI и ролевая аналитика | Массовые операции, импорт и экспорт |
| AI-анализ структуры документа | Realtime-обновления | Общая аналитика платформы |
| Генерация DOCX по ГОСТ | Уведомления о событиях | Контроль связей и безопасное удаление |

Дополнительно реализованы JWT + refresh tokens, RBAC, поиск и пагинация, светлая/тёмная тема, адаптивный интерфейс, WebSocket, локальное файловое хранилище, seed-данные и автоматические тесты.

## Архитектура

```mermaid
flowchart TB
    subgraph Client["Клиентский слой — Next.js 14"]
        S["Student UI"]
        T["Teacher Review Center"]
        A["Admin CRM"]
        Z["Zustand stores + Providers"]
        S --> Z
        T --> Z
        A --> Z
    end

    subgraph API["Прикладной слой — Express + TypeScript"]
        REST["REST API /api"]
        WS["WebSocket /ws"]
        AUTH["Auth + RBAC"]
        DOMAIN["Reports · Tasks · Comments · Analytics"]
        GOST["ГОСТ generator + document analysis"]
        NOTIFY["Notifications"]
        REST --> AUTH --> DOMAIN
        REST --> GOST
        DOMAIN --> NOTIFY
    end

    subgraph Data["Слой данных"]
        ORM["Prisma ORM"]
        DB[("PostgreSQL 16")]
        FILES[("Local uploads / Docker volume")]
        ORM --> DB
    end

    Z -->|"HTTPS / JSON"| REST
    Z <-->|"Realtime events"| WS
    DOMAIN --> ORM
    DOMAIN --> FILES
    GOST --> FILES
    NOTIFY --> WS
```

### Поток сдачи отчёта

```mermaid
sequenceDiagram
    actor Student as Студент
    participant Web as Next.js
    participant API as Express API
    participant DB as PostgreSQL
    actor Teacher as Преподаватель

    Student->>Web: Выбирает задание и файл
    Web->>API: POST /api/reports (multipart/form-data)
    API->>DB: Report + ReportVersion + Insight
    API-->>Web: SUBMITTED
    API-->>Teacher: report.updated через WebSocket
    Teacher->>API: Комментарий и решение
    API->>DB: Статус + Comment + Notification
    API-->>Student: notification.created
    opt Требуется доработка
        Student->>API: POST /api/reports/:id/resubmit
        API->>DB: Новая версия отчёта
    end
```

### Развёртывание через Docker Compose

```mermaid
flowchart LR
    Browser["Browser :3000"] --> Web["dpo-web\nNext.js"]
    Web --> API["dpo-api :4000\nExpress + WebSocket"]
    API --> DB["dpo-postgres :5432\nPostgreSQL 16"]
    API --> Uploads[("uploads-data")]
    DB --> PgData[("postgres-data")]
```

## Технологический стек

| Слой | Технологии |
| --- | --- |
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS, Zustand, Recharts, React Hook Form |
| Backend | Express.js, TypeScript, Zod, JWT, Multer, WebSocket |
| Data | PostgreSQL 16, Prisma ORM |
| Documents | Python, python-docx, PyMuPDF |
| QA | Vitest, Testing Library, Supertest, Playwright |
| DevOps | Docker, Docker Compose, multi-stage Dockerfiles |

## Структура репозитория

```text
.
├── apps
│   ├── api
│   │   ├── assets/               # встроенный DOCX-шаблон
│   │   ├── prisma/               # schema.prisma и idempotent seed
│   │   ├── scripts/              # разбор PDF и генерация DOCX
│   │   ├── src
│   │   │   ├── common/           # ошибки, middleware, общие утилиты
│   │   │   ├── config/           # проверка переменных окружения
│   │   │   ├── modules/          # доменные REST-модули
│   │   │   └── realtime/         # WebSocket gateway
│   │   ├── tests/                # unit и integration
│   │   └── Dockerfile
│   └── web
│       ├── src
│       │   ├── app/               # Next.js App Router
│       │   ├── components/        # UI и доменные компоненты
│       │   ├── lib/               # API client и бизнес-утилиты
│       │   ├── providers/         # auth, theme, realtime
│       │   └── store/             # Zustand stores
│       └── Dockerfile
├── tests/e2e/                     # пользовательские сценарии Playwright
├── docker-compose.yml
├── playwright.config.ts
├── package.json
└── .env.example
```

## Быстрый запуск через Docker

### Требования

- Docker Desktop с Docker Compose v2;
- свободные порты `3000`, `4000` и `5432`;
- рекомендуется не менее 4 ГБ доступной памяти.

### Запуск

```bash
docker compose up --build
```

При первом запуске API автоматически:

1. ожидает готовности PostgreSQL;
2. генерирует Prisma Client;
3. синхронизирует схему командой `prisma db push`;
4. безопасно выполняет seed;
5. запускается на порту `4000`.

Откройте:

- приложение: <http://localhost:3000>;
- healthcheck API: <http://localhost:4000/api/health>;
- проверка API и базы: <http://localhost:4000/api/ready>.

Остановка контейнеров:

```bash
docker compose down
```

Полная очистка локальных Docker-данных:

```bash
docker compose down -v
```

> `down -v` удаляет локальную базу и загруженные файлы проекта.

## Demo-аккаунты

| Роль | Email | Пароль |
| --- | --- | --- |
| Студент | `student@dpo.local` | `Password123!` |
| Преподаватель | `teacher@dpo.local` | `Password123!` |
| Администратор | `admin@dpo.local` | `Password123!` |

Seed создаёт группы, дисциплины, задания, отчёты в разных статусах, версии, комментарии, уведомления и данные для аналитики.

## Локальная разработка

### Требования

- Node.js 20+;
- npm 10+;
- Docker только для PostgreSQL;
- Python 3 с `python-docx` и `PyMuPDF` для ГОСТ-генератора.

```bash
# 1. Установить зависимости
npm ci

# 2. Создать локальную конфигурацию
cp .env.example .env

# 3. Поднять PostgreSQL
npm run db:up

# 4. Подготовить Prisma и demo-данные
npm run prisma:generate --workspace @dpo/api
npm run db:push --workspace @dpo/api
npm run seed --workspace @dpo/api

# 5. Запустить frontend и backend
npm run dev
```

Отдельный запуск сервисов:

```bash
npm run dev:web
npm run dev:api
```

## Переменные окружения

| Переменная | Назначение | Значение по умолчанию |
| --- | --- | --- |
| `DATABASE_URL` | строка подключения PostgreSQL | `postgresql://postgres:postgres@localhost:5432/dpo_reports` |
| `JWT_ACCESS_SECRET` | подпись access token | demo-значение из `.env.example` |
| `JWT_REFRESH_SECRET` | подпись refresh token | demo-значение из `.env.example` |
| `JWT_ACCESS_EXPIRES_IN` | срок access token | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | срок refresh token | `7d` |
| `API_PORT` | порт backend | `4000` |
| `WEB_PORT` | порт frontend | `3000` |
| `NEXT_PUBLIC_API_URL` | публичный URL REST API | `http://localhost:4000/api` |
| `NEXT_PUBLIC_WS_URL` | публичный URL WebSocket | `ws://localhost:4000/ws` |
| `UPLOAD_DIR` | каталог загруженных файлов | `./uploads` |

Для production обязательно замените JWT-секреты и ограничьте доступ к PostgreSQL.

## Пользовательские маршруты

| Маршрут | Назначение |
| --- | --- |
| `/login`, `/register` | вход и регистрация |
| `/dashboard` | ролевая сводка и ближайшие дедлайны |
| `/reports`, `/reports/[id]` | отчёты, версии, preview, комментарии и review |
| `/tasks`, `/calendar` | задания и календарь дедлайнов |
| `/generator` | анализ исходника и генерация DOCX по ГОСТ |
| `/notifications` | фильтруемая лента уведомлений |
| `/analytics` | аналитика для текущей роли |
| `/teacher` | очередь и Review Center преподавателя |
| `/admin/users` | CRM пользователей, импорт, экспорт и bulk actions |
| `/admin/groups` | управление группами |
| `/admin/subjects` | дисциплины и преподаватели |
| `/admin/deadlines` | задания и дедлайны |
| `/settings` | профиль, тема и каналы уведомлений |

## API

Все защищённые REST-запросы используют `Authorization: Bearer <access_token>`. Refresh token хранится в `HttpOnly` cookie.

| Модуль | Основные endpoints |
| --- | --- |
| Health | `GET /api/health`, `GET /api/ready` |
| Auth | `POST /api/auth/register`, `login`, `refresh`, `logout`; `GET /api/auth/me` |
| Users | `GET/PATCH /api/users/me`, `GET /api/users` |
| Groups | `GET/POST /api/groups`, `PATCH/DELETE /api/groups/:id` |
| Subjects | `GET/POST /api/subjects`, `PATCH/DELETE /api/subjects/:id` |
| Tasks | `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id` |
| Reports | `GET/POST /api/reports`, `GET /api/reports/:id`, `POST .../resubmit`, `PATCH .../review` |
| Insights | `POST /api/reports/:id/insight/recalculate` |
| Comments | `GET /api/comments/:reportId`, `POST /api/comments` |
| Notifications | `GET /api/notifications`, `GET .../channels`, `PATCH .../read`, `PATCH .../read-all` |
| Analytics | `GET /api/analytics/overview` |
| Admin | `GET /api/admin/overview`, `deadlines`; CRUD, bulk, import/export пользователей |
| ГОСТ generator | `POST /api/gost-generator/analyze`, `POST /api/gost-generator/generate` |
| Realtime | `WS /ws?token=<access_token>` |

Realtime-события: `notification.created`, `notification.read`, `notification.read-all`, `report.updated`, `report.insight.updated`.

## Модель данных

```mermaid
erDiagram
    GROUP ||--o{ USER : contains
    USER ||--o{ SUBJECT : teaches
    SUBJECT ||--o{ TASK : includes
    TASK ||--o{ REPORT : receives
    USER ||--o{ REPORT : submits
    REPORT ||--o{ REPORT_VERSION : versions
    REPORT ||--o{ COMMENT : comments
    USER ||--o{ COMMENT : writes
    REPORT ||--o| REPORT_INSIGHT : analyzed
    USER ||--o{ NOTIFICATION : receives
    NOTIFICATION ||--o{ NOTIFICATION_DELIVERY : delivered_via
    USER ||--o{ REFRESH_TOKEN : owns
```

Исходная Prisma-схема находится в `apps/api/prisma/schema.prisma`.

## Тестирование

```bash
# Unit + integration для обоих workspace
npm test

# Проверка TypeScript / lint
npm run lint

# Production build
npm run build

# Установка браузера Playwright (один раз)
npm run test:e2e:install

# Полные пользовательские E2E-сценарии
npm run test:e2e

# E2E с видимым браузером
npm run test:e2e:headed
```

Покрытые E2E-потоки включают авторизацию, полный путь студента, загрузку и повторную отправку отчёта, teacher review, фильтры, realtime, уведомления, аналитику, ГОСТ-генератор, admin CRUD, массовые операции, адаптивность и темы.

## Проверка работоспособности

```bash
curl http://localhost:4000/api/health
curl http://localhost:4000/api/ready
docker compose ps
docker compose logs -f api web
```

Ожидаемые ответы API: `status: ok` для health и `status: ready` для ready.

## Частые проблемы

**Порт уже занят.** Остановите другой сервис на `3000`, `4000` или `5432`, либо измените проброс портов в `docker-compose.yml`.

**Старая схема или seed.** Выполните `docker compose down -v`, затем снова `docker compose up --build`.

**Frontend получает 401 после старой сессии.** Очистите cookies/local storage для `localhost` и войдите заново.

**Playwright не находит Chromium.** Выполните `npm run test:e2e:install`.

**Prisma сообщает о проблеме OpenSSL.** Используйте Dockerfile из проекта: API-образ основан на Debian и устанавливает OpenSSL явно.

## Безопасность

- DTO и query-параметры проверяются Zod-схемами;
- backend применяет RBAC и проверяет принадлежность отчётов преподавателю/студенту;
- разрешены только ожидаемые типы файлов размером до 20 МБ;
- имена загружаемых файлов нормализуются;
- refresh token хранится в `HttpOnly` cookie и сохраняется в БД только в виде hash;
- `.env`, uploads, build outputs и тестовые отчёты исключены из Git.

Проект предназначен для локальной демонстрации и учебного развёртывания. Перед публичным production-запуском включите HTTPS, `secure` cookies, внешнее объектное хранилище, rate limiting и production-секреты.
