import crypto from "node:crypto"
import type {KitBookingKernel} from "../kernel.ts"
import {BOOKING_ERRORS, BookingError} from "../errors.ts"
import {
  assertNoCardData,
  assertNonEmptyString,
  assertNonNegativeInteger,
  assertOptionalString,
  assertPositiveInteger,
  isPlainObject,
  normalizeCurrency,
  normalizeDate,
  normalizeEmail,
  roundHalfUp,
  scopedFind,
} from "./helpers.ts"
import {
  AvailabilityComputed,
  CalendarCreated,
  CalendarSynced,
  ResourceCreated,
  Created as BookingCreated,
  Confirmed as BookingConfirmed,
  Cancelled as BookingCancelled,
  DepositPaid,
  DepositRefunded,
  NoShowDetected,
  NoShowFeeCharged,
} from "../events.ts"
import type {
  AvailabilityException,
  AvailabilityRule,
  BookingCalendar,
  BookingContext,
  BookingResource,
  CalendarBooking,
  Deposit,
  NoShowPolicy,
  NoShowRecord,
  SlotLock,
  WaitlistEntry,
} from "../types.ts"

function err(suffix: keyof typeof BOOKING_ERRORS, details?: Record<string, unknown>, message?: string): BookingError {
  return new BookingError(BOOKING_ERRORS[suffix], details, message)
}

function tenantOf(kernel: KitBookingKernel, ctx: BookingContext): string | null {
  return kernel.tenantOf(ctx)
}

function isTime(value: string): boolean {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)
}

