import {AsyncLocalStorage} from "node:async_hooks"
import {
  ADAPTER_COLLECTIONS,
  CAPABILITIES,
  type BaseRecord,
  type CapabilityId,
  type KitBookingAdapter,
  type Repository,
  type RepositoryQuery,
} from "../types.ts"
import {BOOKING_ERRORS, BookingError} from "../errors.ts"

type Data<T extends BaseRecord> = Omit<T, "id" | "createdAt" | "updatedAt"> & Partial<Pick<T, "id" | "createdAt" | "updatedAt">>

function clone<T>(value: T): T {
  if (typeof structuredClone === "function") return structuredClone(value)
  return JSON.parse(JSON.stringify(value))
}

function matches<T extends BaseRecord>(record: T, where?: Partial<T>): boolean {
  if (!where) return true
  for (const [key, expected] of Object.entries(where)) {
    if (expected === undefined) continue
    const actual = (record as any)[key]
    if (expected && typeof expected === "object") {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) return false
    } else if (actual !== expected) return false
  }
  return true
}

function compareRecords<T extends BaseRecord>(left: T, right: T, orderBy?: string): number {
  if (!orderBy) return 0
  const a = (left as any)[orderBy]
  const b = (right as any)[orderBy]
  if (a === b) return 0
  return a > b ? 1 : -1
}

export class MemoryRepository<T extends BaseRecord> implements Repository<T> {
  private readonly records = new Map<string, T>()

  async findById(id: string): Promise<T | null> {
    const record = this.records.get(id)
    return record ? clone(record) : null
  }

  async findOne(where: Partial<T>): Promise<T | null> {
    for (const record of this.records.values()) if (matches(record, where)) return clone(record)
    return null
  }

  async findMany(where?: Partial<T>, query: RepositoryQuery = {}): Promise<T[]> {
    let items = [...this.records.values()].filter(record => matches(record, where))
    if (query.orderBy) {
      const direction = query.order === "desc" ? -1 : 1
      items = items.sort((left, right) => direction * compareRecords(left, right, query.orderBy))
    }
    const offset = Math.max(0, query.offset ?? 0)
    const limit = query.limit === undefined ? items.length : Math.max(0, query.limit)
    return items.slice(offset, offset + limit).map(clone)
  }

  async count(where?: Partial<T>): Promise<number> {
    return [...this.records.values()].filter(record => matches(record, where)).length
  }

  async create(data: Data<T>): Promise<T> {
    const now = new Date().toISOString()
    const record = {
      ...clone(data),
      id: data.id ?? crypto.randomUUID(),
      createdAt: data.createdAt ?? now,
      updatedAt: data.updatedAt ?? now,
    } as T
    this.records.set(record.id, record)
    return clone(record)
  }

  async update(id: string, patch: Partial<T>): Promise<T | null> {
    const current = this.records.get(id)
    if (!current) return null
    const next = {...current, ...clone(patch), id, createdAt: current.createdAt, updatedAt: new Date().toISOString()} as T
    this.records.set(id, next)
    return clone(next)
  }

  async delete(id: string): Promise<boolean> {
    return this.records.delete(id)
  }

  async clear(): Promise<void> {
    this.records.clear()
  }

  snapshot(): Map<string, T> {
    return new Map([...this.records].map(([id, record]) => [id, clone(record)]))
  }

  restore(snapshot: Map<string, T>): void {
    this.records.clear()
    for (const [id, record] of snapshot) this.records.set(id, clone(record))
  }
}

/** Dependency-free adapter used for tests, examples and local development. */
export class MemoryKitBookingAdapter implements KitBookingAdapter {
  readonly name = "memory"
  readonly version = "0.1.0-beta.2"
  readonly capabilities: CapabilityId[] = [...CAPABILITIES]

  readonly resources = new MemoryRepository<any>()
  readonly calendars = new MemoryRepository<any>()
  readonly availabilityRules = new MemoryRepository<any>()
  readonly availabilityExceptions = new MemoryRepository<any>()
  readonly bookings = new MemoryRepository<any>()
  readonly slotLocks = new MemoryRepository<any>()
  readonly deposits = new MemoryRepository<any>()
  readonly noShowPolicies = new MemoryRepository<any>()
  readonly noShowRecords = new MemoryRepository<any>()
  readonly waitlistEntries = new MemoryRepository<any>()
  readonly audits = new MemoryRepository<any>()

  private queue: Promise<unknown> = Promise.resolve()
  private readonly txStore = new AsyncLocalStorage<MemoryKitBookingAdapter>()

  private repositories(): Array<MemoryRepository<any>> {
    return [(this as any).resources, (this as any).calendars, (this as any).availabilityRules, (this as any).availabilityExceptions, (this as any).bookings, (this as any).slotLocks, (this as any).deposits, (this as any).noShowPolicies, (this as any).noShowRecords, (this as any).waitlistEntries, (this as any).audits]
  }

  async transaction<T>(fn: (adapter: KitBookingAdapter) => Promise<T>): Promise<T> {
    const active = this.txStore.getStore()
    if (active === this) {
      const repositories = this.repositories()
      const snapshots = repositories.map(repository => repository.snapshot())
      try {
        return await fn(this)
      } catch (error) {
        repositories.forEach((repository, index) => repository.restore(snapshots[index]))
        throw error
      }
    }
    const run = async (): Promise<T> => {
      const repositories = this.repositories()
      const snapshots = repositories.map(repository => repository.snapshot())
      try {
        return await this.txStore.run(this, () => fn(this))
      } catch (error) {
        repositories.forEach((repository, index) => repository.restore(snapshots[index]))
        throw error
      }
    }
    const next = this.queue.then(run, run)
    this.queue = next.then(() => undefined, () => undefined)
    return next
  }
}

const REPOSITORY_METHODS = ["findById", "findOne", "findMany", "count", "create", "update", "delete", "clear"]

export function validateKitBookingAdapter(adapter: KitBookingAdapter | null | undefined): void {
  if (!adapter) throw new BookingError(BOOKING_ERRORS.ADAPTER_MISSING)
  const missing: string[] = []
  for (const collection of ADAPTER_COLLECTIONS) {
    const repository = (adapter as any)[collection]
    if (!repository || typeof repository !== "object") {
      missing.push(String(collection))
      continue
    }
    for (const method of REPOSITORY_METHODS) {
      if (typeof repository[method] !== "function") missing.push(`${String(collection)}.${method}`)
    }
  }
  if (typeof (adapter as any).transaction !== "function") missing.push("transaction")
  if (!Array.isArray(adapter.capabilities)) missing.push("capabilities")
  if (missing.length) {
    throw new BookingError(BOOKING_ERRORS.ADAPTER_INCOMPLETE, {
      adapter: adapter.name ?? "unknown",
      missing,
      hint: "Implémentez les opérations manquantes ou utilisez l'adaptateur mémoire.",
    })
  }
}
