/** Studio resources generated from the public contracts of @raiton/kit-booking. */
export interface BookingStudioResource {
  name: string
  label: string
  capability: string
  contract: string
  list?: string
  detail?: string
  actions: string[]
  sensitive?: boolean
}

export const BOOKING_STUDIO_RESOURCES: readonly BookingStudioResource[] = [
  {
    name: "availability",
    label: "Availability",
    capability: "availability",
    contract: "booking.availability.get-rules",
    list: "GET /booking/availability/get-rules",
    actions: ["booking.availability.set-rules"],
    sensitive: false,
  },
  {
    name: "calendars",
    label: "Calendars",
    capability: "calendars",
    contract: "booking.calendars.get",
    list: "GET /booking/calendars/get",
    actions: ["booking.calendars.create", "booking.calendars.update", "booking.calendars.sync"],
    sensitive: false,
  },
  {
    name: "resources",
    label: "Resources",
    capability: "resources",
    contract: "booking.resources.get",
    list: "GET /booking/resources/get",
    actions: ["booking.resources.create", "booking.resources.update"],
    sensitive: false,
  },
  {
    name: "bookings",
    label: "Bookings",
    capability: "bookings",
    contract: "booking.bookings.get",
    list: "GET /booking/bookings/get",
    actions: ["booking.bookings.create", "booking.bookings.confirm", "booking.bookings.reschedule", "booking.bookings.cancel"],
    sensitive: true,
  },
  {
    name: "deposits",
    label: "Deposits",
    capability: "deposits",
    contract: "booking.deposits.get",
    list: "GET /booking/deposits/get",
    actions: ["booking.deposits.request", "booking.deposits.pay", "booking.deposits.refund", "booking.deposits.forfeit"],
    sensitive: true,
  },
  {
    name: "no-show",
    label: "No-show",
    capability: "no-show",
    contract: "booking.no-show.list",
    list: "GET /booking/no-show/list",
    actions: ["booking.no-show.set-policy", "booking.no-show.detect", "booking.no-show.mark", "booking.no-show.contest"],
    sensitive: false,
  },
  {
    name: "health",
    label: "Diagnostic",
    capability: "foundation",
    contract: "booking.health",
    actions: [],
  },
]
