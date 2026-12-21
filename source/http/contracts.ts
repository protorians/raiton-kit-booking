import {t} from "raiton/contracts"

export const ResourcesCreateCommandBody = t.object({name: t.string().min(1), capacity: t.optional(t.number()), attributes: t.optional(t.any()), price: t.optional(t.number()), currency: t.optional(t.string().min(1)), depositAmount: t.optional(t.number()), active: t.optional(t.boolean())})
export const ResourcesUpdateCommandBody = t.object({resourceId: t.string().min(1), patch: t.any()})
export const ResourcesGetQueryBody = t.object({resourceId: t.string().min(1)})
export const ResourcesGetQueryQuery = t.object({resourceId: t.optional(t.string().min(1))})
export const ResourcesListQueryBody = t.object({active: t.optional(t.boolean())})
export const ResourcesListQueryQuery = t.object({active: t.optional(t.boolean())})
export const AvailabilitySetRulesCommandBody = t.object({calendarId: t.string().min(1), rules: t.any(), exceptions: t.optional(t.any())})
export const AvailabilityGetRulesQueryBody = t.object({calendarId: t.string().min(1)})
export const AvailabilityGetRulesQueryQuery = t.object({calendarId: t.optional(t.string().min(1))})
export const AvailabilitySlotsQueryBody = t.object({calendarId: t.optional(t.string().min(1)), resourceId: t.optional(t.string().min(1)), from: t.string().min(1), to: t.string().min(1)})
export const AvailabilitySlotsQueryQuery = t.object({calendarId: t.optional(t.string().min(1)), resourceId: t.optional(t.string().min(1)), from: t.optional(t.string().min(1)), to: t.optional(t.string().min(1))})
export const CalendarsCreateCommandBody = t.object({resourceId: t.string().min(1), name: t.string().min(1), timezone: t.optional(t.string().min(1)), ownerId: t.optional(t.string().min(1)), rules: t.optional(t.any()), slotMinutes: t.optional(t.number())})
export const CalendarsGetQueryBody = t.object({calendarId: t.string().min(1)})
export const CalendarsGetQueryQuery = t.object({calendarId: t.optional(t.string().min(1))})
export const CalendarsUpdateCommandBody = t.object({calendarId: t.string().min(1), patch: t.any()})
export const CalendarsListQueryBody = t.object({resourceId: t.optional(t.string().min(1))})
export const CalendarsListQueryQuery = t.object({resourceId: t.optional(t.string().min(1))})
export const CalendarsSyncCommandBody = t.object({calendarId: t.string().min(1)})
export const BookingsCreateCommandBody = t.object({resourceId: t.optional(t.string().min(1)), calendarId: t.optional(t.string().min(1)), start: t.string().min(1), end: t.optional(t.string().min(1)), customerName: t.string().min(1), customerEmail: t.string().min(1), customerPhone: t.optional(t.string().min(1)), partySize: t.optional(t.number()), notes: t.optional(t.string().min(1)), timezone: t.optional(t.string().min(1)), idempotencyKey: t.optional(t.string().min(1))})
export const BookingsConfirmCommandBody = t.object({bookingId: t.string().min(1)})
export const BookingsRescheduleCommandBody = t.object({bookingId: t.string().min(1), start: t.string().min(1), end: t.optional(t.string().min(1))})
export const BookingsCancelCommandBody = t.object({bookingId: t.string().min(1), reason: t.string().min(1), by: t.optional(t.string().min(1))})
export const BookingsCompleteCommandBody = t.object({bookingId: t.string().min(1)})
export const BookingsGetQueryBody = t.object({bookingId: t.string().min(1)})
export const BookingsGetQueryQuery = t.object({bookingId: t.optional(t.string().min(1))})
export const BookingsListQueryBody = t.object({resourceId: t.optional(t.string().min(1)), calendarId: t.optional(t.string().min(1)), status: t.optional(t.string().min(1))})
export const BookingsListQueryQuery = t.object({resourceId: t.optional(t.string().min(1)), calendarId: t.optional(t.string().min(1)), status: t.optional(t.string().min(1))})
export const DepositsRequestCommandBody = t.object({bookingId: t.string().min(1), amount: t.optional(t.number()), percent: t.optional(t.number())})
export const DepositsPayCommandBody = t.object({bookingId: t.string().min(1), payment: t.optional(t.any())})
export const DepositsRefundCommandBody = t.object({bookingId: t.string().min(1), reason: t.string().min(1)})
export const DepositsForfeitCommandBody = t.object({bookingId: t.string().min(1), reason: t.string().min(1)})
export const DepositsGetQueryBody = t.object({bookingId: t.string().min(1)})
export const DepositsGetQueryQuery = t.object({bookingId: t.optional(t.string().min(1))})
export const NoShowSetPolicyCommandBody = t.object({name: t.string().min(1), graceMinutes: t.optional(t.number()), feeAmount: t.optional(t.number()), feeCurrency: t.optional(t.string().min(1)), waitlistEnabled: t.optional(t.boolean())})
export const NoShowDetectCommandBody = t.object({bookingId: t.string().min(1)})
export const NoShowMarkCommandBody = t.object({bookingId: t.string().min(1)})
export const NoShowContestCommandBody = t.object({recordId: t.string().min(1), evidence: t.any()})
export const NoShowResolveCommandBody = t.object({recordId: t.string().min(1), decision: t.string().min(1), reason: t.optional(t.string().min(1))})
export const NoShowListQueryBody = t.object({bookingId: t.optional(t.string().min(1))})
export const NoShowListQueryQuery = t.object({bookingId: t.optional(t.string().min(1))})
export const NoShowWaitlistAddCommandBody = t.object({calendarId: t.string().min(1), resourceId: t.optional(t.string().min(1)), customerName: t.string().min(1), customerEmail: t.string().min(1), preferredFrom: t.string().min(1), preferredTo: t.string().min(1)})
export const NoShowWaitlistListQueryBody = t.object({calendarId: t.optional(t.string().min(1))})
export const NoShowWaitlistListQueryQuery = t.object({calendarId: t.optional(t.string().min(1))})
export const NoShowWaitlistFillCommandBody = t.object({calendarId: t.string().min(1), start: t.string().min(1), end: t.optional(t.string().min(1))})

