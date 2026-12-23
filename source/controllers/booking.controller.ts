import "reflect-metadata"
import {Authenticate, CurrentUser, Public, Scopes} from "raiton/auth"
import {Body, Controllable, Get, HealthCheck, Hookable, Post, Req} from "raiton/framework"
import {Input, Output} from "raiton/contracts"
import type {AuthPrincipal} from "raiton/types"
import {KitBookingRuntime} from "../kernel.ts"
import {kitBookingHealth} from "../plugin.ts"
import {BOOKING_ERRORS, BookingError, isBookingError} from "../errors.ts"
import type {BookingContext} from "../types.ts"
import {
  HealthOutput,
  View,
  AvailabilityGetRulesQueryBody,
  AvailabilityGetRulesQueryQuery,
  AvailabilitySetRulesCommandBody,
  AvailabilitySlotsQueryBody,
  AvailabilitySlotsQueryQuery,
  BookingsCancelCommandBody,
  BookingsCompleteCommandBody,
  BookingsConfirmCommandBody,
  BookingsCreateCommandBody,
  BookingsGetQueryBody,
  BookingsGetQueryQuery,
  BookingsListQueryBody,
  BookingsListQueryQuery,
  BookingsRescheduleCommandBody,
  CalendarsCreateCommandBody,
  CalendarsGetQueryBody,
  CalendarsGetQueryQuery,
  CalendarsListQueryBody,
  CalendarsListQueryQuery,
  CalendarsSyncCommandBody,
  CalendarsUpdateCommandBody,
  DepositsForfeitCommandBody,
  DepositsGetQueryBody,
  DepositsGetQueryQuery,
  DepositsPayCommandBody,
  DepositsRefundCommandBody,
  DepositsRequestCommandBody,
  NoShowContestCommandBody,
  NoShowDetectCommandBody,
  NoShowListQueryBody,
  NoShowListQueryQuery,
  NoShowMarkCommandBody,
  NoShowResolveCommandBody,
  NoShowSetPolicyCommandBody,
  NoShowWaitlistAddCommandBody,
  NoShowWaitlistFillCommandBody,
  NoShowWaitlistListQueryBody,
  NoShowWaitlistListQueryQuery,
  ResourcesCreateCommandBody,
  ResourcesGetQueryBody,
  ResourcesGetQueryQuery,
  ResourcesListQueryBody,
  ResourcesListQueryQuery,
  ResourcesUpdateCommandBody,
} from "../http/contracts.ts"

function kit() {
  return KitBookingRuntime.require()
}

export async function run<T>(work: () => Promise<T> | T): Promise<T | Record<string, unknown>> {
  try {
    return await work()
  } catch (error) {
    if (isBookingError(error)) {
      return {
        error: true,
        code: error.code,
        status: error.status,
        statusCode: error.status,
        message: error.message,
        ...(error.details ? {details: error.details} : {}),
        docsUrl: error.docsUrl,
      }
    }
    throw error
  }
}

function header(req: any, name: string): string | undefined {
  const headers = req?.headers
  if (!headers) return undefined
  if (typeof headers.get === "function") return headers.get(name) ?? undefined
  return headers[name] ?? headers[name.toLowerCase()] ?? undefined
}

export function requestContext(req: any, principal: AuthPrincipal | null = null): BookingContext {
  const tenantHeader = header(req, "x-tenant-id") ?? header(req, "x-organization-id")
  const principalTenant = (principal?.attributes as any)?.tenantId ?? (principal?.attributes as any)?.organizationId ?? null
  return {
    actorId: principal?.id ?? null,
    tenantId: tenantHeader ?? principalTenant ?? null,
    correlationId: req?.state?.requestId ?? header(req, "x-correlation-id") ?? null,
    requestId: req?.state?.requestId ?? null,
    ip: req?.ip ?? header(req, "x-forwarded-for") ?? null,
  }
}

function principalOrFail(principal: AuthPrincipal | null): AuthPrincipal {
  if (!principal) {
    throw Object.assign(new BookingError(BOOKING_ERRORS.PERMISSION_DENIED, {reason: "unauthenticated"}), {status: 401})
  }
  return principal
}

