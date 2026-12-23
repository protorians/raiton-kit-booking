import "reflect-metadata"
import {CommandHandler, QueryHandler} from "raiton/cqrs"
import {Hookable} from "raiton/framework"
import {KitBookingRuntime, type KitBookingKernel} from "../kernel.ts"
import type {BookingContext} from "../types.ts"
import * as C from "./contracts.ts"

function kernel(): KitBookingKernel {
  return KitBookingRuntime.require()
}

function ctxOf(payload: Record<string, any>): BookingContext {
  return {
    actorId: payload.actorId ?? null,
    tenantId: payload.tenantId ?? null,
    correlationId: payload.correlationId ?? payload.requestId ?? null,
    requestId: payload.requestId ?? null,
  }
}

@Hookable()
@CommandHandler(C.ResourcesCreateCommand)
export class ResourcesCreateCommandHandler {
  async handle(message: any) {
    return kernel().track("resources.create", () =>
      kernel().serviceFor("resources").execute("create", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.ResourcesUpdateCommand)
export class ResourcesUpdateCommandHandler {
  async handle(message: any) {
    return kernel().track("resources.update", () =>
      kernel().serviceFor("resources").execute("update", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.ResourcesGetQuery)
export class ResourcesGetQueryHandler {
  async handle(message: any) {
    return kernel().track("resources.get", () =>
      kernel().serviceFor("resources").execute("get", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.ResourcesListQuery)
export class ResourcesListQueryHandler {
  async handle(message: any) {
    return kernel().track("resources.list", () =>
      kernel().serviceFor("resources").execute("list", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.AvailabilitySetRulesCommand)
export class AvailabilitySetRulesCommandHandler {
  async handle(message: any) {
    return kernel().track("availability.set-rules", () =>
      kernel().serviceFor("availability").execute("set-rules", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.AvailabilityGetRulesQuery)
export class AvailabilityGetRulesQueryHandler {
  async handle(message: any) {
    return kernel().track("availability.get-rules", () =>
      kernel().serviceFor("availability").execute("get-rules", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.AvailabilitySlotsQuery)
export class AvailabilitySlotsQueryHandler {
  async handle(message: any) {
    return kernel().track("availability.slots", () =>
      kernel().serviceFor("availability").execute("slots", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.CalendarsCreateCommand)
export class CalendarsCreateCommandHandler {
  async handle(message: any) {
    return kernel().track("calendars.create", () =>
      kernel().serviceFor("calendars").execute("create", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.CalendarsGetQuery)
export class CalendarsGetQueryHandler {
  async handle(message: any) {
    return kernel().track("calendars.get", () =>
      kernel().serviceFor("calendars").execute("get", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.CalendarsUpdateCommand)
export class CalendarsUpdateCommandHandler {
  async handle(message: any) {
    return kernel().track("calendars.update", () =>
      kernel().serviceFor("calendars").execute("update", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.CalendarsListQuery)
export class CalendarsListQueryHandler {
  async handle(message: any) {
    return kernel().track("calendars.list", () =>
      kernel().serviceFor("calendars").execute("list", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.CalendarsSyncCommand)
export class CalendarsSyncCommandHandler {
  async handle(message: any) {
    return kernel().track("calendars.sync", () =>
      kernel().serviceFor("calendars").execute("sync", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.BookingsCreateCommand)
export class BookingsCreateCommandHandler {
  async handle(message: any) {
    return kernel().track("bookings.create", () =>
      kernel().serviceFor("bookings").execute("create", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.BookingsConfirmCommand)
export class BookingsConfirmCommandHandler {
  async handle(message: any) {
    return kernel().track("bookings.confirm", () =>
      kernel().serviceFor("bookings").execute("confirm", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.BookingsRescheduleCommand)
export class BookingsRescheduleCommandHandler {
  async handle(message: any) {
    return kernel().track("bookings.reschedule", () =>
      kernel().serviceFor("bookings").execute("reschedule", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.BookingsCancelCommand)
export class BookingsCancelCommandHandler {
  async handle(message: any) {
    return kernel().track("bookings.cancel", () =>
      kernel().serviceFor("bookings").execute("cancel", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.BookingsCompleteCommand)
export class BookingsCompleteCommandHandler {
  async handle(message: any) {
    return kernel().track("bookings.complete", () =>
      kernel().serviceFor("bookings").execute("complete", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.BookingsGetQuery)
export class BookingsGetQueryHandler {
  async handle(message: any) {
    return kernel().track("bookings.get", () =>
      kernel().serviceFor("bookings").execute("get", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.BookingsListQuery)
export class BookingsListQueryHandler {
  async handle(message: any) {
    return kernel().track("bookings.list", () =>
      kernel().serviceFor("bookings").execute("list", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.DepositsRequestCommand)
export class DepositsRequestCommandHandler {
  async handle(message: any) {
    return kernel().track("deposits.request", () =>
      kernel().serviceFor("deposits").execute("request", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.DepositsPayCommand)
export class DepositsPayCommandHandler {
  async handle(message: any) {
    return kernel().track("deposits.pay", () =>
      kernel().serviceFor("deposits").execute("pay", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.DepositsRefundCommand)
export class DepositsRefundCommandHandler {
  async handle(message: any) {
    return kernel().track("deposits.refund", () =>
      kernel().serviceFor("deposits").execute("refund", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.DepositsForfeitCommand)
export class DepositsForfeitCommandHandler {
  async handle(message: any) {
    return kernel().track("deposits.forfeit", () =>
      kernel().serviceFor("deposits").execute("forfeit", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.DepositsGetQuery)
export class DepositsGetQueryHandler {
  async handle(message: any) {
    return kernel().track("deposits.get", () =>
      kernel().serviceFor("deposits").execute("get", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowSetPolicyCommand)
export class NoShowSetPolicyCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.set-policy", () =>
      kernel().serviceFor("no-show").execute("set-policy", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowDetectCommand)
export class NoShowDetectCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.detect", () =>
      kernel().serviceFor("no-show").execute("detect", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowMarkCommand)
export class NoShowMarkCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.mark", () =>
      kernel().serviceFor("no-show").execute("mark", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowContestCommand)
export class NoShowContestCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.contest", () =>
      kernel().serviceFor("no-show").execute("contest", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowResolveCommand)
export class NoShowResolveCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.resolve", () =>
      kernel().serviceFor("no-show").execute("resolve", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.NoShowListQuery)
export class NoShowListQueryHandler {
  async handle(message: any) {
    return kernel().track("no-show.list", () =>
      kernel().serviceFor("no-show").execute("list", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowWaitlistAddCommand)
export class NoShowWaitlistAddCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.waitlist-add", () =>
      kernel().serviceFor("no-show").execute("waitlist-add", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@QueryHandler(C.NoShowWaitlistListQuery)
export class NoShowWaitlistListQueryHandler {
  async handle(message: any) {
    return kernel().track("no-show.waitlist-list", () =>
      kernel().serviceFor("no-show").execute("waitlist-list", message.payload, ctxOf(message.payload)))
  }
}
@Hookable()
@CommandHandler(C.NoShowWaitlistFillCommand)
export class NoShowWaitlistFillCommandHandler {
  async handle(message: any) {
    return kernel().track("no-show.waitlist-fill", () =>
      kernel().serviceFor("no-show").execute("waitlist-fill", message.payload, ctxOf(message.payload)))
  }
}
