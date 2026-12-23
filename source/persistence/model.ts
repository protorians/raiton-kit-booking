export const MODEL_VERSION = 1
export const GENERATOR_VERSION = "0.1.0-beta.2"

export type EntityArtifact = "schema" | "model" | "repository" | "migration" | "adapter"
export type FieldType = "uuid" | "string" | "text" | "integer" | "number" | "boolean" | "timestamp" | "json" | "enum"
export type KitOrm = "prisma" | "drizzle" | "typeorm" | "kysely" | "sequelize" | "generic"
export type KitDialect = "postgres" | "mysql" | "sqlite"

export interface CanonicalField {
  name: string
  type: FieldType
  nullable?: boolean
  unique?: boolean
  index?: boolean
}

export interface CanonicalEntity {
  name: string
  table: string
  capability: string
  dependencies: string[]
  fields: CanonicalField[]
  constraints: string[]
  indexes: Array<{name: string}>
}

export interface GenerationOptions {
  workdir: string
  orm: KitOrm
  dialect: KitDialect
  capabilities?: string[]
  entities?: string[]
  artifacts?: EntityArtifact[]
  tablePrefix?: string
  tenantStrategy?: string
  directory?: string
  mode?: "create" | "patch"
}

export interface GeneratedFilePlan {
  path: string
  artifact: EntityArtifact
  capability: string
  entity: string
  content: string
  hash: string
  status: "create" | "update" | "conflict"
}

export interface GenerationPlan {
  orm: KitOrm
  dialect: KitDialect
  tablePrefix: string
  capabilities: string[]
  entities: string[]
  files: GeneratedFilePlan[]
}

export const DEFAULT_ARTIFACTS: EntityArtifact[] = ["schema", "model", "repository", "migration", "adapter"]

export const CANONICAL_ENTITIES: CanonicalEntity[] = [
  {
    name: "ResourceEntity",
    table: "resources",
    capability: "resources",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "CalendarEntity",
    table: "calendars",
    capability: "calendars",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "AvailabilityruleEntity",
    table: "availability_rules",
    capability: "availability",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "AvailabilityexceptionEntity",
    table: "availability_exceptions",
    capability: "availability",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "BookingEntity",
    table: "bookings",
    capability: "bookings",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "SlotlockEntity",
    table: "slot_locks",
    capability: "bookings",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "DepositEntity",
    table: "deposits",
    capability: "deposits",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "NoshowpolicieEntity",
    table: "no_show_policies",
    capability: "no-show",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "NoshowrecordEntity",
    table: "no_show_records",
    capability: "no-show",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
  {
    name: "WaitlistentrieEntity",
    table: "waitlist_entries",
    capability: "no-show",
    dependencies: [],
    fields: [
      {name: "id", type: "uuid"},
      {name: "tenant_id", type: "uuid", nullable: true},
      {name: "payload", type: "json"},
      {name: "created_at", type: "timestamp"},
      {name: "updated_at", type: "timestamp"},
    ],
    constraints: [],
    indexes: [{name: "tenant_id"}],
  },
]

export function entityForCapabilities(capabilities: string[]): CanonicalEntity[] {
  const enabled = new Set(capabilities)
  return CANONICAL_ENTITIES.filter(entity => entity.capability === "foundation" || enabled.has(entity.capability))
}
