import {defineTool} from "raiton/framework"
import {KitBookingRuntime} from "../kernel.ts"
import {BookingContext} from "../types.ts"

function kit() {
  return KitBookingRuntime.require()
}

function ctxOf(input: any): BookingContext {
  return {
    actorId: input?.actorId ?? "agent",
    tenantId: input?.tenantId ?? null,
    correlationId: input?.correlationId ?? null,
  }
}

/** Agent tools exposed when @raiton/agents or @raiton/ai is active. */
export const availabilityTool = defineTool({
  name: "booking.availability",
  description: "Cr\u00e9neaux, r\u00e8gles, fuseaux, exceptions et capacit\u00e9.",
  scopes: ["booking:availability"],
  destructive: false,
  inputSchema: {
    type: "object",
    properties: {
      action: {type: "string"},
      data: {type: "object"},
      tenantId: {type: "string"},
      actorId: {type: "string"},
    },
  },
  async execute(input: any) {
    const ctx = ctxOf(input)
    return kit().serviceFor("availability").execute(input?.action ?? "list", input?.data ?? input ?? {}, ctx)
  },
})
export const calendarsTool = defineTool({
  name: "booking.calendars",
  description: "Calendriers par ressource, synchronisation externe et permissions.",
  scopes: ["booking:calendars"],
  destructive: false,
  inputSchema: {
    type: "object",
    properties: {
      action: {type: "string"},
      data: {type: "object"},
      tenantId: {type: "string"},
      actorId: {type: "string"},
    },
  },
  async execute(input: any) {
    const ctx = ctxOf(input)
    return kit().serviceFor("calendars").execute(input?.action ?? "list", input?.data ?? input ?? {}, ctx)
  },
})
export const resourcesTool = defineTool({
  name: "booking.resources",
  description: "Ressources r\u00e9servables, attributs, capacit\u00e9 et tarifs.",
  scopes: ["booking:resources"],
  destructive: false,
  inputSchema: {
    type: "object",
    properties: {
      action: {type: "string"},
      data: {type: "object"},
      tenantId: {type: "string"},
      actorId: {type: "string"},
    },
  },
  async execute(input: any) {
    const ctx = ctxOf(input)
    return kit().serviceFor("resources").execute(input?.action ?? "list", input?.data ?? input ?? {}, ctx)
  },
})
export const bookingsTool = defineTool({
  name: "booking.bookings",
  description: "R\u00e9servations, verrouillage, confirmation, modification, annulation et rappels.",
  scopes: ["booking:bookings"],
  destructive: false,
  inputSchema: {
    type: "object",
    properties: {
      action: {type: "string"},
      data: {type: "object"},
      tenantId: {type: "string"},
      actorId: {type: "string"},
    },
  },
  async execute(input: any) {
    const ctx = ctxOf(input)
    return kit().serviceFor("bookings").execute(input?.action ?? "list", input?.data ?? input ?? {}, ctx)
  },
})
export const depositsTool = defineTool({
  name: "booking.deposits",
  description: "Acomptes, paiements, remboursements et politique d'annulation.",
  scopes: ["booking:deposits"],
  destructive: false,
  inputSchema: {
    type: "object",
    properties: {
      action: {type: "string"},
      data: {type: "object"},
      tenantId: {type: "string"},
      actorId: {type: "string"},
    },
  },
  async execute(input: any) {
    const ctx = ctxOf(input)
    return kit().serviceFor("deposits").execute(input?.action ?? "list", input?.data ?? input ?? {}, ctx)
  },
})
export const noShowTool = defineTool({
  name: "booking.no-show",
  description: "D\u00e9tection, frais, liste d'attente et politique de r\u00e9cup\u00e9ration.",
  scopes: ["booking:no-show"],
  destructive: false,
  inputSchema: {
    type: "object",
    properties: {
      action: {type: "string"},
      data: {type: "object"},
      tenantId: {type: "string"},
      actorId: {type: "string"},
    },
  },
  async execute(input: any) {
    const ctx = ctxOf(input)
    return kit().serviceFor("no-show").execute(input?.action ?? "list", input?.data ?? input ?? {}, ctx)
  },
})

export const BOOKING_AGENT_TOOLS = [
  availabilityTool,
  calendarsTool,
  resourcesTool,
  bookingsTool,
  depositsTool,
  noShowTool,
] as const