function atMinutes(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00.000Z`)
}

export class ResourcesService {
  constructor(private readonly kernel: KitBookingKernel) {}
  private get adapter() { return this.kernel.adapter }

  async findRecord(resourceId: string, tenantId: string | null): Promise<BookingResource> {
    const resource = await scopedFind(this.adapter.resources, resourceId, tenantId)
    if (!resource) throw err("RESOURCE_NOT_FOUND", {resourceId})
    return resource
  }

  async create(input: any, ctx: BookingContext = {}): Promise<BookingResource> {
    this.kernel.assertCapability("resources")
    const tenantId = tenantOf(this.kernel, ctx)
    const name = assertNonEmptyString(input.name, "name")
    if (await this.adapter.resources.findOne({tenantId, name})) throw err("RESOURCE_CONFLICT", {name})
    const capacity = input.capacity === undefined ? 1 : assertPositiveInteger(input.capacity, "capacity")
    if (capacity > 10000) throw err("RESOURCE_INVALID", {field: "capacity", max: 10000})
    const price = input.price === undefined ? 0 : assertNonNegativeInteger(input.price, "price")
    const currency = normalizeCurrency(input.currency ?? this.kernel.config.currency)
    const depositAmount = input.depositAmount === undefined || input.depositAmount === null
      ? null : assertNonNegativeInteger(input.depositAmount, "depositAmount")
    if (input.active !== undefined && typeof input.active !== "boolean") throw err("RESOURCE_INVALID", {field: "active"})
    const resource = await this.adapter.resources.create({
      tenantId,
      name,
      capacity,
      attributes: isPlainObject(input.attributes) ? input.attributes : {},
      price,
      currency,
      depositAmount,
      active: input.active ?? true,
    })
    await this.kernel.audit("resource", resource.id, "create", "allow", ctx, {name, capacity})
    await this.kernel.emit(ResourceCreated, {entityId: resource.id, data: {capacity}}, ctx)
    return resource
  }

  async update(input: any, ctx: BookingContext = {}): Promise<BookingResource> {
    this.kernel.assertCapability("resources")
    const tenantId = tenantOf(this.kernel, ctx)
    const resource = await this.findRecord(input.resourceId, tenantId)
    const patch = isPlainObject(input.patch) ? input.patch : input
    const next: Partial<BookingResource> = {}
    if (patch.name !== undefined) next.name = assertNonEmptyString(patch.name, "name")
    if (patch.capacity !== undefined) next.capacity = assertPositiveInteger(patch.capacity, "capacity")
    if (patch.price !== undefined) next.price = assertNonNegativeInteger(patch.price, "price")
    if (patch.currency !== undefined) next.currency = normalizeCurrency(patch.currency)
    if (patch.depositAmount !== undefined) next.depositAmount = patch.depositAmount === null ? null : assertNonNegativeInteger(patch.depositAmount, "depositAmount")
    if (patch.attributes !== undefined) next.attributes = isPlainObject(patch.attributes) ? patch.attributes : {}
    if (patch.active !== undefined) next.active = Boolean(patch.active)
    const updated = (await this.adapter.resources.update(resource.id, next))!
    await this.kernel.audit("resource", resource.id, "update", "allow", ctx, {fields: Object.keys(next)})
    return updated
  }

  async get(resourceId: string, ctx: BookingContext = {}): Promise<BookingResource> {
    this.kernel.assertCapability("resources")
    return this.findRecord(resourceId, tenantOf(this.kernel, ctx))
  }

  async list(filters: {active?: boolean} = {}, ctx: BookingContext = {}): Promise<BookingResource[]> {
    this.kernel.assertCapability("resources")
    const tenantId = tenantOf(this.kernel, ctx)
    const where: any = {tenantId}
    if (filters.active !== undefined) where.active = filters.active
    const records = await this.adapter.resources.findMany(where)
    return records.sort((left: BookingResource, right: BookingResource) => left.name.localeCompare(right.name))
  }

  async execute(action: string, input: any, ctx: BookingContext = {}): Promise<unknown> {
    const data = input ?? {}
    switch (action) {
      case "create": return this.create(data, ctx)
      case "update": return this.update(data, ctx)
      case "get": return this.get(data.resourceId, ctx)
      case "list": return this.list(data, ctx)
      default: throw err("VALIDATION_FAILED", {field: "action", value: action})
    }
  }
}

export class AvailabilityService {
  constructor(private readonly kernel: KitBookingKernel) {}
  private get adapter() { return this.kernel.adapter }

  normalizeRule(rule: any, calendarId: string, tenantId: string | null): Omit<AvailabilityRule, "id" | "createdAt" | "updatedAt"> {
    if (!isPlainObject(rule)) throw err("AVAILABILITY_RULE_INVALID", {rule})
    const dayOfWeek = rule.dayOfWeek
    if (typeof dayOfWeek !== "number" || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      throw err("AVAILABILITY_RULE_INVALID", {field: "dayOfWeek", value: dayOfWeek})
    }
    const start = String(rule.start ?? "")
    const end = String(rule.end ?? "")
    if (!isTime(start) || !isTime(end) || start >= end) throw err("AVAILABILITY_RULE_INVALID", {field: "start/end", start, end})
    const existingId = rule.id ? String(rule.id) : undefined
    return {tenantId, calendarId, dayOfWeek, start, end, ...(existingId ? {id: existingId} : {})} as any
  }

  normalizeException(exception: any, calendarId: string, tenantId: string | null): Omit<AvailabilityException, "id" | "createdAt" | "updatedAt"> {
    if (!isPlainObject(exception)) throw err("AVAILABILITY_RULE_INVALID", {exception})
    const date = String(exception.date ?? "")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00.000Z`))) {
      throw err("AVAILABILITY_RULE_INVALID", {field: "date", value: date})
    }
    const closed = exception.closed === undefined ? false : Boolean(exception.closed)
    let start: string | null = null
    let end: string | null = null
    if (!closed) {
      start = String(exception.start ?? "")
      end = String(exception.end ?? "")
      if (!isTime(start) || !isTime(end) || start >= end) throw err("AVAILABILITY_RULE_INVALID", {field: "exception.start/end", start, end})
    }
    return {tenantId, calendarId, date, closed, start, end}
  }

  async setRules(input: any, ctx: BookingContext = {}): Promise<{calendarId: string; rules: AvailabilityRule[]; exceptions: AvailabilityException[]}> {
    this.kernel.assertCapability("availability")
    const tenantId = tenantOf(this.kernel, ctx)
    const calendar = await this.kernel.calendars.findRecord(input.calendarId, tenantId)
    if (!Array.isArray(input.rules)) throw err("AVAILABILITY_RULE_INVALID", {field: "rules", hint: "Tableau requis."})
    const rules = input.rules.map((rule: any) => this.normalizeRule(rule, calendar.id, tenantId))
    const exceptions = Array.isArray(input.exceptions)
      ? input.exceptions.map((exception: any) => this.normalizeException(exception, calendar.id, tenantId))
      : []
    const existingRules = await this.adapter.availabilityRules.findMany({tenantId, calendarId: calendar.id})
    const existingExceptions = await this.adapter.availabilityExceptions.findMany({tenantId, calendarId: calendar.id})
    for (const record of existingRules) await this.adapter.availabilityRules.delete(record.id)
    for (const record of existingExceptions) await this.adapter.availabilityExceptions.delete(record.id)
    const createdRules: AvailabilityRule[] = []
    for (const rule of rules) createdRules.push(await this.adapter.availabilityRules.create(rule as any))
    const createdExceptions: AvailabilityException[] = []
    for (const exception of exceptions) createdExceptions.push(await this.adapter.availabilityExceptions.create(exception as any))
    await this.kernel.audit("calendar", calendar.id, "availability.rules", "allow", ctx, {rules: createdRules.length, exceptions: createdExceptions.length})
    return {calendarId: calendar.id, rules: createdRules, exceptions: createdExceptions}
  }

  async getRules(calendarId: string, ctx: BookingContext = {}): Promise<{calendarId: string; rules: AvailabilityRule[]; exceptions: AvailabilityException[]}> {
    this.kernel.assertCapability("availability")
    const tenantId = tenantOf(this.kernel, ctx)
    const calendar = await this.kernel.calendars.findRecord(calendarId, tenantId)
    const rules = await this.adapter.availabilityRules.findMany({tenantId, calendarId: calendar.id})
    const exceptions = await this.adapter.availabilityExceptions.findMany({tenantId, calendarId: calendar.id})
    rules.sort((a: AvailabilityRule, b: AvailabilityRule) => a.dayOfWeek - b.dayOfWeek || a.start.localeCompare(b.start))
    exceptions.sort((a: AvailabilityException, b: AvailabilityException) => a.date.localeCompare(b.date))
    return {calendarId: calendar.id, rules, exceptions}
  }

  async resolveCalendar(input: {calendarId?: string; resourceId?: string}, tenantId: string | null): Promise<BookingCalendar> {
    if (input.calendarId) return this.kernel.calendars.findRecord(input.calendarId, tenantId)
    if (input.resourceId) {
      const calendar = await this.adapter.calendars.findOne({tenantId, resourceId: input.resourceId})
      if (!calendar) throw err("CALENDAR_NOT_FOUND", {resourceId: input.resourceId})
      return calendar
    }
    throw err("VALIDATION_FAILED", {field: "calendarId", hint: "calendarId ou resourceId requis."})
  }

  async slots(input: any, ctx: BookingContext = {}): Promise<Array<{start: string; end: string; calendarId: string; resourceId: string; capacity: number; remaining: number; available: true}>> {
    this.kernel.assertCapability("availability")
    const tenantId = tenantOf(this.kernel, ctx)
    const calendar = await this.resolveCalendar(input, tenantId)
    if (!calendar.active) throw err("CALENDAR_INVALID", {calendarId: calendar.id, reason: "inactive"})
    const from = Date.parse(normalizeDate(input.from, "from"))
    const to = Date.parse(normalizeDate(input.to, "to"))
    if (to <= from) throw err("VALIDATION_FAILED", {field: "to", hint: "to doit être postérieur à from."})
    const maxMs = this.kernel.config.availability.maxAdvanceDays * 86_400_000
    if (to - from > maxMs || from > this.kernel.now() + maxMs) throw err("VALIDATION_FAILED", {field: "to", hint: "Fenêtre de disponibilité trop large."})
    const rules = await this.adapter.availabilityRules.findMany({tenantId, calendarId: calendar.id})
    const exceptions = await this.adapter.availabilityExceptions.findMany({tenantId, calendarId: calendar.id})
    const resource = await this.adapter.resources.findById(calendar.resourceId)
    const capacity = resource ? Math.max(1, Number(resource.capacity) || 1) : 1
    const bookings = (await this.adapter.bookings.findMany({tenantId, calendarId: calendar.id}))
      .filter((booking: CalendarBooking) => ["pending_payment", "pending", "confirmed"].includes(booking.status))
    const slotMs = (calendar.slotMinutes || this.kernel.config.availability.slotMinutes) * 60_000
    const result: Array<{start: string; end: string; calendarId: string; resourceId: string; capacity: number; remaining: number; available: true}> = []
    const startDay = new Date(from).toISOString().slice(0, 10)
    let dayCursor = Date.parse(`${startDay}T00:00:00.000Z`)
    while (dayCursor <= to && result.length < 1000) {
      const date = new Date(dayCursor).toISOString().slice(0, 10)
      const dayOfWeek = new Date(dayCursor).getUTCDay()
      const exception = exceptions.find((entry: AvailabilityException) => entry.date === date)
      const dayRules = rules.filter((rule: AvailabilityRule) => rule.dayOfWeek === dayOfWeek)
      const windows = exception && !exception.closed
        ? [{start: exception.start!, end: exception.end!}]
        : exception?.closed ? [] : dayRules.map((rule: AvailabilityRule) => ({start: rule.start, end: rule.end}))
      for (const window of windows) {
        let cursor = atMinutes(date, window.start)
        const endWindow = atMinutes(date, window.end)
        while (cursor + slotMs <= endWindow) {
          const slotStart = cursor
          const slotEnd = cursor + slotMs
          cursor += slotMs
          if (slotEnd <= Math.max(from, this.kernel.now()) || slotStart >= to) continue
          const busyExternal = (calendar.busy ?? []).some(interval =>
            slotStart < Date.parse(interval.end) && Date.parse(interval.start) < slotEnd)
          if (busyExternal) continue
          const overlapping = bookings.filter((booking: CalendarBooking) =>
            slotStart < Date.parse(booking.endsAt) && Date.parse(booking.startsAt) < slotEnd)
          const used = overlapping.reduce((sum: number, booking: CalendarBooking) => sum + Math.max(1, booking.partySize), 0)
          const remaining = capacity - used
          if (remaining > 0) {
            result.push({
              start: this.kernel.iso(slotStart), end: this.kernel.iso(slotEnd),
              calendarId: calendar.id, resourceId: calendar.resourceId, capacity, remaining, available: true,
            })
          }
          if (result.length >= 1000) break
        }
      }
      dayCursor += 86_400_000
    }
    await this.kernel.emit(AvailabilityComputed, {entityId: calendar.id, data: {slots: result.length}}, ctx)
    return result
  }

  async execute(action: string, input: any, ctx: BookingContext = {}): Promise<unknown> {
    const data = input ?? {}
    switch (action) {
      case "set-rules": return this.setRules(data, ctx)
      case "get-rules": return this.getRules(data.calendarId, ctx)
      case "slots": return this.slots(data, ctx)
      default: throw err("VALIDATION_FAILED", {field: "action", value: action})
    }
  }
}

export class CalendarsService {
  constructor(private readonly kernel: KitBookingKernel) {}
  private get adapter() { return this.kernel.adapter }

