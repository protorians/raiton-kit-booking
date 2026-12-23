# Changelog

All notable changes to @raiton/kit-booking are documented here.

## 0.1.0-beta.2 — 2026-12-23

### Added

- Decorated mountable artifacts (controllers, CQRS handlers, GraphQL resolvers, MCP servers, schedulers and queue processors) with `@Hookable()` so host applications can observe them with `@HookFor` hooks, plus `tests/hookable.test.ts`.

### Changed

- Raised the Raiton target framework range to `6.23.2-beta.51` across the manifest, configuration and documentation.
- Aligned bilingual documentation with English as the default version.

## 0.1.0-beta.1

### Added

- Complete booking kit foundation: fail-closed capabilities (foundation, availability, calendars, resources, bookings, deposits, no-show), configuration validation, secrets, adapter contract, deterministic memory adapter, plugin, Artifact Bridge and health checks.
- Stable `BOOKING_*` error catalogue with bilingual documentation.
- Domain services: Availability computes slots from weekly rules, timezone, exceptions and existing bookings, respecting resource capacity.; Slot locks are atomic and serialized; concurrent attempts on the same slot yield exactly one booking and the others fail with `SLOT_UNAVAILABLE`.; Bookings are idempotent by key, reject past starts, and support confirm, reschedule, complete and cancel transitions.; Deposits are requested per policy and paid through the payments hook; cancellation refunds or forfeits according to notice period.; No-show detection requires the grace period to elapse, records fees, allows contestation and resolution, and can notify waitlisted customers when a slot frees.
- Schema-first CQRS contracts/handlers, HTTP contracts, guarded controller, MCP server, agent tools, GraphQL resolver, Studio resources and capability-filtered jobs.
- Persistence model/generator (Postgres, MySQL, SQLite) and CLI (`init|seed|doctor|capabilities|generate`).
- Bilingual README/docs, `AGENTS.md`, `llms.txt` and deterministic test suite (15 tests).

## 0.0.1

### Added

- Initialisation of the @raiton/kit-booking package and repository.
