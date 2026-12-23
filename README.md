**English** | [Français](./README.fr.md)

# @raiton/kit-booking — Booking kit

> Availability, calendars, resources, atomic bookings, deposits and no-show management.

**Family**: Domain Kits  
**Target framework**: Raiton `6.23.2-beta.51`  
**Package version**: `0.1.0-beta.2`

## Quick start

```bash
bun add @raiton/kit-booking
bunx raiton kit-booking init --capabilities availability,calendars,resources,bookings,deposits,no-show --orm drizzle
export BOOKING_SIGNING_KEY="change-me"
export BOOKING_ENCRYPTION_KEY="change-me"
bunx raiton kit-booking doctor --json
```

```ts
import {
  KitBookingRuntime,
  MemoryKitBookingAdapter,
  createKitBookingKernel,
} from "@raiton/kit-booking"

const kernel = createKitBookingKernel(
  {capabilities: ["availability", "resources", "calendars", "bookings", "deposits"]},
  {adapter: new MemoryKitBookingAdapter()},
)
KitBookingRuntime.use(kernel)

const operator = {actorId: "operator-1"}
const resource = await kernel.resources.create({
  name: "Room A", capacity: 1, price: 5000, currency: "EUR", depositAmount: 1500,
}, operator)
const calendar = await kernel.calendars.create({
  resourceId: resource.id,
  name: "Main calendar",
  timezone: "UTC",
  rules: [1, 2, 3, 4, 5].map(dayOfWeek => ({dayOfWeek, start: "09:00", end: "17:00"})),
}, operator)
const slots = await kernel.availability.slots({
  calendarId: calendar.id,
  from: "2026-01-05T09:00:00.000Z",
  to: "2026-01-05T11:00:00.000Z",
}, operator)
const booking = await kernel.bookings.create({
  resourceId: resource.id,
  start: slots[0].start, end: slots[0].end,
  customerName: "Ada", customerEmail: "ada@example.test",
  idempotencyKey: "book-1",
}, operator)
```

## Artifact Bridge

The Kit is consumed through the Raiton **Artifact Bridge**, the default integration path. Its `package.json` declares:

```json
"raiton": { "artifacts": "./source/artifacts.ts" }
```

The bridge discovers and mounts `KitBookingPlugin`, the controller, CQRS handlers, MCP server, GraphQL resolver, jobs, HTTP contracts, agent tools, Studio resources and lifecycle events. Application code does not call `app.register(new KitBookingPlugin())` or wire surfaces manually. The programmatic plugin remains available through `@raiton/kit-booking/plugin`.

## Objective

`@raiton/kit-booking` assembles a booking vertical: bookable resources, calendars with external sync, availability rules and exceptions, slot computation, atomic slot locks and idempotent bookings, deposits with cancellation policy refunds or forfeiture, no-show detection with fees and contestation, and waitlist management.

It is **not** a complete vertical replacement for the downstream ecosystem modules; it orchestrates them. It does not reimplement auth, queues, events, scheduler, schema-first contracts, storage, search, notifications, payments or compliance.

## Capabilities

| Capability | What it provides | Requires | Surfaces |
|---|---|---|---|
| `foundation` | Kernel, configuration, adapter, plugin, diagnostic, CLI, audit and events. | — (foundation implicit) | REST, MCP, Studio |
| `availability` | Weekly rules, timezones, exceptions, slot duration and capacity. | — (foundation implicit) | REST, MCP, Studio |
| `calendars` | Per-resource calendars, external sync and permissions. | availability | REST, MCP, Studio |
| `resources` | Bookable resources, attributes, capacity and pricing. | availability | REST, MCP, Studio |
| `bookings` | Atomic slot locks, idempotent bookings, confirmation, reschedule, cancel and completion. | calendars | REST, MCP, Studio |
| `deposits` | Deposits, payment hook, refunds and cancellation policy forfeiture. | bookings | REST, MCP, Studio |
| `no-show` | Detection policy, fees, contestation, resolution and waitlist filling. | bookings | REST, MCP, Studio |

Dependencies are fail-closed: enabling a capability without its prerequisites raises `BOOKING_CAPABILITY_DEPENDENCY`. Codes (`001`, `002`, …) and aliases normalize to canonical ids. `foundation` is always enabled implicitly. A disabled capability mounts no route, table, command, MCP tool or Studio resource and rejects service calls with `BOOKING_CAPABILITY_DISABLED`.

## Configuration

The module reads `raiton-kit-booking.config.json` (or the `kitBooking` / `booking` key of `raiton.config.*`). Defaults are validated at startup:

