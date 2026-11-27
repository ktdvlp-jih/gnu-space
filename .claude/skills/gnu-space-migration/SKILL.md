---
name: gnu-space-migration
description: Safely migrate the existing GNU-SPACE Spring Boot backend to NestJS while preserving PostgreSQL data, FastAPI AI, React Native behavior, and existing API contracts. Use for migration planning, implementation, cutover, or rollback preparation.
---

# GNU-SPACE Backend Migration Workflow

## Non-negotiable

Never begin by deleting or overwriting the Spring Boot backend. The target is a behavior-preserving replacement. Do not modify production data, reset the database, or deploy without approval.

## Step 1 — Establish the source of truth

Inspect the actual repository before making assumptions:

- top-level directories and git status
- Spring Boot controllers, services, repositories, DTOs, entities, security config
- Flyway SQL and migration history
- actual PostgreSQL schema and PostGIS metadata, where a safe read-only connection is available
- FastAPI routes, request/response schemas, DB access, fallback behavior
- React Native API client, env keys, response types and screens
- Docker Compose, Nginx, CI workflows and docs

Record facts as `verified`, `documented-only`, or `unknown`. Resolve conflicts by inspection, not guesswork.

## Step 2 — Build a migration inventory

Create or update a migration matrix with:

| Existing behavior | Source files | API contract | DB objects | Target Nest module | Verification |

At minimum cover auth/login, building list, name/alias search, building detail, department/room data, nearby spatial query, floor maps, and health checks.

For each endpoint record method, path, query/body, response JSON, status codes, error shape, auth requirement, sorting/default values and edge cases.

## Step 3 — Design the Nest target

Use the project's adopted NestJS + Fastify + Drizzle + pg + class-validator stack. Verify current versions and official docs before using framework APIs. Keep the architecture proportional; do not introduce microservices, queues, Redis, CQRS or event sourcing without a concrete requirement.

Define Module, Controller, Service and repository/data access boundaries. Keep the external API contract stable even when the internal design changes.

## Step 4 — Implement incrementally

Recommended order:

1. Bootstrap, configuration, health and DB connectivity
2. Auth and token compatibility
3. Building list and detail
4. Name and alias search
5. Floors
6. Nearby/PostGIS
7. Nginx/Compose/CI integration

Implement a vertical slice at a time. Add tests before moving to the next slice. Do not replace all modules in one unverified rewrite.

## Step 5 — Preserve database integrity

Inspect existing Flyway state and the real schema. Do not mutate old migration files or reset Flyway history. Before changing migration ownership, document the baseline and the single source of truth for future schema changes. Existing rows and IDs must remain stable unless a separately approved data migration says otherwise.

## Step 6 — Differential verification

Where the legacy service can still run, send identical requests to Spring Boot and NestJS with the same DB snapshot. Compare:

- status code
- response JSON keys, types, nulls and values
- default ordering and empty-result behavior
- auth behavior
- error response shape
- spatial result set and distance calculation

Mask only genuinely dynamic fields such as timestamps or tokens. Do not normalize away meaningful differences.

Add integration/e2e tests for the new implementation. Use safe test DBs or fixtures; never run destructive comparison tests against production.

## Step 7 — Cutover readiness

Before cutover verify all critical endpoints, mobile integration, AI service connectivity, logs, health endpoints, proxy routes, secrets handling, and rollback procedure. Keep Spring Boot source and a documented rollback path until acceptance.

## Required output

Report:

1. Inspected sources and unresolved unknowns
2. Migration inventory / endpoint coverage
3. Files changed
4. DB/migration impact
5. Test commands and actual results
6. Compatibility gaps
7. Rollback and remaining cutover steps

Never claim completion based only on compilation. Completion requires verified behavior for each in-scope endpoint.