  async findRecord(calendarId: string, tenantId: string | null): Promise<BookingCalendar> {
    const calendar = await scopedFind(this.adapter.calendars, calendarId, tenantId)
    if (!calendar) throw err("CALENDAR_NOT_FOUND", {calendarId})
    return calendar
  }

  async create(input: any, ctx: BookingContext = {}): Promise<BookingCalendar> {
    this.kernel.assertCapability("calendars")
    const tenantId = tenantOf(this.kernel, ctx)
    const resourceId = assertNonEmptyString(input.resourceId, "resourceId")
    if (this.kernel.config.capabilities.includes("resources")) {
      const resource = await this.kernel.resources.findRecord(resourceId, tenantId)
      if (!resource.active) throw err("RESOURCE_INVALID", {resourceId, reason: "inactive"})
    }
    if (await this.adapter.calendars.findOne({tenantId, resourceId})) throw err("CALENDAR_CONFLICT", {resourceId})
    const name = assertNonEmptyString(input.name, "name")
    const timezone = input.timezone ? assertNonEmptyString(input.timezone, "timezone") : this.kernel.config.availability.timezone
    const slotMinutes = input.slotMinutes === undefined ? this.kernel.config.availability.slotMinutes : assertPositiveInteger(input.slotMinutes, "slotMinutes")
    const calendar = await this.adapter.calendars.create({
      tenantId,
      resourceId,
      name,
      timezone,
      ownerId: assertOptionalString(input.ownerId, "ownerId"),
      slotMinutes,
      active: true,
      busy: [],
      lastSyncedAt: null,
    })
    if (Array.isArray(input.rules) && input.rules.length > 0) {
      await this.kernel.availability.setRules({calendarId: calendar.id, rules: input.rules, exceptions: input.exceptions ?? []}, ctx)
    } else {
      const rules = [1, 2, 3, 4, 5].map(dayOfWeek => ({dayOfWeek, start: "09:00", end: "17:00"}))
      await this.kernel.availability.setRules({calendarId: calendar.id, rules}, ctx)
    }
    await this.kernel.audit("calendar", calendar.id, "create", "allow", ctx, {resourceId, timezone})
    await this.kernel.emit(CalendarCreated, {entityId: calendar.id, data: {resourceId}}, ctx)
    return calendar
  }

  async update(input: any, ctx: BookingContext = {}): Promise<BookingCalendar> {
    this.kernel.assertCapability("calendars")
    const tenantId = tenantOf(this.kernel, ctx)
    const calendar = await this.findRecord(input.calendarId, tenantId)
    const patch = isPlainObject(input.patch) ? input.patch : input
    const next: Partial<BookingCalendar> = {}
    if (patch.name !== undefined) next.name = assertNonEmptyString(patch.name, "name")
    if (patch.timezone !== undefined) next.timezone = assertNonEmptyString(patch.timezone, "timezone")
    if (patch.slotMinutes !== undefined) next.slotMinutes = assertPositiveInteger(patch.slotMinutes, "slotMinutes")
    if (patch.ownerId !== undefined) next.ownerId = assertOptionalString(patch.ownerId, "ownerId")
    if (patch.active !== undefined) next.active = Boolean(patch.active)
    const updated = (await this.adapter.calendars.update(calendar.id, next))!
    await this.kernel.audit("calendar", calendar.id, "update", "allow", ctx, {fields: Object.keys(next)})
    return updated
  }

  async get(calendarId: string, ctx: BookingContext = {}): Promise<BookingCalendar> {
    this.kernel.assertCapability("calendars")
    return this.findRecord(calendarId, tenantOf(this.kernel, ctx))
  }

  async list(filters: {resourceId?: string} = {}, ctx: BookingContext = {}): Promise<BookingCalendar[]> {
    this.kernel.assertCapability("calendars")
    const tenantId = tenantOf(this.kernel, ctx)
    const where: any = {tenantId}
    if (filters.resourceId) where.resourceId = filters.resourceId
    const records = await this.adapter.calendars.findMany(where)
    return records.sort((left: BookingCalendar, right: BookingCalendar) => left.name.localeCompare(right.name))
  }

  async sync(calendarId: string, ctx: BookingContext = {}): Promise<BookingCalendar> {
    this.kernel.assertCapability("calendars")
    const tenantId = tenantOf(this.kernel, ctx)
    const calendar = await this.findRecord(calendarId, tenantId)
    let busy: Array<{start: string; end: string}> = []
    if (this.kernel.hooks.calendar?.sync) {
      try {
        const result = await this.kernel.hooks.calendar.sync({calendarId: calendar.id, resourceId: calendar.resourceId, timezone: calendar.timezone})
        const events = Array.isArray(result) ? result : Array.isArray(result?.busy) ? result.busy : Array.isArray(result?.events) ? result.events : []
        busy = events.map((event: any) => ({
          start: normalizeDate(event.start, "sync.start"),
          end: normalizeDate(event.end, "sync.end"),
        })).filter((interval: {start: string; end: string}) => Date.parse(interval.end) > Date.parse(interval.start))
      } catch (error: any) {
        if (error instanceof BookingError) throw error
        throw err("CALENDAR_SYNC_FAILED", {calendarId, message: error?.message ?? String(error)})
      }
    }
    const updated = (await this.adapter.calendars.update(calendar.id, {busy, lastSyncedAt: this.kernel.iso()}))!
    await this.kernel.audit("calendar", calendar.id, "sync", "allow", ctx, {busy: busy.length})
    await this.kernel.emit(CalendarSynced, {entityId: calendar.id, data: {busy: busy.length}}, ctx)
    return updated
  }

  async execute(action: string, input: any, ctx: BookingContext = {}): Promise<unknown> {
    const data = input ?? {}
    switch (action) {
      case "create": return this.create(data, ctx)
      case "get": return this.get(data.calendarId, ctx)
      case "update": return this.update(data, ctx)
      case "list": return this.list(data, ctx)
      case "sync": return this.sync(data.calendarId, ctx)
      default: throw err("VALIDATION_FAILED", {field: "action", value: action})
    }
  }
}

export class BookingsService {
  constructor(private readonly kernel: KitBookingKernel) {}
  private get adapter() { return this.kernel.adapter }

  async findRecord(bookingId: string, tenantId: string | null): Promise<CalendarBooking> {
    const booking = await scopedFind(this.adapter.bookings, bookingId, tenantId)
    if (!booking) throw err("BOOKING_NOT_FOUND", {bookingId})
    return booking
  }

  private parseWindow(input: {start?: string; startsAt?: string; end?: string; endsAt?: string}, calendar: BookingCalendar): {start: string; end: string} {
    const rawStart = input.start ?? input.startsAt
    const startsAt = normalizeDate(rawStart, "start")
    const endMs = input.end ?? input.endsAt
      ? Date.parse(normalizeDate(input.end ?? input.endsAt, "end"))
      : Date.parse(startsAt) + (calendar.slotMinutes || this.kernel.config.availability.slotMinutes) * 60_000
    if (endMs <= Date.parse(startsAt)) throw err("BOOKING_INVALID", {field: "end", hint: "end doit être postérieur à start."})
    return {start: startsAt, end: this.kernel.iso(endMs)}
  }

