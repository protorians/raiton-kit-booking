import "reflect-metadata"
import {Hookable, McpArg, McpServer, McpTool} from "raiton/framework"
import {KitBookingRuntime} from "../kernel.ts"
import type {BookingContext} from "../types.ts"

function kit() {
  return KitBookingRuntime.require()
}

function ctxOf(actorId?: string, tenantId?: string, correlationId?: string): BookingContext {
  return {actorId: actorId ?? null, tenantId: tenantId ?? null, correlationId: correlationId ?? null}
}

function dataOf(data: any): Record<string, any> {
  return data && typeof data === "object" ? data : {}
}

/** MCP tools of @raiton/kit-booking. Tools delegate to the same kernel services as REST, GraphQL and CLI. */
@Hookable()
@McpServer({
  name: "booking",
  version: "0.1.0-beta.2",
  description: "Availability, calendars, resources, atomic bookings, deposits and no-show management.",
  path: "/__raiton/mcp/booking",
  exposeDestructive: false,
  rateLimitPerMinute: 120,
})
export class KitBookingMcpServer {
  @McpTool({
    name: "booking.availability",
    description: "Cr\u00e9neaux, r\u00e8gles, fuseaux, exceptions et capacit\u00e9.",
    scopes: ["booking:availability"],
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false},
  })
  async availability(
    @McpArg("action", "Action de la capacité availability") action: string,
    @McpArg("data", "Données de l'action") data?: any,
    @McpArg("actorId", "Acteur") actorId?: string,
    @McpArg("tenantId", "Tenant") tenantId?: string,
    @McpArg("correlationId", "Corrélation") correlationId?: string,
  ) {
    return kit().serviceFor("availability").execute(action, dataOf(data), ctxOf(actorId, tenantId, correlationId))
  }
  @McpTool({
    name: "booking.calendars",
    description: "Calendriers par ressource, synchronisation externe et permissions.",
    scopes: ["booking:calendars"],
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false},
  })
  async calendars(
    @McpArg("action", "Action de la capacité calendars") action: string,
    @McpArg("data", "Données de l'action") data?: any,
    @McpArg("actorId", "Acteur") actorId?: string,
    @McpArg("tenantId", "Tenant") tenantId?: string,
    @McpArg("correlationId", "Corrélation") correlationId?: string,
  ) {
    return kit().serviceFor("calendars").execute(action, dataOf(data), ctxOf(actorId, tenantId, correlationId))
  }
  @McpTool({
    name: "booking.resources",
    description: "Ressources r\u00e9servables, attributs, capacit\u00e9 et tarifs.",
    scopes: ["booking:resources"],
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false},
  })
  async resources(
    @McpArg("action", "Action de la capacité resources") action: string,
    @McpArg("data", "Données de l'action") data?: any,
    @McpArg("actorId", "Acteur") actorId?: string,
    @McpArg("tenantId", "Tenant") tenantId?: string,
    @McpArg("correlationId", "Corrélation") correlationId?: string,
  ) {
    return kit().serviceFor("resources").execute(action, dataOf(data), ctxOf(actorId, tenantId, correlationId))
  }
  @McpTool({
    name: "booking.bookings",
    description: "R\u00e9servations, verrouillage, confirmation, modification, annulation et rappels.",
    scopes: ["booking:bookings"],
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false},
  })
  async bookings(
    @McpArg("action", "Action de la capacité bookings") action: string,
    @McpArg("data", "Données de l'action") data?: any,
    @McpArg("actorId", "Acteur") actorId?: string,
    @McpArg("tenantId", "Tenant") tenantId?: string,
    @McpArg("correlationId", "Corrélation") correlationId?: string,
  ) {
    return kit().serviceFor("bookings").execute(action, dataOf(data), ctxOf(actorId, tenantId, correlationId))
  }
  @McpTool({
    name: "booking.deposits",
    description: "Acomptes, paiements, remboursements et politique d'annulation.",
    scopes: ["booking:deposits"],
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false},
  })
  async deposits(
    @McpArg("action", "Action de la capacité deposits") action: string,
    @McpArg("data", "Données de l'action") data?: any,
    @McpArg("actorId", "Acteur") actorId?: string,
    @McpArg("tenantId", "Tenant") tenantId?: string,
    @McpArg("correlationId", "Corrélation") correlationId?: string,
  ) {
    return kit().serviceFor("deposits").execute(action, dataOf(data), ctxOf(actorId, tenantId, correlationId))
  }
  @McpTool({
    name: "booking.no-show",
    description: "D\u00e9tection, frais, liste d'attente et politique de r\u00e9cup\u00e9ration.",
    scopes: ["booking:no-show"],
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false},
  })
  async noShow(
    @McpArg("action", "Action de la capacité no-show") action: string,
    @McpArg("data", "Données de l'action") data?: any,
    @McpArg("actorId", "Acteur") actorId?: string,
    @McpArg("tenantId", "Tenant") tenantId?: string,
    @McpArg("correlationId", "Corrélation") correlationId?: string,
  ) {
    return kit().serviceFor("no-show").execute(action, dataOf(data), ctxOf(actorId, tenantId, correlationId))
  }
}

export const BOOKING_MCP_TOOLS = [
  {name: "booking.availability", scope: "booking:availability"},
  {name: "booking.calendars", scope: "booking:calendars"},
  {name: "booking.resources", scope: "booking:resources"},
  {name: "booking.bookings", scope: "booking:bookings"},
  {name: "booking.deposits", scope: "booking:deposits"},
  {name: "booking.no-show", scope: "booking:no-show"},
] as const
