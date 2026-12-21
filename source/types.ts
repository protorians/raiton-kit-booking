/**
 * Public domain types of @raiton/kit-booking.
 * ORM agnostic: optional Raiton Bolts are reached through injected hooks only.
 */

export const CAPABILITIES = [
  "foundation",
  "availability",
  "calendars",
  "resources",
  "bookings",
  "deposits",
  "no-show",
] as const

export type CapabilityId = (typeof CAPABILITIES)[number]

export const CAPABILITY_CODES = {
  "foundation": "001",
  "availability": "002",
  "calendars": "003",
  "resources": "004",
  "bookings": "005",
  "deposits": "006",
  "no-show": "007",
} as const

export type CapabilityCode = (typeof CAPABILITY_CODES)[CapabilityId]
export type CapabilityInput = CapabilityId | CapabilityCode | string

export interface CapabilityDefinition {
  id: CapabilityId
  code: CapabilityCode
  label: string
  summary: string
  requires: readonly CapabilityId[]
  aliases: readonly string[]
  routes: readonly string[]
  commands: readonly string[]
  mcpTools: readonly string[]
  events: readonly string[]
}

export const CAPABILITY_DEFINITIONS = [
  {
    id: "foundation",
    code: "001",
    label: "Foundation",
    summary: "Noyau, configuration, adaptateur, plugin, santé, audit, événements et CLI.",
    requires: [],
    aliases: ["core", "socle"],
    routes: ["/booking/health"],
    commands: ["raiton kit-booking doctor"],
    mcpTools: [],
    events: [],
  },
  {
    id: "availability",
    code: "002",
    label: "Availability",
    summary: "Cr\u00e9neaux, r\u00e8gles, fuseaux, exceptions et capacit\u00e9.",
    requires: ["foundation"],
    aliases: ["slots", "disponibilites", "disponibilit\u00e9s"],
    routes: ["/booking/availability"],
    commands: ["raiton kit-booking availability"],
    mcpTools: ["booking.availability"],
    events: ["booking.availability.computed"],
  },
  {
    id: "calendars",
    code: "003",
    label: "Calendars",
    summary: "Calendriers par ressource, synchronisation externe et permissions.",
    requires: ["foundation", "availability"],
    aliases: ["calendar", "calendriers"],
    routes: ["/booking/calendars"],
    commands: ["raiton kit-booking calendars"],
    mcpTools: ["booking.calendars"],
    events: ["booking.calendar.created", "booking.calendar.synced"],
  },
  {
    id: "resources",
    code: "004",
    label: "Resources",
    summary: "Ressources r\u00e9servables, attributs, capacit\u00e9 et tarifs.",
    requires: ["foundation", "availability"],
    aliases: ["resource", "ressources"],
    routes: ["/booking/resources"],
    commands: ["raiton kit-booking resources"],
    mcpTools: ["booking.resources"],
    events: ["booking.resource.created"],
  },
  {
    id: "bookings",
    code: "005",
    label: "Bookings",
    summary: "R\u00e9servations, verrouillage, confirmation, modification, annulation et rappels.",
    requires: ["foundation", "calendars"],
    aliases: ["reservation", "reservations", "r\u00e9servations"],
    routes: ["/booking/bookings"],
    commands: ["raiton kit-booking bookings"],
    mcpTools: ["booking.bookings"],
    events: ["booking.created", "booking.confirmed", "booking.cancelled"],
  },
  {
    id: "deposits",
    code: "006",
    label: "Deposits",
    summary: "Acomptes, paiements, remboursements et politique d'annulation.",
    requires: ["foundation", "bookings"],
    aliases: ["deposit", "acompte", "acomptes"],
    routes: ["/booking/deposits"],
    commands: ["raiton kit-booking deposits"],
    mcpTools: ["booking.deposits"],
    events: ["booking.deposit.paid", "booking.deposit.refunded"],
  },
  {
    id: "no-show",
    code: "007",
    label: "No-show",
    summary: "D\u00e9tection, frais, liste d'attente et politique de r\u00e9cup\u00e9ration.",
    requires: ["foundation", "bookings"],
    aliases: ["noshow", "no_show", "liste-attente"],
    routes: ["/booking/no-show"],
    commands: ["raiton kit-booking no-show"],
    mcpTools: ["booking.no-show"],
    events: ["booking.no-show.detected", "booking.no-show.fee-charged"],
  },
] as const

export interface BaseRecord {
  id: string
  createdAt: string
  updatedAt: string
  tenantId?: string | null
}

export interface Audit extends BaseRecord {
  actorId?: string | null
  resourceType: string
  resourceId: string
  action: string
  decision: string
  correlationId?: string | null
  at: string
  metadata?: Record<string, unknown>
  signature?: string | null
}

export interface BookingContext {
  actorId?: string | null
  tenantId?: string | null
  correlationId?: string | null
  requestId?: string | null
  ip?: string | null
  metadata?: Record<string, unknown>
}

export interface BookingHooks {
  payments?: { capture?(input: any): Promise<any> | any; refund?(input: any): Promise<any> | any }
  storage?: { put?(input: any): Promise<any> | any; remove?(reference: string): Promise<void> | void; resolveUrl?(reference: string): Promise<string> | string }
  search?: { index?(document: any): Promise<void> | void; remove?(id: string): Promise<void> | void; query?(input: any): Promise<any> | any }
  notify?: { send?(message: {channel: string; template: string; to?: string | null; data?: Record<string, unknown>}): Promise<void> | void }
  workflow?: { start?(input: any): Promise<any> | any }
  compliance?: { evidence?(entry: any): Promise<void> | void }
  vault?: { encrypt?(value: unknown, input: {tenantId?: string | null; purpose: string}): Promise<unknown> | unknown; sign?(value: unknown): Promise<string> | string }
  trust?: { verifyIdentity?(input: any): Promise<any> | any; screen?(input: any): Promise<any> | any }
  calendar?: { sync?(input: any): Promise<any> | any }
  teleconsultation?: { createSession?(input: any): Promise<any> | any }
  emailSync?: { fetch?(input: any): Promise<any> | any }
  omnichannel?: { send?(input: any): Promise<any> | any }
  delivery?: { publish?(input: any): Promise<void> | void }
  cache?: { get?(key: string): Promise<any> | any; set?(key: string, value: unknown, ttlSeconds?: number): Promise<void> | void; delete?(key: string): Promise<void> | void }
  [key: string]: unknown
}

