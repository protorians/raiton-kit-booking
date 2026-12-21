import fs from "node:fs"
import path from "node:path"
import {
  MANIFEST_FILE,
  resolveBookingConfig,
  validateCapabilityComposition,
  validateBookingSecrets,
} from "./config.ts"
import {MemoryKitBookingAdapter, validateKitBookingAdapter} from "./adapters/memory.ts"
import {BOOKING_ERRORS, BookingError} from "./errors.ts"
import {KitEventPublisher, sanitizeBookingData} from "./events.ts"
import * as eventsModule from "./events.ts"
import {AvailabilityService, CalendarsService, ResourcesService, BookingsService, DepositsService, NoShowService} from "./services/domain.ts"
import type {
  Audit,
  CapabilityId,
  KitBookingAdapter,
  BookingConfig,
  BookingConfigInput,
  BookingContext,
  BookingHealthCheck,
  BookingHealthReport,
  BookingHooks,
  BookingService,
} from "./types.ts"

let providedAdapter: KitBookingAdapter | (() => KitBookingAdapter) | null = null
let lastKernel: KitBookingKernel | null = null

export function setKitBookingAdapter(adapter: KitBookingAdapter | (() => KitBookingAdapter) | null): void {
  providedAdapter = adapter
}

export function getKitBookingAdapter(): KitBookingAdapter {
  if (!providedAdapter) return new MemoryKitBookingAdapter()
  return typeof providedAdapter === "function" ? providedAdapter() : providedAdapter
}

export function getKitBookingKernel(): KitBookingKernel | null {
  return lastKernel
}

export function pendingMigrations(config: BookingConfig, workdir: string = process.cwd()): string[] {
  const orm = config.persistence.orm
  if (!orm) return []
  const manifestPath = path.join(workdir, config.persistence.manifest || MANIFEST_FILE)
  if (!fs.existsSync(manifestPath)) return [`${orm}:initial`]
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"))
    const declared = Array.isArray(manifest.capabilities) ? manifest.capabilities : []
    return config.capabilities.filter(capability => !declared.includes(capability)).map(capability => `${orm}:${capability}`)
  } catch {
    return [`${orm}:manifest-invalid`]
  }
}

function isResolvedConfig(value: unknown): value is BookingConfig {
  const candidate = value as BookingConfig | undefined
  return Boolean(candidate && Array.isArray(candidate.capabilities) && candidate.persistence && candidate.secrets && candidate.quotas)
}

export interface KitBookingKernelOptions {
  adapter?: KitBookingAdapter
  now?: () => number
  validateSecrets?: boolean
  hooks?: BookingHooks
  env?: NodeJS.ProcessEnv
}

export class KitBookingKernel {
  readonly config: BookingConfig
  readonly adapter: KitBookingAdapter
  readonly hooks: BookingHooks
  readonly events: KitEventPublisher






  readonly availability: AvailabilityService
  readonly calendars: CalendarsService
  readonly resources: ResourcesService
  readonly bookings: BookingsService
  readonly deposits: DepositsService
  readonly noShow: NoShowService
  readonly eventsModule = eventsModule

  private readonly clock: () => number
  private readonly metricCounters = new Map<string, {success: number; error: number}>()

  constructor(
    config: BookingConfig,
    adapter: KitBookingAdapter,
    clock: () => number = () => Date.now(),
    hooks: BookingHooks = {},
  ) {
    validateKitBookingAdapter(adapter)
    validateCapabilityComposition(config)
    const supported = new Set(adapter.capabilities.map(capability => String(capability)))
    const missing = config.capabilities.filter(capability => !supported.has(capability))
    if (missing.length) {
      throw new BookingError(BOOKING_ERRORS.ADAPTER_INCOMPLETE, {
        adapter: adapter.name,
        missingCapabilities: missing,
        supported: adapter.capabilities,
        hint: "Activez uniquement les capacités prises en charge ou régénérez l'adaptateur.",
      })
    }
    this.config = config
    this.adapter = adapter
    this.hooks = hooks
    this.clock = clock
    this.events = new KitEventPublisher()
    this.availability = new AvailabilityService(this)
    this.calendars = new CalendarsService(this)
    this.resources = new ResourcesService(this)
    this.bookings = new BookingsService(this)
    this.deposits = new DepositsService(this)
    this.noShow = new NoShowService(this)
  }

