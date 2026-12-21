import {defineCommand, defineQuery, t} from "raiton/contracts"

const ctx = {
  actorId: t.optional(t.string()),
  tenantId: t.optional(t.string()),
  correlationId: t.optional(t.string()),
  requestId: t.optional(t.string()),
}

export const ResourcesCreateCommand = defineCommand({
  name: "booking.resources.create",
  version: 1,
  description: "Cr\u00e9er une ressource r\u00e9servable.",
  payload: t.object({
    name: t.string().min(1),
    capacity: t.optional(t.number()),
    attributes: t.optional(t.any()),
    price: t.optional(t.number()),
    currency: t.optional(t.string().min(1)),
    depositAmount: t.optional(t.number()),
    active: t.optional(t.boolean()),
    ...ctx,
  }),
})
export const ResourcesUpdateCommand = defineCommand({
  name: "booking.resources.update",
  version: 1,
  description: "Mettre \u00e0 jour une ressource.",
  payload: t.object({
    resourceId: t.string().min(1),
    patch: t.any(),
    ...ctx,
  }),
})
export const ResourcesGetQuery = defineQuery({
  name: "booking.resources.get",
  version: 1,
  description: "Lire une ressource.",
  payload: t.object({
    resourceId: t.string().min(1),
    ...ctx,
  }),
})
export const ResourcesListQuery = defineQuery({
  name: "booking.resources.list",
  version: 1,
  description: "Lister les ressources.",
  payload: t.object({
    active: t.optional(t.boolean()),
    ...ctx,
  }),
})
export const AvailabilitySetRulesCommand = defineCommand({
  name: "booking.availability.set-rules",
  version: 1,
  description: "D\u00e9finir les r\u00e8gles et exceptions d'un calendrier.",
  payload: t.object({
    calendarId: t.string().min(1),
    rules: t.any(),
    exceptions: t.optional(t.any()),
    ...ctx,
  }),
})
export const AvailabilityGetRulesQuery = defineQuery({
  name: "booking.availability.get-rules",
  version: 1,
  description: "Lire les r\u00e8gles d'un calendrier.",
  payload: t.object({
    calendarId: t.string().min(1),
    ...ctx,
  }),
})
export const AvailabilitySlotsQuery = defineQuery({
  name: "booking.availability.slots",
  version: 1,
  description: "Calculer les cr\u00e9neaux disponibles.",
  payload: t.object({
    calendarId: t.optional(t.string().min(1)),
    resourceId: t.optional(t.string().min(1)),
    from: t.string().min(1),
    to: t.string().min(1),
    ...ctx,
  }),
})
export const CalendarsCreateCommand = defineCommand({
  name: "booking.calendars.create",
  version: 1,
  description: "Cr\u00e9er un calendrier.",
  payload: t.object({
    resourceId: t.string().min(1),
    name: t.string().min(1),
    timezone: t.optional(t.string().min(1)),
    ownerId: t.optional(t.string().min(1)),
    rules: t.optional(t.any()),
    slotMinutes: t.optional(t.number()),
    ...ctx,
  }),
})
export const CalendarsGetQuery = defineQuery({
  name: "booking.calendars.get",
  version: 1,
  description: "Lire un calendrier.",
  payload: t.object({
    calendarId: t.string().min(1),
    ...ctx,
  }),
})
export const CalendarsUpdateCommand = defineCommand({
  name: "booking.calendars.update",
  version: 1,
  description: "Mettre \u00e0 jour un calendrier.",
  payload: t.object({
    calendarId: t.string().min(1),
    patch: t.any(),
    ...ctx,
  }),
})
export const CalendarsListQuery = defineQuery({
  name: "booking.calendars.list",
  version: 1,
  description: "Lister les calendriers.",
  payload: t.object({
    resourceId: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const CalendarsSyncCommand = defineCommand({
  name: "booking.calendars.sync",
  version: 1,
  description: "Synchroniser un calendrier externe.",
  payload: t.object({
    calendarId: t.string().min(1),
    ...ctx,
  }),
})
export const BookingsCreateCommand = defineCommand({
  name: "booking.bookings.create",
  version: 1,
  description: "Cr\u00e9er une r\u00e9servation avec verrou atomique.",
  payload: t.object({
    resourceId: t.optional(t.string().min(1)),
    calendarId: t.optional(t.string().min(1)),
    start: t.string().min(1),
    end: t.optional(t.string().min(1)),
    customerName: t.string().min(1),
    customerEmail: t.string().min(1),
    customerPhone: t.optional(t.string().min(1)),
    partySize: t.optional(t.number()),
    notes: t.optional(t.string().min(1)),
    timezone: t.optional(t.string().min(1)),
    idempotencyKey: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const BookingsConfirmCommand = defineCommand({
  name: "booking.bookings.confirm",
  version: 1,
  description: "Confirmer une r\u00e9servation.",
  payload: t.object({
    bookingId: t.string().min(1),
    ...ctx,
  }),
})
export const BookingsRescheduleCommand = defineCommand({
  name: "booking.bookings.reschedule",
  version: 1,
  description: "Modifier un cr\u00e9neau de r\u00e9servation.",
  payload: t.object({
    bookingId: t.string().min(1),
    start: t.string().min(1),
    end: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const BookingsCancelCommand = defineCommand({
  name: "booking.bookings.cancel",
  version: 1,
  description: "Annuler une r\u00e9servation.",
  payload: t.object({
    bookingId: t.string().min(1),
    reason: t.string().min(1),
    by: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const BookingsCompleteCommand = defineCommand({
  name: "booking.bookings.complete",
  version: 1,
  description: "Marquer une r\u00e9servation termin\u00e9e.",
  payload: t.object({
    bookingId: t.string().min(1),
    ...ctx,
  }),
})
export const BookingsGetQuery = defineQuery({
  name: "booking.bookings.get",
  version: 1,
  description: "Lire une r\u00e9servation.",
  payload: t.object({
    bookingId: t.string().min(1),
    ...ctx,
  }),
})
export const BookingsListQuery = defineQuery({
  name: "booking.bookings.list",
  version: 1,
  description: "Lister les r\u00e9servations.",
  payload: t.object({
    resourceId: t.optional(t.string().min(1)),
    calendarId: t.optional(t.string().min(1)),
    status: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const DepositsRequestCommand = defineCommand({
  name: "booking.deposits.request",
  version: 1,
  description: "Demander un acompte.",
  payload: t.object({
    bookingId: t.string().min(1),
    amount: t.optional(t.number()),
    percent: t.optional(t.number()),
    ...ctx,
  }),
})
export const DepositsPayCommand = defineCommand({
  name: "booking.deposits.pay",
  version: 1,
  description: "Payer un acompte.",
  payload: t.object({
    bookingId: t.string().min(1),
    payment: t.optional(t.any()),
    ...ctx,
  }),
})
export const DepositsRefundCommand = defineCommand({
  name: "booking.deposits.refund",
  version: 1,
  description: "Rembourser un acompte selon la politique.",
  payload: t.object({
    bookingId: t.string().min(1),
    reason: t.string().min(1),
    ...ctx,
  }),
})
export const DepositsForfeitCommand = defineCommand({
  name: "booking.deposits.forfeit",
  version: 1,
  description: "Confisquer un acompte.",
  payload: t.object({
    bookingId: t.string().min(1),
    reason: t.string().min(1),
    ...ctx,
  }),
})
export const DepositsGetQuery = defineQuery({
  name: "booking.deposits.get",
  version: 1,
  description: "Lire l'acompte d'une r\u00e9servation.",
  payload: t.object({
    bookingId: t.string().min(1),
    ...ctx,
  }),
})
export const NoShowSetPolicyCommand = defineCommand({
  name: "booking.no-show.set-policy",
  version: 1,
  description: "Cr\u00e9er ou mettre \u00e0 jour une politique de no-show.",
  payload: t.object({
    name: t.string().min(1),
    graceMinutes: t.optional(t.number()),
    feeAmount: t.optional(t.number()),
    feeCurrency: t.optional(t.string().min(1)),
    waitlistEnabled: t.optional(t.boolean()),
    ...ctx,
  }),
})
export const NoShowDetectCommand = defineCommand({
  name: "booking.no-show.detect",
  version: 1,
  description: "D\u00e9tecter un no-show.",
  payload: t.object({
    bookingId: t.string().min(1),
    ...ctx,
  }),
})
export const NoShowMarkCommand = defineCommand({
  name: "booking.no-show.mark",
  version: 1,
  description: "Marquer manuellement un no-show.",
  payload: t.object({
    bookingId: t.string().min(1),
    ...ctx,
  }),
})
export const NoShowContestCommand = defineCommand({
  name: "booking.no-show.contest",
  version: 1,
  description: "Contester un no-show.",
  payload: t.object({
    recordId: t.string().min(1),
    evidence: t.any(),
    ...ctx,
  }),
})
export const NoShowResolveCommand = defineCommand({
  name: "booking.no-show.resolve",
  version: 1,
  description: "R\u00e9soudre un no-show (frais maintenus ou annul\u00e9s).",
  payload: t.object({
    recordId: t.string().min(1),
    decision: t.string().min(1),
    reason: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const NoShowListQuery = defineQuery({
  name: "booking.no-show.list",
  version: 1,
  description: "Lister les no-shows.",
  payload: t.object({
    bookingId: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const NoShowWaitlistAddCommand = defineCommand({
  name: "booking.no-show.waitlist-add",
  version: 1,
  description: "Ajouter une entr\u00e9e en liste d'attente.",
  payload: t.object({
    calendarId: t.string().min(1),
    resourceId: t.optional(t.string().min(1)),
    customerName: t.string().min(1),
    customerEmail: t.string().min(1),
    preferredFrom: t.string().min(1),
    preferredTo: t.string().min(1),
    ...ctx,
  }),
})
export const NoShowWaitlistListQuery = defineQuery({
  name: "booking.no-show.waitlist-list",
  version: 1,
  description: "Lister la liste d'attente.",
  payload: t.object({
    calendarId: t.optional(t.string().min(1)),
    ...ctx,
  }),
})
export const NoShowWaitlistFillCommand = defineCommand({
  name: "booking.no-show.waitlist-fill",
  version: 1,
  description: "R\u00e9attribuer un cr\u00e9neau \u00e0 la liste d'attente.",
  payload: t.object({
    calendarId: t.string().min(1),
    start: t.string().min(1),
    end: t.optional(t.string().min(1)),
    ...ctx,
  }),
})

export const BOOKING_CQRS_CONTRACTS = {
  ResourcesCreateCommand,
  ResourcesUpdateCommand,
  ResourcesGetQuery,
  ResourcesListQuery,
  AvailabilitySetRulesCommand,
  AvailabilityGetRulesQuery,
  AvailabilitySlotsQuery,
  CalendarsCreateCommand,
  CalendarsGetQuery,
  CalendarsUpdateCommand,
  CalendarsListQuery,
  CalendarsSyncCommand,
  BookingsCreateCommand,
  BookingsConfirmCommand,
  BookingsRescheduleCommand,
  BookingsCancelCommand,
  BookingsCompleteCommand,
  BookingsGetQuery,
  BookingsListQuery,
  DepositsRequestCommand,
  DepositsPayCommand,
  DepositsRefundCommand,
  DepositsForfeitCommand,
  DepositsGetQuery,
  NoShowSetPolicyCommand,
  NoShowDetectCommand,
  NoShowMarkCommand,
  NoShowContestCommand,
  NoShowResolveCommand,
  NoShowListQuery,
  NoShowWaitlistAddCommand,
  NoShowWaitlistListQuery,
  NoShowWaitlistFillCommand,
} as const