@Hookable()
@Controllable("/booking")
export class KitBookingController {
  @Get("/health")
  @Public()
  @HealthCheck({summary: "Santé de @raiton/kit-booking"})
  @Output(HealthOutput)
  health() {
    return run(() => kitBookingHealth())
  }

  @Post("/resources/create")
  @Authenticate("jwt")
  @Scopes("booking:resources")
  @Input(ResourcesCreateCommandBody)
  @Output(View)
  resourcesCreate(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("resources").execute("create", body ?? {}, requestContext(req, principal)))
  }
  @Post("/resources/update")
  @Authenticate("jwt")
  @Scopes("booking:resources")
  @Input(ResourcesUpdateCommandBody)
  @Output(View)
  resourcesUpdate(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("resources").execute("update", body ?? {}, requestContext(req, principal)))
  }
  @Get("/resources/get")
  @Authenticate("jwt")
  @Scopes("booking:resources")
  @Input({query: ResourcesGetQueryQuery})
  @Output(View)
  resourcesGet(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("resources").execute("get", q, requestContext(req, principal)))
  }
  @Get("/resources/list")
  @Authenticate("jwt")
  @Scopes("booking:resources")
  @Input({query: ResourcesListQueryQuery})
  @Output(View)
  resourcesList(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("resources").execute("list", q, requestContext(req, principal)))
  }
  @Post("/availability/set-rules")
  @Authenticate("jwt")
  @Scopes("booking:availability")
  @Input(AvailabilitySetRulesCommandBody)
  @Output(View)
  availabilitySetRules(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("availability").execute("set-rules", body ?? {}, requestContext(req, principal)))
  }
  @Get("/availability/get-rules")
  @Authenticate("jwt")
  @Scopes("booking:availability")
  @Input({query: AvailabilityGetRulesQueryQuery})
  @Output(View)
  availabilityGetRules(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("availability").execute("get-rules", q, requestContext(req, principal)))
  }
  @Get("/availability/slots")
  @Authenticate("jwt")
  @Scopes("booking:availability")
  @Input({query: AvailabilitySlotsQueryQuery})
  @Output(View)
  availabilitySlots(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("availability").execute("slots", q, requestContext(req, principal)))
  }
  @Post("/calendars/create")
  @Authenticate("jwt")
  @Scopes("booking:calendars")
  @Input(CalendarsCreateCommandBody)
  @Output(View)
  calendarsCreate(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("calendars").execute("create", body ?? {}, requestContext(req, principal)))
  }
  @Get("/calendars/get")
  @Authenticate("jwt")
  @Scopes("booking:calendars")
  @Input({query: CalendarsGetQueryQuery})
  @Output(View)
  calendarsGet(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("calendars").execute("get", q, requestContext(req, principal)))
  }
  @Post("/calendars/update")
  @Authenticate("jwt")
  @Scopes("booking:calendars")
  @Input(CalendarsUpdateCommandBody)
  @Output(View)
  calendarsUpdate(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("calendars").execute("update", body ?? {}, requestContext(req, principal)))
  }
  @Get("/calendars/list")
  @Authenticate("jwt")
  @Scopes("booking:calendars")
  @Input({query: CalendarsListQueryQuery})
  @Output(View)
  calendarsList(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("calendars").execute("list", q, requestContext(req, principal)))
  }
  @Post("/calendars/sync")
  @Authenticate("jwt")
  @Scopes("booking:calendars")
  @Input(CalendarsSyncCommandBody)
  @Output(View)
  calendarsSync(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("calendars").execute("sync", body ?? {}, requestContext(req, principal)))
  }
  @Post("/bookings/create")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input(BookingsCreateCommandBody)
  @Output(View)
  bookingsCreate(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("bookings").execute("create", body ?? {}, requestContext(req, principal)))
  }
  @Post("/bookings/confirm")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input(BookingsConfirmCommandBody)
  @Output(View)
  bookingsConfirm(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("bookings").execute("confirm", body ?? {}, requestContext(req, principal)))
  }
  @Post("/bookings/reschedule")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input(BookingsRescheduleCommandBody)
  @Output(View)
  bookingsReschedule(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("bookings").execute("reschedule", body ?? {}, requestContext(req, principal)))
  }
  @Post("/bookings/cancel")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input(BookingsCancelCommandBody)
  @Output(View)
  bookingsCancel(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("bookings").execute("cancel", body ?? {}, requestContext(req, principal)))
  }
  @Post("/bookings/complete")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input(BookingsCompleteCommandBody)
  @Output(View)
  bookingsComplete(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("bookings").execute("complete", body ?? {}, requestContext(req, principal)))
  }
  @Get("/bookings/get")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input({query: BookingsGetQueryQuery})
  @Output(View)
  bookingsGet(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("bookings").execute("get", q, requestContext(req, principal)))
  }
  @Get("/bookings/list")
  @Authenticate("jwt")
  @Scopes("booking:bookings")
  @Input({query: BookingsListQueryQuery})
  @Output(View)
  bookingsList(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("bookings").execute("list", q, requestContext(req, principal)))
  }
  @Post("/deposits/request")
  @Authenticate("jwt")
  @Scopes("booking:deposits")
  @Input(DepositsRequestCommandBody)
  @Output(View)
  depositsRequest(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("deposits").execute("request", body ?? {}, requestContext(req, principal)))
  }
  @Post("/deposits/pay")
  @Authenticate("jwt")
  @Scopes("booking:deposits")
  @Input(DepositsPayCommandBody)
  @Output(View)
  depositsPay(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("deposits").execute("pay", body ?? {}, requestContext(req, principal)))
  }
  @Post("/deposits/refund")
  @Authenticate("jwt")
  @Scopes("booking:deposits")
  @Input(DepositsRefundCommandBody)
  @Output(View)
  depositsRefund(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("deposits").execute("refund", body ?? {}, requestContext(req, principal)))
  }
  @Post("/deposits/forfeit")
  @Authenticate("jwt")
  @Scopes("booking:deposits")
  @Input(DepositsForfeitCommandBody)
  @Output(View)
  depositsForfeit(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("deposits").execute("forfeit", body ?? {}, requestContext(req, principal)))
  }
  @Get("/deposits/get")
  @Authenticate("jwt")
  @Scopes("booking:deposits")
  @Input({query: DepositsGetQueryQuery})
  @Output(View)
  depositsGet(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("deposits").execute("get", q, requestContext(req, principal)))
  }
  @Post("/no-show/set-policy")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowSetPolicyCommandBody)
  @Output(View)
  noShowSetPolicy(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("set-policy", body ?? {}, requestContext(req, principal)))
  }
  @Post("/no-show/detect")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowDetectCommandBody)
  @Output(View)
  noShowDetect(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("detect", body ?? {}, requestContext(req, principal)))
  }
  @Post("/no-show/mark")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowMarkCommandBody)
  @Output(View)
  noShowMark(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("mark", body ?? {}, requestContext(req, principal)))
  }
  @Post("/no-show/contest")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowContestCommandBody)
  @Output(View)
  noShowContest(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("contest", body ?? {}, requestContext(req, principal)))
  }
  @Post("/no-show/resolve")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowResolveCommandBody)
  @Output(View)
  noShowResolve(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("resolve", body ?? {}, requestContext(req, principal)))
  }
  @Get("/no-show/list")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input({query: NoShowListQueryQuery})
  @Output(View)
  noShowList(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("no-show").execute("list", q, requestContext(req, principal)))
  }
  @Post("/no-show/waitlist-add")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowWaitlistAddCommandBody)
  @Output(View)
  noShowWaitlistAdd(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("waitlist-add", body ?? {}, requestContext(req, principal)))
  }
  @Get("/no-show/waitlist-list")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input({query: NoShowWaitlistListQueryQuery})
  @Output(View)
  noShowWaitlistList(@CurrentUser() principal: AuthPrincipal | null, @Req() req: any) {
    principalOrFail(principal)
    const q = req?.query ?? {}
    return run(() => kit().serviceFor("no-show").execute("waitlist-list", q, requestContext(req, principal)))
  }
  @Post("/no-show/waitlist-fill")
  @Authenticate("jwt")
  @Scopes("booking:no-show")
  @Input(NoShowWaitlistFillCommandBody)
  @Output(View)
  noShowWaitlistFill(@CurrentUser() principal: AuthPrincipal | null, @Body() body: any, @Req() req: any) {
    principalOrFail(principal)
    return run(() => kit().serviceFor("no-show").execute("waitlist-fill", body ?? {}, requestContext(req, principal)))
  }
}