  private async assertSlotFree(
    calendar: BookingCalendar,
    resource: BookingResource | null,
    start: string,
    end: string,
    partySize: number,
    tenantId: string | null,
    excludeBookingId?: string,
  ): Promise<void> {
    const startMs = Date.parse(start)
    const endMs = Date.parse(end)
    if ((calendar.busy ?? []).some(interval => startMs < Date.parse(interval.end) && Date.parse(interval.start) < endMs)) {
      throw err("SLOT_UNAVAILABLE", {calendarId: calendar.id, start, reason: "external_busy"})
    }
    const bookings = await this.adapter.bookings.findMany({tenantId, calendarId: calendar.id})
    const overlapping = bookings.filter((booking: CalendarBooking) =>
      booking.id !== excludeBookingId
      && ["pending_payment", "pending", "confirmed"].includes(booking.status)
      && startMs < Date.parse(booking.endsAt) && Date.parse(booking.startsAt) < endMs)
    const capacity = resource ? Math.max(1, Number(resource.capacity) || 1) : 1
    if (!this.kernel.config.bookings.allowOverbook) {
      const used = overlapping.reduce((sum: number, booking: CalendarBooking) => sum + Math.max(1, booking.partySize), 0)
      if (used + partySize > capacity) {
        throw err("SLOT_UNAVAILABLE", {calendarId: calendar.id, start, capacity, requested: used + partySize})
      }
    }
  }

  async create(input: any, ctx: BookingContext = {}): Promise<CalendarBooking> {
    this.kernel.assertCapability("bookings")
    assertNoCardData(input, "booking")
    const tenantId = tenantOf(this.kernel, ctx)
    const idempotencyKey = assertOptionalString(input.idempotencyKey, "idempotencyKey")
    if (idempotencyKey) {
      const existing = await this.adapter.bookings.findOne({tenantId, idempotencyKey})
      if (existing) return existing
    }
    let calendar: BookingCalendar
    if (input.calendarId) calendar = await this.kernel.calendars.findRecord(input.calendarId, tenantId)
    else if (input.resourceId) {
      const found = await this.adapter.calendars.findOne({tenantId, resourceId: input.resourceId})
      if (!found) throw err("CALENDAR_NOT_FOUND", {resourceId: input.resourceId})
      calendar = found
    } else {
      throw err("BOOKING_INVALID", {field: "calendarId", hint: "calendarId ou resourceId requis."})
    }
    if (!calendar.active) throw err("CALENDAR_INVALID", {calendarId: calendar.id, reason: "inactive"})
    const resource = this.kernel.config.capabilities.includes("resources")
      ? await this.kernel.resources.findRecord(calendar.resourceId, tenantId) : null
    if (resource && !resource.active) throw err("RESOURCE_INVALID", {resourceId: resource.id, reason: "inactive"})
    const window = this.parseWindow(input, calendar)
    if (Date.parse(window.start) < this.kernel.now()) throw err("BOOKING_IN_PAST", {start: window.start})
    const maxMs = this.kernel.config.availability.maxAdvanceDays * 86_400_000
    if (Date.parse(window.start) > this.kernel.now() + maxMs) throw err("VALIDATION_FAILED", {field: "start", hint: "Date trop lointaine."})
    const customerName = assertNonEmptyString(input.customerName, "customerName")
    const customerEmail = normalizeEmail(input.customerEmail, "customerEmail")
    const partySize = input.partySize === undefined ? 1 : assertPositiveInteger(input.partySize, "partySize")
    if (partySize > this.kernel.config.bookings.maxPartySize) throw err("BOOKING_INVALID", {field: "partySize", max: this.kernel.config.bookings.maxPartySize})
    const depositRequired = Boolean(resource?.depositAmount && resource.depositAmount > 0) || this.kernel.config.bookings.requireDeposit
    const booking = await this.adapter.transaction(async adapter => {
      await this.assertSlotFree(calendar, resource, window.start, window.end, partySize, tenantId)
      const bookingId = crypto.randomUUID()
      const now = this.kernel.iso()
      const lock = await adapter.slotLocks.create({
        tenantId,
        calendarId: calendar.id,
        resourceId: calendar.resourceId,
        startsAt: window.start,
        endsAt: window.end,
        bookingId,
        status: "active",
        expiresAt: this.kernel.iso(this.kernel.now() + this.kernel.config.bookings.pendingHoldMinutes * 60_000),
      })
      return adapter.bookings.create({
        id: bookingId,
        tenantId,
        calendarId: calendar.id,
        resourceId: calendar.resourceId,
        startsAt: window.start,
        endsAt: window.end,
        timezone: input.timezone ? assertNonEmptyString(input.timezone, "timezone") : calendar.timezone,
        status: depositRequired ? "pending_payment" : "confirmed",
        customerName,
        customerEmail,
        customerPhone: assertOptionalString(input.customerPhone, "customerPhone"),
        partySize,
        notes: assertOptionalString(input.notes, "notes"),
        depositRequired,
        lockId: lock.id,
        idempotencyKey,
        confirmedAt: depositRequired ? null : now,
        cancelledAt: null,
        cancelReason: null,
        cancelledBy: null,
        completedAt: null,
        noShowAt: null,
        history: [{at: now, action: depositRequired ? "created_pending_payment" : "created_confirmed", actorId: ctx.actorId ?? null}],
      })
    })
    await this.kernel.audit("booking", booking.id, "create", "allow", ctx, {
      calendarId: booking.calendarId, resourceId: booking.resourceId, startsAt: booking.startsAt, status: booking.status,
    })
    await this.kernel.emit(BookingCreated, {entityId: booking.id, data: {status: booking.status, startsAt: booking.startsAt}}, ctx)
    if (booking.status === "confirmed") {
      await this.kernel.emit(BookingConfirmed, {entityId: booking.id, data: {startsAt: booking.startsAt}}, ctx)
      await this.kernel.notify("booking.confirmed", booking.customerEmail, {bookingId: booking.id, startsAt: booking.startsAt})
    } else {
      await this.kernel.notify("booking.deposit.required", booking.customerEmail, {bookingId: booking.id})
    }
    return booking
  }

  private async checkLock(booking: CalendarBooking, tenantId: string | null): Promise<SlotLock | null> {
    if (!booking.lockId) return null
    const lock = await scopedFind(this.adapter.slotLocks, booking.lockId, tenantId)
    if (!lock) throw err("SLOT_LOCK_NOT_FOUND", {bookingId: booking.id, lockId: booking.lockId})
    if (lock.status !== "active") throw err("BOOKING_INVALID_STATE", {bookingId: booking.id, reason: "lock_inactive", lockStatus: lock.status})
    if (Date.parse(lock.expiresAt) <= this.kernel.now()) {
      await this.adapter.slotLocks.update(lock.id, {status: "expired"})
      throw err("SLOT_LOCK_EXPIRED", {bookingId: booking.id, lockId: lock.id})
    }
    return lock
  }

  async confirm(bookingId: string, ctx: BookingContext = {}): Promise<CalendarBooking> {
    this.kernel.assertCapability("bookings")
    const tenantId = tenantOf(this.kernel, ctx)
    const booking = await this.findRecord(bookingId, tenantId)
    if (booking.status === "confirmed") return booking
    if (!["pending_payment", "pending"].includes(booking.status)) {
      throw err("BOOKING_INVALID_STATE", {bookingId, status: booking.status, action: "confirm"})
    }
    if (booking.depositRequired && this.kernel.config.capabilities.includes("deposits")) {
      const deposit = await this.adapter.deposits.findOne({tenantId, bookingId: booking.id})
      if (!deposit || deposit.status !== "paid") throw err("BOOKING_INVALID_STATE", {bookingId, reason: "deposit_required", depositStatus: deposit?.status ?? "none"})
    }
    const lock = await this.checkLock(booking, tenantId)
    const now = this.kernel.iso()
    const updated = await this.adapter.transaction(async adapter => {
      if (lock) await adapter.slotLocks.update(lock.id, {status: "confirmed"})
      return (await adapter.bookings.update(booking.id, {
        status: "confirmed",
        confirmedAt: now,
        history: [...booking.history, {at: now, action: "confirmed", actorId: ctx.actorId ?? null}],
      }))!
    })
    await this.kernel.audit("booking", booking.id, "confirm", "allow", ctx, {lockId: booking.lockId ?? null})
    await this.kernel.emit(BookingConfirmed, {entityId: booking.id, data: {startsAt: booking.startsAt}}, ctx)
    await this.kernel.notify("booking.confirmed", booking.customerEmail, {bookingId: booking.id, startsAt: booking.startsAt})
    return updated
  }