export interface BookingPersistenceConfig {
  orm?: "prisma" | "drizzle" | "typeorm" | "kysely" | "sequelize" | "generic"
  dialect: "postgres" | "mysql" | "sqlite"
  directory: string
  tablePrefix: string
  strategy: "row" | "schema" | "database"
  manifest: string
}

export interface BookingObservabilityConfig {
  logLevel: "debug" | "info" | "warn" | "error" | "silent"
  metrics: boolean
  traces: boolean
}

export interface BookingQuotasConfig {
  maxRecords: number
  maxRequestsPerMinute: number
}

export interface BookingAvailabilityConfig {
  slotMinutes: number
  maxAdvanceDays: number
  timezone: string
}
export interface BookingBookingsConfig {
  pendingHoldMinutes: number
  allowOverbook: boolean
  requireDeposit: boolean
  maxPartySize: number
  reminderHoursBefore: Array<number>
}
export interface BookingDepositsConfig {
  defaultPercent: number
  freeCancelHours: number
  lateCancelRetainPercent: number
  currency: string
}
export interface BookingNoshowConfig {
  graceMinutes: number
  feeAmount: number
  feeCurrency: string
  waitlistEnabled: boolean
  waitlistOfferMinutes: number
}
export interface BookingCalendarsConfig {
  externalSyncEnabled: boolean
}

export interface BookingConfig {
  capabilities: CapabilityId[]
  multiTenant: boolean
  currency: string
  defaultLocale: string
  defaultRegion: string
  persistence: BookingPersistenceConfig
  secrets: { signingKeyEnv: string; encryptionKeyEnv: string }
  observability: BookingObservabilityConfig
  quotas: BookingQuotasConfig
  availability: BookingAvailabilityConfig
  bookings: BookingBookingsConfig
  deposits: BookingDepositsConfig
  noShow: BookingNoshowConfig
  calendars: BookingCalendarsConfig
}

export interface BookingConfigInput {
  capabilities?: CapabilityInput[] | string
  multiTenant?: boolean
  currency?: string
  defaultLocale?: string
  defaultRegion?: string
  persistence?: Partial<BookingPersistenceConfig>
  secrets?: Partial<{ signingKeyEnv: string; encryptionKeyEnv: string }>
  observability?: Partial<BookingObservabilityConfig>
  quotas?: Partial<BookingQuotasConfig>
  availability?: Partial<BookingAvailabilityConfig>
  bookings?: Partial<BookingBookingsConfig>
  deposits?: Partial<BookingDepositsConfig>
  noShow?: Partial<BookingNoshowConfig>
  calendars?: Partial<BookingCalendarsConfig>
  adapter?: unknown
  hooks?: BookingHooks
  [key: string]: unknown
}

export interface RepositoryQuery {
  limit?: number
  offset?: number
  orderBy?: string
  order?: "asc" | "desc"
}

export interface Repository<T extends BaseRecord> {
  findById(id: string): Promise<T | null>
  findOne(where: Partial<T>): Promise<T | null>
  findMany(where?: Partial<T>, query?: RepositoryQuery): Promise<T[]>
  count(where?: Partial<T>): Promise<number>
  create(data: Omit<T, "id" | "createdAt" | "updatedAt"> & Partial<Pick<T, "id" | "createdAt" | "updatedAt">>): Promise<T>
  update(id: string, patch: Partial<T>): Promise<T | null>
  delete(id: string): Promise<boolean>
  clear(): Promise<void>
}

export const ADAPTER_COLLECTIONS = [
  "resources",
  "calendars",
  "availabilityRules",
  "availabilityExceptions",
  "bookings",
  "slotLocks",
  "deposits",
  "noShowPolicies",
  "noShowRecords",
  "waitlistEntries",
  "audits",
] as const

export type AdapterCollection = (typeof ADAPTER_COLLECTIONS)[number]

export interface KitBookingAdapter {
  readonly name: string
  readonly version: string
  readonly capabilities: CapabilityId[]
  resources: Repository<any>
  calendars: Repository<any>
  availabilityRules: Repository<any>
  availabilityExceptions: Repository<any>
  bookings: Repository<any>
  slotLocks: Repository<any>
  deposits: Repository<any>
  noShowPolicies: Repository<any>
  noShowRecords: Repository<any>
  waitlistEntries: Repository<any>
  audits: Repository<any>
  transaction<T>(fn: (adapter: KitBookingAdapter) => Promise<T>): Promise<T>
}

export interface BookingHealthCheck {
  name: string
  status: "pass" | "warn" | "fail"
  message?: string
  remediation?: string
}

export interface BookingHealthReport {
  status: "healthy" | "degraded" | "unhealthy"
  adapter: string
  adapterVersion: string
  capabilities: CapabilityId[]
  pendingMigrations: string[]
  checks: BookingHealthCheck[]
}

export interface BookingService {
  execute(action: string, input: any, ctx: BookingContext): Promise<unknown>
}

export * from "./domain-types.ts"
