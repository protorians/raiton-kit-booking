import "reflect-metadata"
import {afterEach, describe, expect, it} from "bun:test"
import {BOOKING_ERRORS} from "../source/index.ts"
import {adminContext, clean, makeKernel, seedCalendar, TestClock} from "./helpers.ts"

afterEach(() => clean())

describe("availability, calendars and bookings", () => {
  it("creates resources and calendars, computes slots and respects exceptions", async () => {
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const {resource, calendar} = await seedCalendar(kernel, {capacity: 2}, ctx)
    expect(resource.capacity).toBe(2)
    expect(calendar.timezone).toBe("UTC")
    const rules = await kernel.availability.setRules({
      calendarId: calendar.id,
      rules: [{dayOfWeek: 1, start: "09:00", end: "11:00"}],
      exceptions: [{date: "2026-01-05", closed: false, start: "10:00", end: "11:00"}],
    }, ctx)
    expect(rules.rules).toHaveLength(1)
    const slots = await kernel.availability.slots({
      calendarId: calendar.id, from: "2026-01-05T00:00:00.000Z", to: "2026-01-06T00:00:00.000Z",
    }, ctx)
    expect(slots.map(slot => slot.start)).toEqual([
      "2026-01-05T10:00:00.000Z", "2026-01-05T10:30:00.000Z",
    ])
    const byResource = await kernel.availability.slots({
      resourceId: resource.id, from: "2026-01-06T00:00:00.000Z", to: "2026-01-07T00:00:00.000Z",
    }, ctx)
    expect(byResource).toHaveLength(0)
    await expect(kernel.calendars.create({resourceId: resource.id, name: "Dup"}, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.CALENDAR_CONFLICT.code})
    await expect(kernel.availability.setRules({calendarId: calendar.id, rules: [{dayOfWeek: 9, start: "10:00", end: "11:00"}]}, ctx))
      .rejects.toMatchObject({code: BOOKING_ERRORS.AVAILABILITY_RULE_INVALID.code})
  })

  it("books atomically, confirms, reschedules, completes and cancels", async () => {
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const {calendar, resource} = await seedCalendar(kernel, {capacity: 1}, ctx)
    const start = "2026-01-05T09:00:00.000Z"
    const end = "2026-01-05T09:30:00.000Z"
    const booking = await kernel.bookings.create({
      resourceId: resource.id, start, end, customerName: "Ada", customerEmail: "ada@example.test",
      idempotencyKey: "book-1",
    }, ctx)
    expect(booking.status).toBe("confirmed")
    expect(booking.lockId).toBeTruthy()
    expect(booking.confirmedAt).toBeTruthy()
    const replay = await kernel.bookings.create({
      resourceId: resource.id, start, end, customerName: "Ada", customerEmail: "ada@example.test",
      idempotencyKey: "book-1",
    }, ctx)
    expect(replay.id).toBe(booking.id)
    await expect(kernel.bookings.create({
      resourceId: resource.id, start, end, customerName: "Bob", customerEmail: "bob@example.test",
    }, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.SLOT_UNAVAILABLE.code})
    const [second] = await Promise.all([
      kernel.bookings.create({calendarId: calendar.id, start: "2026-01-05T10:00:00.000Z", end: "2026-01-05T10:30:00.000Z", customerName: "C", customerEmail: "c@example.test"}, ctx),
    ])
    const moved = await kernel.bookings.reschedule({bookingId: booking.id, start: "2026-01-05T11:00:00.000Z", end: "2026-01-05T11:30:00.000Z"}, ctx)
    expect(moved.startsAt).toBe("2026-01-05T11:00:00.000Z")
    await expect(kernel.bookings.reschedule({bookingId: booking.id, start: second.startsAt, end: second.endsAt}, ctx))
      .rejects.toMatchObject({code: BOOKING_ERRORS.SLOT_UNAVAILABLE.code})
    const completed = await kernel.bookings.complete(second.id, ctx)
    expect(completed.status).toBe("completed")
    await expect(kernel.bookings.reschedule({bookingId: booking.id, start: "2025-12-01T10:00:00.000Z"}, ctx))
      .rejects.toMatchObject({code: BOOKING_ERRORS.BOOKING_IN_PAST.code})
    const cancelled = await kernel.bookings.cancel(booking.id, "change of plans", "customer", ctx)
    expect(cancelled.status).toBe("cancelled")
    expect(await kernel.bookings.list({status: "cancelled"}, ctx)).toHaveLength(1)
  })

  it("prevents double-booking under concurrent requests", async () => {
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const {resource} = await seedCalendar(kernel, {capacity: 1}, ctx)
    const results = await Promise.allSettled([
      kernel.bookings.create({resourceId: resource.id, start: "2026-01-05T09:00:00.000Z", end: "2026-01-05T09:30:00.000Z", customerName: "A", customerEmail: "a@example.test"}, ctx),
      kernel.bookings.create({resourceId: resource.id, start: "2026-01-05T09:00:00.000Z", end: "2026-01-05T09:30:00.000Z", customerName: "B", customerEmail: "b@example.test"}, ctx),
    ])
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1)
    const rejected = results.filter(result => result.status === "rejected") as PromiseRejectedResult[]
    expect(rejected).toHaveLength(1)
    expect(rejected[0].reason.code).toBe(BOOKING_ERRORS.SLOT_UNAVAILABLE.code)
  })

  it("syncs external calendars and excludes busy intervals", async () => {
    const {kernel} = makeKernel({}, {
      hooks: {calendar: {sync: () => ({busy: [{start: "2026-01-05T09:00:00.000Z", end: "2026-01-05T10:00:00.000Z"}]})}},
    })
    const ctx = adminContext()
    const {calendar, resource} = await seedCalendar(kernel, {}, ctx)
    const synced = await kernel.calendars.sync(calendar.id, ctx)
    expect(synced.busy).toHaveLength(1)
    const slots = await kernel.availability.slots({calendarId: calendar.id, from: "2026-01-05T09:00:00.000Z", to: "2026-01-05T11:00:00.000Z"}, ctx)
    expect(slots.some(slot => slot.start === "2026-01-05T09:00:00.000Z")).toBe(false)
    await expect(kernel.bookings.create({
      resourceId: resource.id, start: "2026-01-05T09:00:00.000Z", end: "2026-01-05T09:30:00.000Z", customerName: "A", customerEmail: "a@example.test",
    }, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.SLOT_UNAVAILABLE.code})
  })
})