export const HealthOutput = t.object({
  status: t.string(),
  adapter: t.string(),
  adapterVersion: t.string(),
  capabilities: t.array(t.string()),
  pendingMigrations: t.array(t.string()),
  checks: t.any(),
})

export const View = t.any()

export interface BookingHttpContract {
  method: "GET" | "POST" | "PATCH" | "DELETE"
  path: string
  scopes: readonly string[]
  body?: any
  output?: any
}

export const BOOKING_HTTP_CONTRACTS = {
  health: {method: "GET", path: "/booking/health", scopes: [], output: HealthOutput},
  resources_create: {method: "POST", path: "/booking/resources/create", scopes: ["booking:resources"], body: ResourcesCreateCommandBody, output: View},
  resources_update: {method: "POST", path: "/booking/resources/update", scopes: ["booking:resources"], body: ResourcesUpdateCommandBody, output: View},
  resources_get: {method: "GET", path: "/booking/resources/get", scopes: ["booking:resources"], output: View},
  resources_list: {method: "GET", path: "/booking/resources/list", scopes: ["booking:resources"], output: View},
  availability_set_rules: {method: "POST", path: "/booking/availability/set-rules", scopes: ["booking:availability"], body: AvailabilitySetRulesCommandBody, output: View},
  availability_get_rules: {method: "GET", path: "/booking/availability/get-rules", scopes: ["booking:availability"], output: View},
  availability_slots: {method: "GET", path: "/booking/availability/slots", scopes: ["booking:availability"], output: View},
  calendars_create: {method: "POST", path: "/booking/calendars/create", scopes: ["booking:calendars"], body: CalendarsCreateCommandBody, output: View},
  calendars_get: {method: "GET", path: "/booking/calendars/get", scopes: ["booking:calendars"], output: View},
  calendars_update: {method: "POST", path: "/booking/calendars/update", scopes: ["booking:calendars"], body: CalendarsUpdateCommandBody, output: View},
  calendars_list: {method: "GET", path: "/booking/calendars/list", scopes: ["booking:calendars"], output: View},
  calendars_sync: {method: "POST", path: "/booking/calendars/sync", scopes: ["booking:calendars"], body: CalendarsSyncCommandBody, output: View},
  bookings_create: {method: "POST", path: "/booking/bookings/create", scopes: ["booking:bookings"], body: BookingsCreateCommandBody, output: View},
  bookings_confirm: {method: "POST", path: "/booking/bookings/confirm", scopes: ["booking:bookings"], body: BookingsConfirmCommandBody, output: View},
  bookings_reschedule: {method: "POST", path: "/booking/bookings/reschedule", scopes: ["booking:bookings"], body: BookingsRescheduleCommandBody, output: View},
  bookings_cancel: {method: "POST", path: "/booking/bookings/cancel", scopes: ["booking:bookings"], body: BookingsCancelCommandBody, output: View},
  bookings_complete: {method: "POST", path: "/booking/bookings/complete", scopes: ["booking:bookings"], body: BookingsCompleteCommandBody, output: View},
  bookings_get: {method: "GET", path: "/booking/bookings/get", scopes: ["booking:bookings"], output: View},
  bookings_list: {method: "GET", path: "/booking/bookings/list", scopes: ["booking:bookings"], output: View},
  deposits_request: {method: "POST", path: "/booking/deposits/request", scopes: ["booking:deposits"], body: DepositsRequestCommandBody, output: View},
  deposits_pay: {method: "POST", path: "/booking/deposits/pay", scopes: ["booking:deposits"], body: DepositsPayCommandBody, output: View},
  deposits_refund: {method: "POST", path: "/booking/deposits/refund", scopes: ["booking:deposits"], body: DepositsRefundCommandBody, output: View},
  deposits_forfeit: {method: "POST", path: "/booking/deposits/forfeit", scopes: ["booking:deposits"], body: DepositsForfeitCommandBody, output: View},
  deposits_get: {method: "GET", path: "/booking/deposits/get", scopes: ["booking:deposits"], output: View},
  no_show_set_policy: {method: "POST", path: "/booking/no-show/set-policy", scopes: ["booking:no-show"], body: NoShowSetPolicyCommandBody, output: View},
  no_show_detect: {method: "POST", path: "/booking/no-show/detect", scopes: ["booking:no-show"], body: NoShowDetectCommandBody, output: View},
  no_show_mark: {method: "POST", path: "/booking/no-show/mark", scopes: ["booking:no-show"], body: NoShowMarkCommandBody, output: View},
  no_show_contest: {method: "POST", path: "/booking/no-show/contest", scopes: ["booking:no-show"], body: NoShowContestCommandBody, output: View},
  no_show_resolve: {method: "POST", path: "/booking/no-show/resolve", scopes: ["booking:no-show"], body: NoShowResolveCommandBody, output: View},
  no_show_list: {method: "GET", path: "/booking/no-show/list", scopes: ["booking:no-show"], output: View},
  no_show_waitlist_add: {method: "POST", path: "/booking/no-show/waitlist-add", scopes: ["booking:no-show"], body: NoShowWaitlistAddCommandBody, output: View},
  no_show_waitlist_list: {method: "GET", path: "/booking/no-show/waitlist-list", scopes: ["booking:no-show"], output: View},
  no_show_waitlist_fill: {method: "POST", path: "/booking/no-show/waitlist-fill", scopes: ["booking:no-show"], body: NoShowWaitlistFillCommandBody, output: View},
} as const satisfies Record<string, BookingHttpContract>
