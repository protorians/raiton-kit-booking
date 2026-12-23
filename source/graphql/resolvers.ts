import "reflect-metadata"
import {Arg, GqlContext, GqlCurrentUser, Mutation, Query, Resolver} from "raiton/graphql"
import {Authenticate} from "raiton/auth"
import {t} from "raiton/contracts"
import type {AuthPrincipal} from "raiton/types"
import {Hookable} from "raiton/framework"
import {KitBookingRuntime} from "../kernel.ts"
import {requestContext} from "../controllers/booking.controller.ts"
import {BOOKING_ERRORS, BookingError} from "../errors.ts"

function kit() {
  return KitBookingRuntime.require()
}

function requirePrincipal(principal: AuthPrincipal | null): AuthPrincipal {
  if (!principal) {
    throw Object.assign(new BookingError(BOOKING_ERRORS.PERMISSION_DENIED, {reason: "unauthenticated"}), {status: 401})
  }
  return principal
}

/** Optional GraphQL surface delegating to the same kernel services and guards as REST/MCP. */
@Hookable()
@Resolver("KitBookingQuery")
@Authenticate("jwt")
export class KitBookingGraphQLResolver {
  @Query("bookingAvailability", {result: t.any(), scopes: ["booking:availability"]})
  async queryAvailability(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.optional(t.any())) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("availability").execute("get-rules", input ?? {}, requestContext(context, principal))
  }
  @Mutation("bookingAvailabilityAction", {result: t.any(), scopes: ["booking:availability"]})
  async mutateAvailability(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.any()) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("availability").execute("set-rules", input ?? {}, requestContext(context, principal))
  }
  @Query("bookingCalendars", {result: t.any(), scopes: ["booking:calendars"]})
  async queryCalendars(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.optional(t.any())) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("calendars").execute("get", input ?? {}, requestContext(context, principal))
  }
  @Mutation("bookingCalendarsAction", {result: t.any(), scopes: ["booking:calendars"]})
  async mutateCalendars(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.any()) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("calendars").execute("create", input ?? {}, requestContext(context, principal))
  }
  @Query("bookingResources", {result: t.any(), scopes: ["booking:resources"]})
  async queryResources(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.optional(t.any())) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("resources").execute("get", input ?? {}, requestContext(context, principal))
  }
  @Mutation("bookingResourcesAction", {result: t.any(), scopes: ["booking:resources"]})
  async mutateResources(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.any()) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("resources").execute("create", input ?? {}, requestContext(context, principal))
  }
  @Query("bookingBookings", {result: t.any(), scopes: ["booking:bookings"]})
  async queryBookings(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.optional(t.any())) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("bookings").execute("get", input ?? {}, requestContext(context, principal))
  }
  @Mutation("bookingBookingsAction", {result: t.any(), scopes: ["booking:bookings"]})
  async mutateBookings(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.any()) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("bookings").execute("create", input ?? {}, requestContext(context, principal))
  }
  @Query("bookingDeposits", {result: t.any(), scopes: ["booking:deposits"]})
  async queryDeposits(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.optional(t.any())) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("deposits").execute("get", input ?? {}, requestContext(context, principal))
  }
  @Mutation("bookingDepositsAction", {result: t.any(), scopes: ["booking:deposits"]})
  async mutateDeposits(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.any()) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("deposits").execute("request", input ?? {}, requestContext(context, principal))
  }
  @Query("bookingNoShow", {result: t.any(), scopes: ["booking:no-show"]})
  async queryNoShow(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.optional(t.any())) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("no-show").execute("list", input ?? {}, requestContext(context, principal))
  }
  @Mutation("bookingNoShowAction", {result: t.any(), scopes: ["booking:no-show"]})
  async mutateNoShow(
    @GqlCurrentUser() principal: AuthPrincipal | null,
    @Arg("input", t.any()) input: any,
    @GqlContext() context: any,
  ) {
    requirePrincipal(principal)
    return kit().serviceFor("no-show").execute("set-policy", input ?? {}, requestContext(context, principal))
  }
}

export const BOOKING_GRAPHQL_FIELDS = [
  {field: "bookingAvailability", type: "JSON", contract: "booking.availability.get-rules", args: ["input"]},
  {field: "bookingAvailabilityAction", type: "JSON", contract: "booking.availability.set-rules", args: ["input"], mutation: true},
  {field: "bookingCalendars", type: "JSON", contract: "booking.calendars.get", args: ["input"]},
  {field: "bookingCalendarsAction", type: "JSON", contract: "booking.calendars.create", args: ["input"], mutation: true},
  {field: "bookingResources", type: "JSON", contract: "booking.resources.get", args: ["input"]},
  {field: "bookingResourcesAction", type: "JSON", contract: "booking.resources.create", args: ["input"], mutation: true},
  {field: "bookingBookings", type: "JSON", contract: "booking.bookings.get", args: ["input"]},
  {field: "bookingBookingsAction", type: "JSON", contract: "booking.bookings.create", args: ["input"], mutation: true},
  {field: "bookingDeposits", type: "JSON", contract: "booking.deposits.get", args: ["input"]},
  {field: "bookingDepositsAction", type: "JSON", contract: "booking.deposits.request", args: ["input"], mutation: true},
  {field: "bookingNoShow", type: "JSON", contract: "booking.no-show.list", args: ["input"]},
  {field: "bookingNoShowAction", type: "JSON", contract: "booking.no-show.set-policy", args: ["input"], mutation: true},
] as const