  now(): number { return this.clock() }
  iso(at?: number): string { return new Date(at ?? this.now()).toISOString() }

  tenantOf(ctx: BookingContext = {}): string | null {
    if (!this.config.multiTenant) return null
    if (!ctx.tenantId || !String(ctx.tenantId).trim()) {
      throw new BookingError(BOOKING_ERRORS.TENANT_REQUIRED, {hint: "Le mode multi-tenant exige un tenant résolu côté serveur."})
    }
    return String(ctx.tenantId)
  }

  assertCapability(capability: CapabilityId): void {
    if (!this.config.capabilities.includes(capability)) {
      throw new BookingError(BOOKING_ERRORS.CAPABILITY_DISABLED, {
        capability,
        active: this.config.capabilities,
        hint: "Activez la capacité dans la configuration ou via la CLI.",
      })
    }
  }

  serviceFor(capability: CapabilityId): BookingService {
    this.assertCapability(capability)
    switch (capability) {
      case "availability": return this.availability as unknown as BookingService
      case "calendars": return this.calendars as unknown as BookingService
      case "resources": return this.resources as unknown as BookingService
      case "bookings": return this.bookings as unknown as BookingService
      case "deposits": return this.deposits as unknown as BookingService
      case "no-show": return this.noShow as unknown as BookingService
      default: throw new BookingError(BOOKING_ERRORS.CAPABILITY_UNKNOWN, {capability})
    }
  }

  async emit(definition: {name: string; version?: number}, payload: Record<string, unknown>, ctx: BookingContext = {}): Promise<void> {
    const tenantId = this.config.multiTenant ? ctx.tenantId ?? null : null
    await this.events.publish(definition, payload, {
      tenantId,
      actorId: ctx.actorId ?? null,
      correlationId: ctx.correlationId ?? ctx.requestId ?? null,
    }, this.iso())
  }

  async audit(
    resourceType: string,
    resourceId: string,
    action: string,
    decision: string,
    ctx: BookingContext = {},
    metadata?: Record<string, unknown>,
  ): Promise<Audit> {
    const tenantId = this.config.multiTenant ? ctx.tenantId ?? null : null
    const safeMetadata = metadata ? sanitizeBookingData(metadata) as Record<string, unknown> : undefined
    let signature: string | null = null
    if (this.hooks.vault?.sign) {
      try {
        const signed = await this.hooks.vault.sign({resourceType, resourceId, action, decision, tenantId, metadata: safeMetadata})
        if (typeof signed === "string" && signed.length) signature = signed
      } catch { /* optional signer */ }
    }
    const audit = await this.adapter.audits.create({
      tenantId,
      actorId: ctx.actorId ?? null,
      resourceType,
      resourceId,
      action,
      decision,
      correlationId: ctx.correlationId ?? ctx.requestId ?? null,
      at: this.iso(),
      metadata: safeMetadata,
      signature,
    })
    await this.emit(eventsModule.AuditRecorded, {
      entityId: audit.id,
      data: {resourceType, resourceId, action, decision},
    }, ctx)
    if (this.hooks.compliance?.evidence) {
      try {
        await this.hooks.compliance.evidence({
          resourceType, resourceId, action, decision,
          actorId: audit.actorId ?? null,
          tenantId: audit.tenantId ?? null,
          correlationId: audit.correlationId ?? null,
          metadata: audit.metadata,
        })
      } catch { /* optional evidence hook */ }
    }
    return audit
  }

  async notify(template: string, to: string | null | undefined, data?: Record<string, unknown>): Promise<void> {
    if (!this.hooks.notify?.send) return
    try {
      await this.hooks.notify.send({channel: "email", template, to: to ?? null, data: data ?? {}})
    } catch { /* optional notify hook */ }
  }

