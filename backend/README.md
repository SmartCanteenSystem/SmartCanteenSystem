# Smart Canteen backend

Spring Boot 3 / Java 21 modular-monolith shell with Flyway migrations for the v0.0.90 schema baseline.

## Database

Start PostgreSQL (Docker example from repo root):

```bash
docker compose up -d db
```

Default connection (see `src/main/resources/application.yml`):

- JDBC URL: `jdbc:postgresql://localhost:5432/smart_canteen`
- Username: `smartcanteen`
- Password: `smartcanteen`

## Migrations

| File | Purpose |
| --- | --- |
| `V1__create_users.sql` | Identity table and role constraint |
| `V2__create_categories.sql` | Menu categories |
| `V3__create_menu_items.sql` | Menu items with price and availability |
| `V4__seed_demo_catalog.sql` | Deterministic demo categories and items |

Flyway runs automatically on application startup.

## Run

Requires Maven Wrapper or a local Maven install:

```bash
cd backend
./mvnw spring-boot:run
```

On Windows PowerShell:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

API auth and catalog controllers are not implemented in this scaffold yet; the frontend currently uses local mock data until those endpoints land.