  async reschedule(input: any, ctx: BookingContext = {}): Promise<CalendarBooking> {
    this.kernel.assertCapability("bookings")
    const tenantId = tenantOf(this.kernel, ctx)
    const booking = await this.findRecord(input.bookingId, tenantId)
    if (!["pending_payment", "pending", "confirmed"].includes(booking.status)) {
      throw err("BOOKING_INVALID_STATE", {bookingId: booking.id, status: booking.status, action: "reschedule"})
    }
    const calendar = await this.kernel.calendars.findRecord(booking.calendarId, tenantId)
    const resource = this.kernel.config.capabilities.includes("resources")
      ? await this.kernel.resources.findRecord(booking.resourceId, tenantId) : null
    const window = this.parseWindow({start: input.start ?? input.startsAt, end: input.end ?? input.endsAt}, calendar)
    if (Date.parse(window.start) < this.kernel.now()) throw err("BOOKING_IN_PAST", {start: window.start})
    await this.assertSlotFree(calendar, resource, window.start, window.end, booking.partySize, tenantId, booking.id)
    const updated = await this.adapter.transaction(async adapter => {
      if (booking.lockId) await adapter.slotLocks.update(booking.lockId, {startsAt: window.start, endsAt: window.end})
      return (await adapter.bookings.update(booking.id, {
        startsAt: window.start,
        endsAt: window.end,
        history: [...booking.history, {at: this.kernel.iso(), action: "rescheduled", actorId: ctx.actorId ?? null, note: window.start}],
      }))!
    })
    await this.kernel.audit("booking", booking.id, "reschedule", "allow", ctx, {startsAt: window.start})
    await this.kernel.notify("booking.rescheduled", booking.customerEmail, {bookingId: booking.id, startsAt: window.start})
    return updated
  }

  async cancel(bookingId: string, reason: string, by = "customer", ctx: BookingContext = {}): Promise<CalendarBooking> {
    this.kernel.assertCapability("bookings")
    const tenantId = tenantOf(this.kernel, ctx)
    const normalizedReason = assertNonEmptyString(reason, "reason")
    const booking = await this.findRecord(bookingId, tenantId)
    if (!["pending_payment", "pending", "confirmed"].includes(booking.status)) {
      throw err("BOOKING_INVALID_STATE", {bookingId, status: booking.status, action: "cancel"})
    }
    const now = this.kernel.iso()
    const updated = await this.adapter.transaction(async adapter => {
      if (booking.lockId) {
        const lock = await adapter.slotLocks.findById(booking.lockId)
        if (lock && ["active", "confirmed"].includes(lock.status)) await adapter.slotLocks.update(lock.id, {status: "released"})
      }
      return (await adapter.bookings.update(booking.id, {
        status: "cancelled",
        cancelledAt: now,
        cancelReason: normalizedReason,
        cancelledBy: by,
        history: [...booking.history, {at: now, action: "cancelled", actorId: ctx.actorId ?? null, note: normalizedReason}],
      }))!
    })
    let depositResult: unknown = null
    if (this.kernel.config.capabilities.includes("deposits")) {
      const deposit = await this.adapter.deposits.findOne({tenantId, bookingId: booking.id})
      if (deposit && deposit.status === "paid") {
        depositResult = await this.kernel.deposits.refund(booking.id, `cancellation:${by}:${normalizedReason}`, ctx)
      }
    }
    await this.kernel.audit("booking", booking.id, "cancel", "allow", ctx, {reason: normalizedReason, by, depositRefunded: Boolean(depositResult)})
    await this.kernel.emit(BookingCancelled, {entityId: booking.id, data: {reason: normalizedReason, by}}, ctx)
    await this.kernel.notify("booking.cancelled", booking.customerEmail, {bookingId: booking.id, reason: normalizedReason})
    return updated
  }

  async complete(bookingId: string, ctx: BookingContext = {}): Promise<CalendarBooking> {
    this.kernel.assertCapability("bookings")
    const tenantId = tenantOf(this.kernel, ctx)
    const booking = await this.findRecord(bookingId, tenantId)
    if (booking.status === "completed") return booking
    if (booking.status !== "confirmed" && booking.status !== "pending") {
      throw err("BOOKING_INVALID_STATE", {bookingId, status: booking.status, action: "complete"})
    }
    const now = this.kernel.iso()
    const updated = (await this.adapter.bookings.update(booking.id, {
      status: "completed",
      completedAt: now,
      history: [...booking.history, {at: now, action: "completed", actorId: ctx.actorId ?? null}],
    }))!
    await this.kernel.audit("booking", booking.id, "complete", "allow", ctx, {})
    return updated
  }

  async get(bookingId: string, ctx: BookingContext = {}): Promise<CalendarBooking> {
    this.kernel.assertCapability("bookings")
    return this.findRecord(bookingId, tenantOf(this.kernel, ctx))
  }

  async list(filters: {resourceId?: string; calendarId?: string; status?: string} = {}, ctx: BookingContext = {}): Promise<CalendarBooking[]> {
    this.kernel.assertCapability("bookings")
    const tenantId = tenantOf(this.kernel, ctx)
    const where: any = {tenantId}
    if (filters.resourceId) where.resourceId = filters.resourceId
    if (filters.calendarId) where.calendarId = filters.calendarId
    if (filters.status) where.status = filters.status
    const records = await this.adapter.bookings.findMany(where)
    return records.sort((left: CalendarBooking, right: CalendarBooking) => left.startsAt.localeCompare(right.startsAt))
  }

  async execute(action: string, input: any, ctx: BookingContext = {}): Promise<unknown> {
    const data = input ?? {}
    switch (action) {
      case "create": return this.create(data, ctx)
      case "confirm": return this.confirm(data.bookingId, ctx)
      case "reschedule": return this.reschedule(data, ctx)
      case "cancel": return this.cancel(data.bookingId, data.reason, data.by ?? "customer", ctx)
      case "complete": return this.complete(data.bookingId, ctx)
      case "get": return this.get(data.bookingId, ctx)
      case "list": return this.list(data, ctx)
      default: throw err("VALIDATION_FAILED", {field: "action", value: action})
    }
  }
}

export class DepositsService {
  constructor(private readonly kernel: KitBookingKernel) {}
  private get adapter() { return this.kernel.adapter }

  async findDeposit(bookingId: string, tenantId: string | null): Promise<Deposit> {
    const deposit = await this.adapter.deposits.findOne({tenantId, bookingId})
    if (!deposit) throw err("DEPOSIT_NOT_FOUND", {bookingId})
    return deposit
  }