  async safeHook(name: string, fn: () => unknown): Promise<void> {
    if (!fn) return
    try { await fn() } catch { void name }
  }

  recordMetric(operation: string, outcome: "success" | "error"): void {
    if (!this.config.observability.metrics) return
    const current = this.metricCounters.get(operation) ?? {success: 0, error: 0}
    current[outcome] += 1
    this.metricCounters.set(operation, current)
  }

  async track<T>(operation: string, fn: () => Promise<T> | T): Promise<T> {
    try {
      const result = await fn()
      this.recordMetric(operation, "success")
      return result
    } catch (error) {
      this.recordMetric(operation, "error")
      throw error
    }
  }

  metrics(): {enabled: boolean; counters: Record<string, {success: number; error: number}>} {
    return {
      enabled: this.config.observability.metrics,
      counters: Object.fromEntries([...this.metricCounters.entries()].map(([key, value]) => [key, {...value}])),
    }
  }

  async health(): Promise<BookingHealthReport> {
    const checks: BookingHealthCheck[] = []
    checks.push({
      name: "adapter",
      status: this.adapter.name ? "pass" : "fail",
      message: `Adaptateur ${this.adapter.name} ${this.adapter.version}`,
    })
    const supported = new Set(this.adapter.capabilities.map(capability => String(capability)))
    for (const capability of this.config.capabilities) {
      checks.push(supported.has(capability)
        ? {name: `capability:${capability}`, status: "pass"}
        : {name: `capability:${capability}`, status: "fail", message: "Capacité non prise en charge par l'adaptateur"})
    }
    for (const name of [this.config.secrets.signingKeyEnv, this.config.secrets.encryptionKeyEnv]) {
      checks.push(process.env[name]
        ? {name: `secret:${name}`, status: "pass"}
        : {name: `secret:${name}`, status: "fail", message: `Secret ${name} absent`, remediation: `Définissez ${name} dans l'environnement.`})
    }
    const migrations = pendingMigrations(this.config)
    if (migrations.length > 0) {
      checks.push({
        name: "migrations",
        status: "warn",
        message: `Migrations en attente: ${migrations.join(", ")}`,
        remediation: `Exécutez \`raiton kit-booking generate\`.`,
      })
    }
    const failed = checks.some(check => check.status === "fail")
    const warned = checks.some(check => check.status === "warn")
    return {
      status: failed ? "unhealthy" : warned ? "degraded" : "healthy",
      adapter: this.adapter.name,
      adapterVersion: this.adapter.version,
      capabilities: [...this.config.capabilities],
      pendingMigrations: migrations,
      checks,
    }
  }
}

export function createKitBookingKernel(
  input: BookingConfigInput | BookingConfig,
  options: KitBookingKernelOptions = {},
): KitBookingKernel {
  const config = isResolvedConfig(input) ? input : resolveBookingConfig(input)
  if (options.validateSecrets !== false) validateBookingSecrets(config, options.env)
  const adapter = options.adapter ?? getKitBookingAdapter()
  return new KitBookingKernel(config, adapter, options.now, options.hooks)
}

/** Process-wide runtime consumed by handlers, controllers, MCP tools and CLI. */
export class KitBookingRuntime {
  private static _instance: KitBookingKernel | null = null

  static get current(): KitBookingKernel | null {
    return this._instance
  }

  static configure(input: BookingConfigInput | BookingConfig, options: KitBookingKernelOptions = {}): KitBookingKernel {
    const kernel = createKitBookingKernel(input, options)
    this._instance = kernel
    lastKernel = kernel
    return kernel
  }

  static use(kernel: KitBookingKernel): KitBookingKernel {
    this._instance = kernel
    lastKernel = kernel
    return kernel
  }

  static require(): KitBookingKernel {
    if (!this._instance) {
      throw new BookingError(BOOKING_ERRORS.ADAPTER_MISSING, {
        hint: "Montez le plugin ou appelez KitBookingRuntime.configure() avant utilisation.",
      })
    }
    return this._instance
  }

  static reset(): void {
    this._instance = null
  }
}
