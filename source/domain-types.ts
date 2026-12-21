import type {BaseRecord} from "./types.ts"

export interface BookingResource extends BaseRecord {
  name: string
  capacity: number
  attributes: Record<string, unknown>
  price: number
  currency: string
  depositAmount?: number | null
  active: boolean
}

export interface AvailabilityRule {
  id: string
  calendarId: string
  dayOfWeek: number
  start: string
  end: string
  createdAt: string
  updatedAt: string
  tenantId?: string | null
}

export interface AvailabilityException {
  id: string
  calendarId: string
  date: string
  closed: boolean
  start?: string | null
  end?: string | null
  createdAt: string
  updatedAt: string
  tenantId?: string | null
}

export interface BookingCalendar extends BaseRecord {
  resourceId: string
  name: string
  timezone: string
  ownerId?: string | null
  slotMinutes: number
  active: boolean
  busy: Array<{start: string; end: string}>
  lastSyncedAt?: string | null
}

export type BookingStatus = "pending_payment" | "pending" | "confirmed" | "cancelled" | "completed" | "no_show"

export interface CalendarBooking extends BaseRecord {
  calendarId: string
  resourceId: string
  startsAt: string
  endsAt: string
  timezone: string
  status: BookingStatus
  customerName: string
  customerEmail: string
  customerPhone?: string | null
  partySize: number
  notes?: string | null
  depositRequired: boolean
  lockId?: string | null
  idempotencyKey?: string | null
  confirmedAt?: string | null
  cancelledAt?: string | null
  cancelReason?: string | null
  cancelledBy?: string | null
  completedAt?: string | null
  noShowAt?: string | null
  history: Array<{at: string; action: string; actorId?: string | null; note?: string | null}>
}

export interface SlotLock extends BaseRecord {
  calendarId: string
  resourceId: string
  startsAt: string
  endsAt: string
  bookingId?: string | null
  status: "active" | "confirmed" | "released" | "expired"
  expiresAt: string
}

export interface Deposit extends BaseRecord {
  bookingId: string
  amount: number
  currency: string
  status: "required" | "paid" | "refunded" | "partially_refunded" | "forfeited" | "failed"
  paymentReference?: string | null
  refundReference?: string | null
  refundAmount: number
  forfeitedAmount: number
  paidAt?: string | null
  refundedAt?: string | null
  history: Array<{at: string; action: string; actorId?: string | null; note?: string | null}>
}

export interface NoShowPolicy extends BaseRecord {
  name: string
  graceMinutes: number
  feeAmount: number
  feeCurrency: string
  waitlistEnabled: boolean
  active: boolean
}

export interface NoShowRecord extends BaseRecord {
  bookingId: string
  status: "detected" | "contested" | "resolved_upheld" | "resolved_waived"
  feeAmount: number
  feeCurrency: string
  feeCharged: boolean
  feeReference?: string | null
  feeRefunded: boolean
  evidence?: unknown
  resolution?: string | null
  detectedAt: string
  contestedAt?: string | null
  resolvedAt?: string | null
  resolvedBy?: string | null
  history: Array<{at: string; action: string; actorId?: string | null; note?: string | null}>
}

export interface WaitlistEntry extends BaseRecord {
  calendarId: string
  resourceId: string
  customerName: string
  customerEmail: string
  preferredFrom: string
  preferredTo: string
  status: "waiting" | "offered" | "booked" | "expired"
  bookingId?: string | null
  offeredAt?: string | null
  offerExpiresAt?: string | null
}