  async request(input: any, ctx: BookingContext = {}): Promise<Deposit> {
    this.kernel.assertCapability("deposits")
    const tenantId = tenantOf(this.kernel, ctx)
    const booking = await this.kernel.bookings.findRecord(input.bookingId, tenantId)
    if (!["pending_payment", "pending", "confirmed"].includes(booking.status)) {
      throw err("DEPOSIT_INVALID_STATE", {bookingId: booking.id, status: booking.status, action: "request"})
    }
    const existing = await this.adapter.deposits.findOne({tenantId, bookingId: booking.id})
    if (existing && ["required", "paid"].includes(existing.status)) return existing
    const resource = await this.adapter.resources.findById(booking.resourceId)
    const percent = input.percent === undefined ? this.kernel.config.deposits.defaultPercent : input.percent
    if (typeof percent !== "number" || !Number.isFinite(percent) || percent <= 0 || percent > 100) {
      throw err("VALIDATION_FAILED", {field: "percent", value: input.percent})
    }
    let amount: number
    if (input.amount !== undefined && input.amount !== null) {
      amount = assertPositiveInteger(input.amount, "amount")
    } else if (resource?.depositAmount && resource.depositAmount > 0) {
      amount = resource.depositAmount
    } else if (resource?.price) {
      amount = roundHalfUp(resource.price * percent / 100)
    } else {
      throw err("DEPOSIT_NOT_REQUIRED", {bookingId: booking.id, hint: "Aucun tarif ou montant d'acompte."})
    }
    if (amount <= 0) throw err("DEPOSIT_NOT_REQUIRED", {bookingId: booking.id})
    const currency = normalizeCurrency(input.currency ?? resource?.currency ?? this.kernel.config.deposits.currency)
    const deposit = await this.adapter.deposits.create({
      tenantId,
      bookingId: booking.id,
      amount,
      currency,
      status: "required",
      paymentReference: null,
      refundReference: null,
      refundAmount: 0,
      forfeitedAmount: 0,
      paidAt: null,
      refundedAt: null,
      history: [{at: this.kernel.iso(), action: "requested", actorId: ctx.actorId ?? null, note: `${percent}%`}],
    })
    await this.kernel.audit("deposit", deposit.id, "request", "allow", ctx, {bookingId: booking.id, amount, currency})
    return deposit
  }

  async pay(input: any, ctx: BookingContext = {}): Promise<Deposit> {
    this.kernel.assertCapability("deposits")
    assertNoCardData(input, "deposit")
    const tenantId = tenantOf(this.kernel, ctx)
    const booking = await this.kernel.bookings.findRecord(input.bookingId, tenantId)
    const deposit = await this.findDeposit(booking.id, tenantId)
    if (deposit.status === "paid") return deposit
    if (!["required", "failed"].includes(deposit.status)) {
      throw err("DEPOSIT_INVALID_STATE", {bookingId: booking.id, status: deposit.status, action: "pay"})
    }
    if (!["pending_payment", "pending", "confirmed"].includes(booking.status)) {
      throw err("BOOKING_INVALID_STATE", {bookingId: booking.id, status: booking.status, action: "deposit.pay"})
    }
    const payment = isPlainObject(input.payment) ? input.payment : {}
    let reference = `fake_deposit_${booking.id}`
    const hook = this.kernel.hooks.payments?.capture
    if (hook) {
      let result: any
      try {
        result = await hook({
          bookingId: booking.id, amount: deposit.amount, currency: deposit.currency,
          method: payment.method ?? "fake", token: payment.token, idempotencyKey: `deposit:${booking.id}`,
        })
      } catch (error: any) {
        throw err("PAYMENT_FAILED", {bookingId: booking.id, message: error?.message ?? String(error)})
      }
      if (!result || result.success === false) throw err("PAYMENT_FAILED", {bookingId: booking.id})
      reference = String(result.reference ?? result.id ?? reference)
    } else if (payment.outcome === "fail" || payment.token === "tok_fail" || payment.token === "fail") {
      throw err("PAYMENT_FAILED", {bookingId: booking.id})
    }
    const now = this.kernel.iso()
    const updated = (await this.adapter.deposits.update(deposit.id, {
      status: "paid",
      paymentReference: reference,
      paidAt: now,
      history: [...deposit.history, {at: now, action: "paid", actorId: ctx.actorId ?? null, note: reference}],
    }))!
    if (["pending_payment", "pending"].includes(booking.status)) {
      await this.kernel.bookings.confirm(booking.id, ctx)
    }
    await this.kernel.audit("deposit", deposit.id, "pay", "allow", ctx, {bookingId: booking.id, amount: deposit.amount, currency: deposit.currency})
    await this.kernel.emit(DepositPaid, {entityId: deposit.id, data: {bookingId: booking.id, amount: deposit.amount, currency: deposit.currency}}, ctx)
    return updated
  }

  async refund(bookingId: string, reason: string, ctx: BookingContext = {}): Promise<Deposit> {
    this.kernel.assertCapability("deposits")
    const tenantId = tenantOf(this.kernel, ctx)
    const normalizedReason = assertNonEmptyString(reason, "reason")
    const booking = await this.kernel.bookings.findRecord(bookingId, tenantId)
    const deposit = await this.findDeposit(booking.id, tenantId)
    if (deposit.status === "refunded") return deposit
    if (!["paid", "partially_refunded"].includes(deposit.status)) {
      throw err("DEPOSIT_INVALID_STATE", {bookingId: booking.id, status: deposit.status, action: "refund"})
    }
    const referenceAt = booking.cancelledAt ?? this.kernel.iso()
    const hoursBefore = (Date.parse(booking.startsAt) - Date.parse(referenceAt)) / 3_600_000
    const retainPercent = hoursBefore >= this.kernel.config.deposits.freeCancelHours ? 0 : this.kernel.config.deposits.lateCancelRetainPercent
    const refundAmount = roundHalfUp(deposit.amount * (100 - retainPercent) / 100)
    const forfeitedAmount = deposit.amount - refundAmount
    let refundReference = `fake_refund_${booking.id}_${refundAmount}`
    const hook = this.kernel.hooks.payments?.refund
    if (hook) {
      let result: any
      try {
        result = await hook({bookingId: booking.id, amount: refundAmount, currency: deposit.currency, reason: normalizedReason, idempotencyKey: `deposit_refund:${booking.id}`})
      } catch (error: any) {
        throw err("PAYMENT_FAILED", {bookingId: booking.id, message: error?.message ?? String(error)})
      }
      if (result && result.success === false) throw err("PAYMENT_FAILED", {bookingId: booking.id})
      if (result?.reference) refundReference = String(result.reference)
    }
    const now = this.kernel.iso()
    const updated = (await this.adapter.deposits.update(deposit.id, {
      status: refundAmount >= deposit.amount ? "refunded" : "partially_refunded",
      refundReference,
      refundAmount,
      forfeitedAmount,
      refundedAt: now,
      history: [...deposit.history, {at: now, action: "refunded", actorId: ctx.actorId ?? null, note: normalizedReason}],
    }))!
    await this.kernel.audit("deposit", deposit.id, "refund", "allow", ctx, {
      bookingId: booking.id, refundAmount, forfeitedAmount, reason: normalizedReason,
    })
    await this.kernel.emit(DepositRefunded, {entityId: deposit.id, data: {bookingId: booking.id, refundAmount, forfeitedAmount}}, ctx)
    await this.kernel.notify("booking.deposit.refunded", booking.customerEmail, {bookingId: booking.id, refundAmount})
    return updated
  }

  async forfeit(bookingId: string, reason: string, ctx: BookingContext = {}): Promise<Deposit> {
    this.kernel.assertCapability("deposits")
    const tenantId = tenantOf(this.kernel, ctx)
    const normalizedReason = assertNonEmptyString(reason, "reason")
    const booking = await this.kernel.bookings.findRecord(bookingId, tenantId)
    const deposit = await this.findDeposit(booking.id, tenantId)
    if (deposit.status === "forfeited") return deposit
    if (deposit.status !== "paid") throw err("DEPOSIT_INVALID_STATE", {bookingId, status: deposit.status, action: "forfeit"})
    const now = this.kernel.iso()
    const updated = (await this.adapter.deposits.update(deposit.id, {
      status: "forfeited",
      forfeitedAmount: deposit.amount,
      refundAmount: 0,
      history: [...deposit.history, {at: now, action: "forfeited", actorId: ctx.actorId ?? null, note: normalizedReason}],
    }))!
    await this.kernel.audit("deposit", deposit.id, "forfeit", "deny", ctx, {bookingId, amount: deposit.amount, reason: normalizedReason})
    return updated
  }

