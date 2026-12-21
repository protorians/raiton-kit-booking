import "reflect-metadata"
import {MemoryKitBookingAdapter} from "../source/adapters/memory.ts"
import {createKitBookingKernel, KitBookingKernel, KitBookingRuntime, setKitBookingAdapter} from "../source/kernel.ts"
import {CAPABILITIES, type BookingConfigInput, type BookingContext, type BookingHooks, type CapabilityId} from "../source/types.ts"

process.env.BOOKING_SIGNING_KEY = "test-booking-signing-key"
process.env.BOOKING_ENCRYPTION_KEY = "test-booking-encryption-key"
export const ALL_CAPABILITIES: CapabilityId[] = [...CAPABILITIES]

export class TestClock {
  current: number
  constructor(start = Date.parse("2026-01-01T00:00:00.000Z")) { this.current = start }
  now = (): number => this.current
  advance(ms: number): number { this.current += ms; return this.current }
  advanceDays(days: number): number { return this.advance(days * 86_400_000) }
}

export function makeKernel(
  input: BookingConfigInput = {},
  options: {adapter?: MemoryKitBookingAdapter; clock?: TestClock; hooks?: BookingHooks} = {},
) {
  const adapter = options.adapter ?? new MemoryKitBookingAdapter()
  const clock = options.clock ?? new TestClock()
  KitBookingRuntime.reset()
  const kernel = createKitBookingKernel({capabilities: [...ALL_CAPABILITIES], ...input}, {
    adapter, now: clock.now, hooks: options.hooks, validateSecrets: false,
  })
  KitBookingRuntime.use(kernel)
  return {kernel, adapter, clock}
}

export function adminContext(overrides: BookingContext = {}): BookingContext {
  return {actorId: "operator-1", correlationId: "corr-1", ...overrides}
}

export async function seedCalendar(kernel: KitBookingKernel, overrides: {name?: string; capacity?: number; price?: number; depositAmount?: number | null; rules?: any[]} = {}, ctx: BookingContext = adminContext()) {
  const resource = await kernel.resources.create({
    name: overrides.name ?? `Room ${Math.random().toString(36).slice(2, 8)}`,
    capacity: overrides.capacity ?? 1,
    price: overrides.price ?? 5000,
    currency: "EUR",
    depositAmount: overrides.depositAmount === undefined ? null : overrides.depositAmount,
  }, ctx)
  const calendar = await kernel.calendars.create({
    resourceId: resource.id,
    name: "Main calendar",
    timezone: "UTC",
    rules: overrides.rules ?? [1, 2, 3, 4, 5, 6, 0].map(dayOfWeek => ({dayOfWeek, start: "09:00", end: "17:00"})),
  }, ctx)
  return {resource, calendar}
}

export function clean(): void {
  KitBookingRuntime.reset()
  setKitBookingAdapter(null)
}