describe("deposits and no-show", () => {
  it("requests, pays, confirms and refunds deposits according to policy", async () => {
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const {resource} = await seedCalendar(kernel, {depositAmount: 1500, price: 5000}, ctx)
    const booking = await kernel.bookings.create({
      resourceId: resource.id, start: "2026-01-10T09:00:00.000Z", end: "2026-01-10T09:30:00.000Z", customerName: "Ada", customerEmail: "ada@example.test",
    }, ctx)
    expect(booking.status).toBe("pending_payment")
    const deposit = await kernel.deposits.request({bookingId: booking.id}, ctx)
    expect(deposit.status).toBe("required")
    expect(deposit.amount).toBe(1500)
    await expect(kernel.bookings.confirm(booking.id, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.BOOKING_INVALID_STATE.code})
    await expect(kernel.deposits.pay({bookingId: booking.id, payment: {outcome: "fail"}}, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.PAYMENT_FAILED.code})
    const paid = await kernel.deposits.pay({bookingId: booking.id}, ctx)
    expect(paid.status).toBe("paid")
    expect((await kernel.bookings.get(booking.id, ctx)).status).toBe("confirmed")
    const refunded = await kernel.deposits.refund(booking.id, "early cancellation", ctx)
    expect(refunded.status).toBe("refunded")
    expect(refunded.refundAmount).toBe(1500)
    expect(refunded.forfeitedAmount).toBe(0)
  })

  it("retains part of a late-cancellation deposit and supports forfeit", async () => {
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const {resource} = await seedCalendar(kernel, {depositAmount: 2000, price: 10000}, ctx)
    const booking = await kernel.bookings.create({
      resourceId: resource.id, start: "2026-01-01T10:00:00.000Z", end: "2026-01-01T10:30:00.000Z", customerName: "Late", customerEmail: "late@example.test",
    }, ctx)
    await kernel.deposits.request({bookingId: booking.id}, ctx)
    await kernel.deposits.pay({bookingId: booking.id}, ctx)
    const cancelled = await kernel.bookings.cancel(booking.id, "late", "customer", ctx)
    expect(cancelled.status).toBe("cancelled")
    const deposit = await kernel.deposits.get(booking.id, ctx)
    expect(deposit.status).toBe("partially_refunded")
    expect(deposit.refundAmount).toBe(1000)
    expect(deposit.forfeitedAmount).toBe(1000)

    const second = await kernel.bookings.create({
      resourceId: resource.id, start: "2026-01-10T09:00:00.000Z", end: "2026-01-10T09:30:00.000Z", customerName: "Forfeit", customerEmail: "f@example.test",
    }, ctx)
    await kernel.deposits.request({bookingId: second.id}, ctx)
    await kernel.deposits.pay({bookingId: second.id}, ctx)
    const forfeited = await kernel.deposits.forfeit(second.id, "policy", ctx)
    expect(forfeited.status).toBe("forfeited")
    expect(forfeited.forfeitedAmount).toBe(2000)
  })

  it("detects no-shows after grace, charges fees and handles contestation", async () => {
    const clock = new TestClock()
    const {kernel} = makeKernel({capabilities: ["foundation", "availability", "calendars", "resources", "bookings", "deposits", "no-show"]}, {clock})
    const ctx = adminContext()
    await kernel.noShow.setPolicy({name: "default", graceMinutes: 15, feeAmount: 2000, feeCurrency: "EUR"}, ctx)
    const {resource} = await seedCalendar(kernel, {}, ctx)
    const booking = await kernel.bookings.create({
      resourceId: resource.id, start: "2026-01-01T10:00:00.000Z", end: "2026-01-01T10:30:00.000Z", customerName: "Ghost", customerEmail: "ghost@example.test",
    }, ctx)
    await expect(kernel.noShow.detect(booking.id, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.NO_SHOW_NOT_ELIGIBLE.code})
    clock.advance(10 * 3_600_000 + 16 * 60_000)
    const record = await kernel.noShow.detect(booking.id, ctx)
    expect(record.status).toBe("detected")
    expect(record.feeCharged).toBe(true)
    expect(record.feeReference).toBeTruthy()
    expect((await kernel.bookings.get(booking.id, ctx)).status).toBe("no_show")
    const contested = await kernel.noShow.contest(record.id, {evidence: "camera"}, ctx)
    expect(contested.status).toBe("contested")
    const resolved = await kernel.noShow.resolve(record.id, "waive", "proved attendance", ctx)
    expect(resolved.status).toBe("resolved_waived")
    expect(resolved.feeCharged).toBe(false)
    expect(resolved.feeRefunded).toBe(true)
    expect(await kernel.noShow.list({bookingId: booking.id}, ctx)).toHaveLength(1)
  })

  it("manages waitlist entries and fills freed slots", async () => {
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const {calendar, resource} = await seedCalendar(kernel, {}, ctx)
    const entry = await kernel.noShow.waitlistAdd({
      calendarId: calendar.id, customerName: "Wait", customerEmail: "wait@example.test",
      preferredFrom: "2026-01-05T09:00:00.000Z", preferredTo: "2026-01-05T12:00:00.000Z",
    }, ctx)
    expect(entry.status).toBe("waiting")
    expect(await kernel.noShow.waitlistList({calendarId: calendar.id}, ctx)).toHaveLength(1)
    const filled = await kernel.noShow.waitlistFill({
      calendarId: calendar.id, start: "2026-01-05T09:00:00.000Z", end: "2026-01-05T09:30:00.000Z",
    }, ctx)
    expect(filled.entry.status).toBe("booked")
    expect(filled.booking.resourceId).toBe(resource.id)
    expect(filled.booking.customerEmail).toBe("wait@example.test")
    await expect(kernel.noShow.waitlistFill({
      calendarId: calendar.id, start: "2026-01-05T10:00:00.000Z", end: "2026-01-05T10:30:00.000Z",
    }, ctx)).rejects.toMatchObject({code: BOOKING_ERRORS.WAITLIST_ENTRY_NOT_FOUND.code})
  })
})
