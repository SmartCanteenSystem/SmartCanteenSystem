# Smart Canteen Management System

A solo, Codex-assisted academic project for C-DAC PGCP-AC at MET Nashik. The goal is a responsive canteen application where students, teachers, and general customers can find available food and staff can manage orders through pickup.

## Current status

The repository is in its documentation phase. Reviewers can inspect the 300-version roadmap, trace completed work to tagged releases, and see the GitHub Actions check that validates required documentation on pull requests. Application implementation and the runnable demo are planned. [Release evidence and current progress](PROGRESS.md) · [Documentation workflow](.github/workflows/docs.yml)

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