  async get(bookingId: string, ctx: BookingContext = {}): Promise<Deposit> {
    this.kernel.assertCapability("deposits")
    return this.findDeposit(bookingId, tenantOf(this.kernel, ctx))
  }

  async execute(action: string, input: any, ctx: BookingContext = {}): Promise<unknown> {
    const data = input ?? {}
    switch (action) {
      case "request": return this.request(data, ctx)
      case "pay": return this.pay(data, ctx)
      case "refund": return this.refund(data.bookingId, data.reason, ctx)
      case "forfeit": return this.forfeit(data.bookingId, data.reason, ctx)
      case "get": return this.get(data.bookingId, ctx)
      default: throw err("VALIDATION_FAILED", {field: "action", value: action})
    }
  }
}

export class NoShowService {
  constructor(private readonly kernel: KitBookingKernel) {}
  private get adapter() { return this.kernel.adapter }

  async currentPolicy(tenantId: string | null): Promise<NoShowPolicy> {
    const policies = await this.adapter.noShowPolicies.findMany({tenantId, active: true})
    if (policies.length > 0) {
      policies.sort((a: NoShowPolicy, b: NoShowPolicy) => b.updatedAt.localeCompare(a.updatedAt))
      return policies[0]
    }
    return {
      id: "default",
      createdAt: this.kernel.iso(),
      updatedAt: this.kernel.iso(),
      tenantId,
      name: "default",
      graceMinutes: this.kernel.config.noShow.graceMinutes,
      feeAmount: this.kernel.config.noShow.feeAmount,
      feeCurrency: this.kernel.config.noShow.feeCurrency,
      waitlistEnabled: this.kernel.config.noShow.waitlistEnabled,
      active: true,
    }
  }

