# Smart Canteen Management System

A solo, Codex-assisted academic project for C-DAC PGCP-AC at MET Nashik. The goal is a responsive canteen application where students, teachers, and general customers can find available food and staff can manage orders through pickup.

## Current status

Documentation and release workflow are in place. A v0.0.90 UI scaffold and Flyway schema baseline are also present:

- **Frontend** (`frontend/`): React + Vite + Tailwind with registration, login, menu search/filters, and administrator category/item CRUD. Runs in local mock mode by default.
- **Backend** (`backend/`): Spring Boot shell plus Flyway migrations for `users`, `categories`, and `menu_items`, with a demo catalog seed.
- **Database**: `docker compose up -d db` starts PostgreSQL for local migrations.

JWT API controllers and full server persistence are still planned. [Release evidence and current progress](PROGRESS.md) · [Documentation workflow](.github/workflows/docs.yml)

### Quick start · frontend demo

```bash
cd frontend
npm install
npm run dev
```

Mock accounts: `student@smartcanteen.local` / `Student@12345` and `admin@smartcanteen.local` / `Admin@12345`.

## First submission target · v0.0.90

The planned demo follows two users through the same menu.

1. A customer registers, signs in with JWT authentication, and browses, searches, and filters food by category and availability on a responsive interface.
2. A privately provisioned administrator creates, edits, and removes categories and menu items, and changes item availability. The customer can then see the persisted changes.

The planned stack is React and Tailwind CSS, a Java 21 Spring Boot backend built with Maven, and PostgreSQL managed by Flyway migrations. The milestone calls for a reproducible demo from a clean checkout. Cart, checkout, verified payments, kitchen work, and pickup follow the first submission.

## Project documents

| To find | Open |
| --- | --- |
| Approved scope, roles, business rules, and development workflow | [Contributor guide](AGENTS.md) |
| The goal and acceptance check for each micro-version | [Development backlog](TODO.md) |
| Verified release evidence, pending decisions, and the next action | [Progress record](PROGRESS.md) |
| What changed in each release | [Changelog](CHANGELOG.md) |
