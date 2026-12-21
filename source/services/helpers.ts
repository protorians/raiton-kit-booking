import {type BaseRecord, type Repository} from "../types.ts"
import {BOOKING_ERRORS, BookingError} from "../errors.ts"

export function roundHalfUp(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.floor(value + 0.5)
}

export function assertInteger(value: unknown, field: string, options: {min?: number; max?: number} = {}): number {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value, hint: `${field} doit être un entier.`})
  }
  if (options.min !== undefined && value < options.min) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value, min: options.min})
  if (options.max !== undefined && value > options.max) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value, max: options.max})
  return value
}

export function assertPositiveInteger(value: unknown, field: string, max?: number): number {
  return assertInteger(value, field, {min: 1, ...(max !== undefined ? {max} : {})})
}

export function assertNonNegativeInteger(value: unknown, field: string, max?: number): number {
  return assertInteger(value, field, {min: 0, ...(max !== undefined ? {max} : {})})
}

export function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value})
  return value.trim()
}

export function assertOptionalString(value: unknown, field: string): string | null {
  if (value === undefined || value === null || String(value).trim() === "") return null
  return assertNonEmptyString(value, field)
}

export function normalizeCurrency(value: unknown, field = "currency"): string {
  const currency = String(value ?? "").trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value})
  return currency
}

export function normalizeCode(value: unknown, field: string): string {
  const code = assertNonEmptyString(value, field).toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value})
  return code
}

export function normalizeEmail(value: unknown, field = "email"): string {
  const email = assertNonEmptyString(value, field).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value})
  return email
}

export function normalizeLocale(value: unknown, field = "locale"): string {
  const locale = assertNonEmptyString(value, field)
  if (!/^[a-zA-Z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale)) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value})
  return locale
}

export function normalizeDate(value: unknown, field: string): string {
  const parsed = typeof value === "number" ? value : Date.parse(String(value ?? ""))
  if (!Number.isFinite(parsed)) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value, hint: "Date ISO 8601 attendue."})
  return new Date(parsed).toISOString()
}

export function normalizeStringArray(value: unknown, field: string): string[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new BookingError(BOOKING_ERRORS.VALIDATION_FAILED, {field, value})
  return [...new Set(value.map(entry => assertNonEmptyString(entry, field)))]
}

export async function scopedFind<T extends BaseRecord>(repository: Repository<T>, id: string, tenantId: string | null): Promise<T | null> {
  const record = await repository.findById(id)
  if (!record) return null
  if ((record.tenantId ?? null) !== (tenantId ?? null)) return null
  return record
}

export async function scopedFindOne<T extends BaseRecord>(repository: Repository<T>, where: Partial<T>, tenantId: string | null): Promise<T | null> {
  const record = await repository.findOne(where)
  if (!record) return null
  if ((record.tenantId ?? null) !== (tenantId ?? null)) return null
  return record
}

export function paginate<T>(items: T[], query: {limit?: number; offset?: number} = {}): T[] {
  const offset = Math.max(0, query.offset ?? 0)
  const limit = query.limit === undefined ? items.length : Math.max(0, query.limit)
  return items.slice(offset, offset + limit)
}

const FORBIDDEN_CARD_KEYS = new Set(["card","cardnumber","card_number","pan","primaryaccountnumber","cvv","cvc","cvv2","cid","securitycode","security_code","expiry","expiration","expirationdate","exp_month","expmonth","exp_year","expyear","cardholder","cardholdername","trackdata","track_data"])

export function assertNoCardData(value: unknown, path = "payload", depth = 0): void {
  if (depth > 8 || value === null || value === undefined) return
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoCardData(entry, `${path}[${index}]`, depth + 1))
    return
  }
  if (typeof value !== "object") return
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const normalized = key.trim().toLowerCase().replace(/[-\s]/g, "_")
    if (FORBIDDEN_CARD_KEYS.has(normalized) || FORBIDDEN_CARD_KEYS.has(normalized.replace(/_/g, ""))) {
      throw new BookingError(((BOOKING_ERRORS as any).PCI_VIOLATION ?? BOOKING_ERRORS.VALIDATION_FAILED), {field: `${path}.${key}`, hint: "Utilisez un jeton de paiement."})
    }
    if (entry && typeof entry === "object") assertNoCardData(entry, `${path}.${key}`, depth + 1)
  }
}

export function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}