```json
{
  "configVersion": 1,
  "capabilities": [
    "foundation",
    "availability",
    "calendars",
    "resources",
    "bookings",
    "deposits",
    "no-show"
  ],
  "multiTenant": false,
  "currency": "EUR",
  "bookings": {
    "slotMinutes": 30,
    "holdMinutes": 10,
    "allowPastBooking": false
  },
  "deposits": {
    "refundNoticeHours": 24
  },
  "noShow": {
    "graceMinutes": 15,
    "feeAmount": 2000
  },
  "persistence": {
    "dialect": "postgres",
    "directory": "source/booking",
    "tablePrefix": "booking_",
    "strategy": "row",
    "manifest": "raiton-kit-booking.persistence.json"
  },
  "secrets": {
    "signingKeyEnv": "BOOKING_SIGNING_KEY",
    "encryptionKeyEnv": "BOOKING_ENCRYPTION_KEY"
  },
  "observability": {
    "logLevel": "info",
    "metrics": false,
    "traces": false
  }
}
```

- Secrets come from `BOOKING_SIGNING_KEY` and `BOOKING_ENCRYPTION_KEY`; kernel creation validates them unless `validateSecrets: false` is passed explicitly, and the plugin validates them when enabled.
- Invalid values fail with `BOOKING_CONFIG_INVALID`.

## Key behaviors

- Availability computes slots from weekly rules, timezone, exceptions and existing bookings, respecting resource capacity.
- Slot locks are atomic and serialized; concurrent attempts on the same slot yield exactly one booking and the others fail with `SLOT_UNAVAILABLE`.
- Bookings are idempotent by key, reject past starts, and support confirm, reschedule, complete and cancel transitions.
- Deposits are requested per policy and paid through the payments hook; cancellation refunds or forfeits according to notice period.
- No-show detection requires the grace period to elapse, records fees, allows contestation and resolution, and can notify waitlisted customers when a slot frees.

## Contracts and surfaces

- **CQRS** — one command/query and one handler per action in `source/cqrs/contracts.ts` and `source/cqrs/handlers.ts`; REST, GraphQL, MCP, agents, Studio and CLI delegate to the same service methods.
- **REST** — schema-first TypeBox contracts in `source/http/contracts.ts`, `*_HTTP_CONTRACTS` and a guarded controller with public `GET /booking/health` and scoped JWT routes.
- **GraphQL** — optional guarded resolver delegating to the same services and context resolver.
- **MCP & agents** — one MCP tool and one agent tool per capability with explicit scopes; the server is also exposed through the Artifact Bridge.
- **Studio** — resources generated from the public contracts.
- **Jobs** — capability-filtered descriptors with deduplication keys, retry policy, DLQ and timeout.
- **Persistence** — ORM-agnostic adapter contract, deterministic memory adapter with snapshot transactions, and multi-dialect SQL/ORM skeleton generator.
- **CLI** — `raiton kit-booking init|seed|doctor|capabilities|generate` with readable and JSON output, stable exit codes, `--dry-run` and `--force`.

## Security and compliance

- Configuration, capabilities, dependencies, secrets and adapter completeness fail closed at startup.
- Every record is tenant-scoped in multi-tenant mode; foreign and absent records return the same not-found error.
- Every sensitive action writes an audit record with actor, tenant, resource, decision and correlation id; secrets and PII are redacted from events and audit metadata.
- Vault signing, compliance evidence, notifications, storage and provider hooks are optional and injected; metrics are opt-in and cost nothing when disabled.
- Deterministic tests inject a clock, fake secrets and in-memory adapters; no real secret is committed.

## Dependencies

Optional peers composed through injected hooks: `@raiton/payments`, `@raiton/notify`, `@raiton/workflow`, `@raiton/integrations`, `@raiton/compliance`. Static imports of optional peers are forbidden.

## Testing

```bash
bun install
bun run typecheck
bun test tests
```

The deterministic suite covers foundation, capabilities, multi-tenant isolation, domain flows, error codes, contracts, plugin, CLI and persistence (15 tests, memory adapter, injected clock and fake secrets).

## Deployment

- Mount the package through the Raiton Artifact Bridge; enable only required capabilities.
- Generate and apply persistence migrations with `raiton kit-booking generate`; use the memory adapter for tests and local demos.
- Set signing and encryption secrets from your secret manager; never commit them.

## Documentation

- [Error catalogue](./docs/errors.md) / [Catalogue d'erreurs](./docs/errors.fr.md)
- [AGENTS.md](./AGENTS.md) and [llms.txt](./llms.txt) for agents
- [Changelog](./CHANGELOG.md)

## License

MIT
