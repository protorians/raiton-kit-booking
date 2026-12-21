import type {CapabilityId, BookingConfig} from "./types.ts"

export interface KitJobDefinition {
  name: string
  queue: string
  capability: CapabilityId
  description: string
  deduplicationKey: string
  retry: {attempts: number; backoffMs: number}
  dlq: boolean
  timeoutMs: number
  schedule: string | null
}

/** Job descriptors consumed by the host Raiton queue (dedupe, retry, DLQ, timeout). */
export const BOOKING_JOBS: readonly KitJobDefinition[] = [
  {
    name: "booking.availability.maintenance",
    queue: "booking-availability",
    capability: "availability",
    description: "Maintenance et nettoyage pour Availability.",
    deduplicationKey: "booking:availability:maintenance:{tenantId}:{bucket}",
    retry: {attempts: 3, backoffMs: 30_000},
    dlq: true,
    timeoutMs: 60_000,
    schedule: "0 * * * *",
  },
  {
    name: "booking.calendars.maintenance",
    queue: "booking-calendars",
    capability: "calendars",
    description: "Maintenance et nettoyage pour Calendars.",
    deduplicationKey: "booking:calendars:maintenance:{tenantId}:{bucket}",
    retry: {attempts: 3, backoffMs: 30_000},
    dlq: true,
    timeoutMs: 60_000,
    schedule: "0 * * * *",
  },
  {
    name: "booking.resources.maintenance",
    queue: "booking-resources",
    capability: "resources",
    description: "Maintenance et nettoyage pour Resources.",
    deduplicationKey: "booking:resources:maintenance:{tenantId}:{bucket}",
    retry: {attempts: 3, backoffMs: 30_000},
    dlq: true,
    timeoutMs: 60_000,
    schedule: "0 * * * *",
  },
  {
    name: "booking.bookings.maintenance",
    queue: "booking-bookings",
    capability: "bookings",
    description: "Maintenance et nettoyage pour Bookings.",
    deduplicationKey: "booking:bookings:maintenance:{tenantId}:{bucket}",
    retry: {attempts: 3, backoffMs: 30_000},
    dlq: true,
    timeoutMs: 60_000,
    schedule: "0 * * * *",
  },
  {
    name: "booking.deposits.maintenance",
    queue: "booking-deposits",
    capability: "deposits",
    description: "Maintenance et nettoyage pour Deposits.",
    deduplicationKey: "booking:deposits:maintenance:{tenantId}:{bucket}",
    retry: {attempts: 3, backoffMs: 30_000},
    dlq: true,
    timeoutMs: 60_000,
    schedule: "0 * * * *",
  },
  {
    name: "booking.no-show.maintenance",
    queue: "booking-no-show",
    capability: "no-show",
    description: "Maintenance et nettoyage pour No-show.",
    deduplicationKey: "booking:no-show:maintenance:{tenantId}:{bucket}",
    retry: {attempts: 3, backoffMs: 30_000},
    dlq: true,
    timeoutMs: 60_000,
    schedule: "0 * * * *",
  },
]

export const BOOKING_JOB_NAMES = [
  "booking.availability.maintenance",
  "booking.calendars.maintenance",
  "booking.resources.maintenance",
  "booking.bookings.maintenance",
  "booking.deposits.maintenance",
  "booking.no-show.maintenance",
] as const

export interface KitJobPlan {
  jobs: KitJobDefinition[]
  queues: string[]
  outbox: boolean
}

export function planKitBookingJobs(config: Pick<BookingConfig, "capabilities">): KitJobPlan {
  const enabled = new Set(config.capabilities)
  const jobs = BOOKING_JOBS.filter(job => enabled.has(job.capability))
  return {
    jobs: jobs.map(job => ({...job, retry: {...job.retry}})),
    queues: [...new Set(jobs.map(job => job.queue))],
    outbox: enabled.size > 2,
  }
}