  async setPolicy(input: any, ctx: BookingContext = {}): Promise<NoShowPolicy> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const name = input.name ? assertNonEmptyString(input.name, "name") : "default"
    const graceMinutes = input.graceMinutes === undefined ? this.kernel.config.noShow.graceMinutes : assertNonNegativeInteger(input.graceMinutes, "graceMinutes")
    const feeAmount = input.feeAmount === undefined ? this.kernel.config.noShow.feeAmount : assertNonNegativeInteger(input.feeAmount, "feeAmount")
    const feeCurrency = normalizeCurrency(input.feeCurrency ?? this.kernel.config.noShow.feeCurrency)
    const waitlistEnabled = input.waitlistEnabled === undefined ? this.kernel.config.noShow.waitlistEnabled : Boolean(input.waitlistEnabled)
    const existing = await this.adapter.noShowPolicies.findOne({tenantId, name})
    const policy = existing
      ? (await this.adapter.noShowPolicies.update(existing.id, {graceMinutes, feeAmount, feeCurrency, waitlistEnabled, active: true}))!
      : await this.adapter.noShowPolicies.create({tenantId, name, graceMinutes, feeAmount, feeCurrency, waitlistEnabled, active: true})
    await this.kernel.audit("noShowPolicy", policy.id, "set", "allow", ctx, {name, graceMinutes, feeAmount})
    return policy
  }

  private async chargeFee(booking: CalendarBooking, amount: number, currency: string): Promise<string | null> {
    if (amount <= 0) return null
    if (this.kernel.hooks.payments?.capture) {
      const result = await this.kernel.hooks.payments.capture({
        bookingId: booking.id, customerEmail: booking.customerEmail, amount, currency,
        method: "no_show_fee", idempotencyKey: `noshow:${booking.id}`,
      })
      if (!result || result.success === false) throw err("PAYMENT_FAILED", {bookingId: booking.id})
      return String(result.reference ?? result.id ?? `hook_noshow_${booking.id}`)
    }
    return `fake_noshow_${booking.id}`
  }

  private async findByBooking(bookingId: string, tenantId: string | null): Promise<NoShowRecord> {
    const record = await this.adapter.noShowRecords.findOne({tenantId, bookingId})
    if (!record) throw err("NO_SHOW_NOT_FOUND", {bookingId})
    return record
  }

  async detect(bookingId: string, ctx: BookingContext = {}, manual = false): Promise<NoShowRecord> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const booking = await this.kernel.bookings.findRecord(bookingId, tenantId)
    if (!["confirmed", "no_show"].includes(booking.status)) throw err("NO_SHOW_NOT_ELIGIBLE", {bookingId, status: booking.status})
    const existing = await this.adapter.noShowRecords.findOne({tenantId, bookingId: booking.id})
    if (existing) return existing
    const policy = await this.currentPolicy(tenantId)
    const threshold = Date.parse(booking.startsAt) + policy.graceMinutes * 60_000
    if (!manual && this.kernel.now() <= threshold) throw err("NO_SHOW_NOT_ELIGIBLE", {bookingId, threshold: this.kernel.iso(threshold)})
    const now = this.kernel.iso()
    let feeReference: string | null = null
    const feeCharged = policy.feeAmount > 0
    if (feeCharged) feeReference = await this.chargeFee(booking, policy.feeAmount, policy.feeCurrency)
    const record = await this.adapter.noShowRecords.create({
      tenantId,
      bookingId: booking.id,
      status: "detected",
      feeAmount: policy.feeAmount,
      feeCurrency: policy.feeCurrency,
      feeCharged,
      feeReference,
      feeRefunded: false,
      evidence: null,
      resolution: null,
      detectedAt: now,
      contestedAt: null,
      resolvedAt: null,
      resolvedBy: null,
      history: [{at: now, action: manual ? "marked" : "detected", actorId: ctx.actorId ?? null}],
    })
    await this.adapter.bookings.update(booking.id, {
      status: "no_show", noShowAt: now,
      history: [...booking.history, {at: now, action: "no_show", actorId: ctx.actorId ?? null}],
    })
    if (booking.lockId) {
      const lock = await this.adapter.slotLocks.findById(booking.lockId)
      if (lock && ["active", "confirmed"].includes(lock.status)) await this.adapter.slotLocks.update(lock.id, {status: "released"})
    }
    await this.kernel.audit("noShow", record.id, "detect", "allow", ctx, {bookingId: booking.id, feeAmount: policy.feeAmount, feeCharged})
    await this.kernel.emit(NoShowDetected, {entityId: record.id, data: {bookingId: booking.id, feeAmount: policy.feeAmount}}, ctx)
    if (feeCharged) {
      await this.kernel.emit(NoShowFeeCharged, {entityId: record.id, data: {bookingId: booking.id, feeAmount: policy.feeAmount, feeReference}}, ctx)
    }
    return record
  }

  async contest(recordId: string, evidence: unknown, ctx: BookingContext = {}): Promise<NoShowRecord> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const record = await scopedFind(this.adapter.noShowRecords, recordId, tenantId)
    if (!record) throw err("NO_SHOW_NOT_FOUND", {recordId})
    if (record.status !== "detected") throw err("NO_SHOW_INVALID_STATE", {recordId, status: record.status, action: "contest"})
    const now = this.kernel.iso()
    const updated = (await this.adapter.noShowRecords.update(record.id, {
      status: "contested",
      evidence,
      contestedAt: now,
      history: [...record.history, {at: now, action: "contested", actorId: ctx.actorId ?? null}],
    }))!
    await this.kernel.audit("noShow", record.id, "contest", "allow", ctx, {bookingId: record.bookingId})
    return updated
  }

  async resolve(recordId: string, decision: string, reason?: string | null, ctx: BookingContext = {}): Promise<NoShowRecord> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const record = await scopedFind(this.adapter.noShowRecords, recordId, tenantId)
    if (!record) throw err("NO_SHOW_NOT_FOUND", {recordId})
    if (!["detected", "contested"].includes(record.status)) throw err("NO_SHOW_INVALID_STATE", {recordId, status: record.status, action: "resolve"})
    if (!["uphold", "waive"].includes(decision)) throw err("VALIDATION_FAILED", {field: "decision", value: decision})
    let feeRefunded = record.feeRefunded
    let feeCharged = record.feeCharged
    if (decision === "waive" && record.feeCharged && record.feeAmount > 0) {
      if (this.kernel.hooks.payments?.refund) {
        const result = await this.kernel.hooks.payments.refund({
          bookingId: record.bookingId, amount: record.feeAmount, currency: record.feeCurrency,
          reason: "no_show_waived", idempotencyKey: `noshow_refund:${record.id}`,
        })
        if (result && result.success === false) throw err("PAYMENT_FAILED", {recordId, action: "refund"})
      }
      feeRefunded = true
      feeCharged = false
    }
    const now = this.kernel.iso()
    const updated = (await this.adapter.noShowRecords.update(record.id, {
      status: decision === "waive" ? "resolved_waived" : "resolved_upheld",
      feeCharged,
      feeRefunded,
      resolution: reason ?? decision,
      resolvedAt: now,
      resolvedBy: ctx.actorId ?? "system",
      history: [...record.history, {at: now, action: `resolved_${decision}`, actorId: ctx.actorId ?? null, note: reason ?? null}],
    }))!
    await this.kernel.audit("noShow", record.id, "resolve", decision === "waive" ? "deny" : "allow", ctx, {decision, reason: reason ?? null})
    return updated
  }

  async list(filters: {bookingId?: string} = {}, ctx: BookingContext = {}): Promise<NoShowRecord[]> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const where: any = {tenantId}
    if (filters.bookingId) where.bookingId = filters.bookingId
    const records = await this.adapter.noShowRecords.findMany(where)
    return records.sort((a: NoShowRecord, b: NoShowRecord) => b.detectedAt.localeCompare(a.detectedAt))
  }

  async waitlistAdd(input: any, ctx: BookingContext = {}): Promise<WaitlistEntry> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const policy = await this.currentPolicy(tenantId)
    if (!policy.waitlistEnabled) throw err("WAITLIST_UNAVAILABLE", {})
    const calendar = await this.kernel.calendars.findRecord(input.calendarId, tenantId)
    const preferredFrom = normalizeDate(input.preferredFrom, "preferredFrom")
    const preferredTo = normalizeDate(input.preferredTo, "preferredTo")
    if (Date.parse(preferredTo) <= Date.parse(preferredFrom)) throw err("VALIDATION_FAILED", {field: "preferredTo"})
    const entry = await this.adapter.waitlistEntries.create({
      tenantId,
      calendarId: calendar.id,
      resourceId: input.resourceId ?? calendar.resourceId,
      customerName: assertNonEmptyString(input.customerName, "customerName"),
      customerEmail: normalizeEmail(input.customerEmail, "customerEmail"),
      preferredFrom,
      preferredTo,
      status: "waiting",
      bookingId: null,
      offeredAt: null,
      offerExpiresAt: null,
    })
    await this.kernel.audit("waitlistEntry", entry.id, "add", "allow", ctx, {calendarId: calendar.id})
    return entry
  }

  async waitlistList(filters: {calendarId?: string} = {}, ctx: BookingContext = {}): Promise<WaitlistEntry[]> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const where: any = {tenantId}
    if (filters.calendarId) where.calendarId = filters.calendarId
    const entries = await this.adapter.waitlistEntries.findMany(where)
    return entries.sort((a: WaitlistEntry, b: WaitlistEntry) => a.createdAt.localeCompare(b.createdAt))
  }

  async waitlistFill(input: any, ctx: BookingContext = {}): Promise<{entry: WaitlistEntry; booking: CalendarBooking}> {
    this.kernel.assertCapability("no-show")
    const tenantId = tenantOf(this.kernel, ctx)
    const calendar = await this.kernel.calendars.findRecord(input.calendarId, tenantId)
    const start = normalizeDate(input.start, "start")
    const endMs = input.end ? Date.parse(normalizeDate(input.end, "end")) : Date.parse(start) + (calendar.slotMinutes || this.kernel.config.availability.slotMinutes) * 60_000
    const end = this.kernel.iso(endMs)
    const entries = await this.adapter.waitlistEntries.findMany({tenantId, calendarId: calendar.id, status: "waiting"})
    entries.sort((a: WaitlistEntry, b: WaitlistEntry) => a.createdAt.localeCompare(b.createdAt))
    const candidate = entries.find((entry: WaitlistEntry) =>
      Date.parse(entry.preferredFrom) <= Date.parse(start) && Date.parse(entry.preferredTo) >= endMs)
    if (!candidate) throw err("WAITLIST_ENTRY_NOT_FOUND", {calendarId: calendar.id, start})
    const booking = await this.kernel.bookings.create({
      calendarId: calendar.id,
      start,
      end,
      customerName: candidate.customerName,
      customerEmail: candidate.customerEmail,
    }, ctx)
    const now = this.kernel.iso()
    const entry = (await this.adapter.waitlistEntries.update(candidate.id, {
      status: "booked",
      bookingId: booking.id,
      offeredAt: now,
      offerExpiresAt: this.kernel.iso(this.kernel.now() + this.kernel.config.noShow.waitlistOfferMinutes * 60_000),
    }))!
    await this.kernel.audit("waitlistEntry", entry.id, "fill", "allow", ctx, {bookingId: booking.id})
    await this.kernel.notify("booking.waitlist.filled", entry.customerEmail, {bookingId: booking.id, startsAt: start})
    return {entry, booking}
  }

  async execute(action: string, input: any, ctx: BookingContext = {}): Promise<unknown> {
    const data = input ?? {}
    switch (action) {
      case "set-policy": return this.setPolicy(data, ctx)
      case "detect": return this.detect(data.bookingId, ctx, false)
      case "mark": return this.detect(data.bookingId, ctx, true)
      case "contest": return this.contest(data.recordId, data.evidence, ctx)
      case "resolve": return this.resolve(data.recordId, data.decision, data.reason, ctx)
      case "list": return this.list(data, ctx)
      case "waitlist-add": return this.waitlistAdd(data, ctx)
      case "waitlist-list": return this.waitlistList(data, ctx)
      case "waitlist-fill": return this.waitlistFill(data, ctx)
      default: throw err("VALIDATION_FAILED", {field: "action", value: action})
    }
  }
}

export async function seedDemo(kernel: KitBookingKernel, ctx: BookingContext = {}): Promise<Record<string, unknown>> {
  const caps = kernel.config.capabilities
  if (!caps.includes("availability") || !caps.includes("calendars")) return {seeded: false, reason: "calendars or availability disabled"}
  const existing = await kernel.resources.list({}, ctx)
  const resource = existing[0] ?? await kernel.resources.create({name: "Demo Room", capacity: 2, price: 5000, depositAmount: 1500}, ctx)
  const calendars = await kernel.calendars.list({resourceId: resource.id}, ctx)
  const calendar = calendars[0] ?? await kernel.calendars.create({resourceId: resource.id, name: "Demo Calendar", rules: [{dayOfWeek: 1, start: "09:00", end: "17:00"}, {dayOfWeek: 2, start: "09:00", end: "17:00"}]}, ctx)
  return {seeded: true, resourceId: resource.id, calendarId: calendar.id}
}
