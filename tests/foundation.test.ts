import "reflect-metadata"
import {afterEach, describe, expect, it} from "bun:test"
import {
  BOOKING_ERRORS,
  BookingError,
  CAPABILITIES,
  DEFAULT_BOOKING_CONFIG,
  MemoryKitBookingAdapter,
  createKitBookingKernel,
  kitBookingHealth,
  normalizeCapability,
  resolveBookingConfig,
  resolveCapabilities,
  validateBookingSecrets,
  validateKitBookingAdapter,
} from "../source/index.ts"
import {adminContext, clean, makeKernel, seedCalendar} from "./helpers.ts"

afterEach(() => clean())

describe("booking foundation", () => {
  it("resolves config and capabilities with fail-closed dependencies", () => {
    const config = resolveBookingConfig({})
    expect(config.capabilities).toEqual([...CAPABILITIES])
    expect(config.availability.slotMinutes).toBe(30)
    expect(config.bookings.requireDeposit).toBe(false)
    expect(config.deposits.defaultPercent).toBe(30)
    expect(config.noShow.graceMinutes).toBe(15)
    expect(DEFAULT_BOOKING_CONFIG.noShow.waitlistEnabled).toBe(true)
    expect(normalizeCapability("001")).toBe("foundation")
    expect(normalizeCapability("002")).toBe("availability")
    expect(normalizeCapability("reservation")).toBe("bookings")
    expect(normalizeCapability("no_show")).toBe("no-show")
    expect(resolveCapabilities(["availability"])).toEqual(["foundation", "availability"])
    expect(() => resolveCapabilities(["bookings"])).toThrow(BookingError)
    expect(() => resolveCapabilities(["deposits"])).toThrow(BookingError)
    expect(resolveCapabilities(["availability", "calendars", "bookings"])).toEqual(["foundation", "availability", "calendars", "bookings"])
    expect(() => resolveCapabilities(["nope"])).toThrow(BOOKING_ERRORS.CAPABILITY_UNKNOWN.message)
    expect(() => resolveBookingConfig({currency: "euro", quotas: {maxRecords: 0}})).toThrow(BOOKING_ERRORS.CONFIG_INVALID.message)
  })

  it("validates secrets, adapter completeness and health", async () => {
    const config = resolveBookingConfig({})
    const error = (() => { try { validateBookingSecrets(config, {}) } catch (e) { return e as BookingError } })() as BookingError
    expect(error.code).toBe(BOOKING_ERRORS.SECRET_MISSING.code)
    expect(error.details?.missing).toEqual(["BOOKING_SIGNING_KEY", "BOOKING_ENCRYPTION_KEY"])
    expect(() => validateBookingSecrets(config, {BOOKING_SIGNING_KEY: "a", BOOKING_ENCRYPTION_KEY: "b"})).not.toThrow()
    expect(() => createKitBookingKernel({capabilities: ["foundation"]}, {adapter: new MemoryKitBookingAdapter(), env: {}}))
      .toThrow(BOOKING_ERRORS.SECRET_MISSING.message)
    const adapter = new MemoryKitBookingAdapter()
    expect(() => validateKitBookingAdapter(adapter)).not.toThrow()
    const partial = new Proxy(adapter as any, {get(target, key) { return key === "slotLocks" ? undefined : target[key] }})
    expect(() => validateKitBookingAdapter(partial)).toThrow(BOOKING_ERRORS.ADAPTER_INCOMPLETE.message)
    const {kernel} = makeKernel()
    const health = await kitBookingHealth(kernel)
    expect(health.status).toBe("healthy")
    expect(health.capabilities).toEqual([...CAPABILITIES])
  })

  it("isolates tenants, gates capabilities and emits sanitized events", async () => {
    const {kernel} = makeKernel({capabilities: ["foundation", "availability", "calendars", "resources", "bookings"], multiTenant: true})
    const a = adminContext({tenantId: "org-a"})
    const b = adminContext({tenantId: "org-b"})
    const {calendar} = await seedCalendar(kernel, {}, a)
    expect(await kernel.calendars.list({}, b)).toHaveLength(0)
    await expect(kernel.calendars.get(calendar.id, b)).rejects.toMatchObject({code: BOOKING_ERRORS.CALENDAR_NOT_FOUND.code})
    await expect(kernel.calendars.list({}, {})).rejects.toMatchObject({code: BOOKING_ERRORS.TENANT_REQUIRED.code})
    await expect(kernel.deposits.get("x", a)).rejects.toMatchObject({code: BOOKING_ERRORS.CAPABILITY_DISABLED.code})
    const events: string[] = []
    kernel.events.on("*", name => { events.push(name) })
    await kernel.calendars.update({calendarId: calendar.id, patch: {name: "Updated"}}, a)
    expect(events).toContain("booking.audit.recorded")
  })
})
