import "reflect-metadata"
import {afterEach, describe, expect, it} from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {CommandBus, PluginScope, RaitonConfig} from "raiton/core"
import * as Contracts from "../source/cqrs/contracts.ts"
import * as Handlers from "../source/cqrs/handlers.ts"
import {
  BOOKING_AGENT_TOOLS,
  BOOKING_CQRS_CONTRACTS,
  BOOKING_ERRORS,
  BOOKING_GRAPHQL_FIELDS,
  BOOKING_HTTP_CONTRACTS,
  BOOKING_JOBS,
  BOOKING_MCP_TOOLS,
  BOOKING_STUDIO_RESOURCES,
  KitBookingController,
  KitBookingGraphQLResolver,
  KitBookingMcpServer,
  KitBookingPlugin,
  KitBookingRuntime,
  MemoryKitBookingAdapter,
  applyPlan,
  buildPlan,
  checkAgainstManifest,
  kitBookingHealth,
  planKitBookingJobs,
  planPersistence,
  requestContext,
  resolveBookingConfig,
  run,
  setKitBookingAdapter,
  writePersistence,
} from "../source/index.ts"
import {ALL_CAPABILITIES, adminContext, clean, makeKernel, seedCalendar} from "./helpers.ts"

const dirs: string[] = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "raiton-booking-surface-")); dirs.push(d); return d }
afterEach(() => {
  clean(); setKitBookingAdapter(null); RaitonConfig.reset()
  for (const d of dirs.splice(0)) fs.rmSync(d, {recursive: true, force: true})
})

describe("booking surfaces", () => {
  it("exposes contracts, routes, context and errors", async () => {
    expect(Contracts.ResourcesCreateCommand.validate({name: "Room"}).success).toBe(true)
    expect(Contracts.ResourcesCreateCommand.validate({}).success).toBe(false)
    for (const contract of Object.values(BOOKING_HTTP_CONTRACTS) as any[]) {
      expect(contract.path.startsWith("/booking")).toBe(true)
      if (contract.path.endsWith("/health")) expect(contract.scopes).toEqual([])
      else expect(contract.scopes.every((scope: string) => scope.startsWith("booking:"))).toBe(true)
    }
    expect(requestContext({headers: {"x-tenant-id": "t"}}, {id: "u"} as any)).toMatchObject({tenantId: "t", actorId: "u"})
    expect(new KitBookingController()).toBeTruthy()
    const {kernel} = makeKernel({capabilities: ["foundation"]})
    await expect(run(() => kernel.resources.list({}, adminContext()))).resolves.toMatchObject({code: BOOKING_ERRORS.CAPABILITY_DISABLED.code})
    await expect(run(() => { throw new Error("boom") })).rejects.toThrow("boom")
  })

  it("registers handlers and executes booking creation through CQRS buses", async () => {
    const names = Object.values(BOOKING_CQRS_CONTRACTS).map(contract => contract.name)
    const exported = Object.entries(Handlers).filter(([name]) => name.endsWith("Handler"))
    expect(exported).toHaveLength(names.length)
    const {kernel} = makeKernel()
    const ctx = adminContext()
    const resource: any = await CommandBus.current.execute(Contracts.ResourcesCreateCommand, {name: "CQRS Room", capacity: 1, ...ctx})
    const calendar: any = await CommandBus.current.execute(Contracts.CalendarsCreateCommand, {resourceId: resource.id, name: "CQRS Cal", ...ctx})
    const booking: any = await CommandBus.current.execute(Contracts.BookingsCreateCommand, {
      calendarId: calendar.id, start: "2026-01-05T09:00:00.000Z", end: "2026-01-05T09:30:00.000Z",
      customerName: "Ada", customerEmail: "ada@example.test", ...ctx,
    })
    expect(booking.status).toBe("confirmed")
    void kernel
  })

  it("delegates MCP and agent tools and guards GraphQL", async () => {
    const {kernel} = makeKernel()
    const server = new KitBookingMcpServer()
    const resource: any = await server.resources("create", {name: "MCP Room"}, "agent-1")
    expect((await server.resources("get", {resourceId: resource.id}, "agent-1") as any).id).toBe(resource.id)
    await expect(server.resources("bogus", {}, "agent-1")).rejects.toMatchObject({code: BOOKING_ERRORS.VALIDATION_FAILED.code})
    expect(BOOKING_MCP_TOOLS).toHaveLength(6)
    expect(BOOKING_AGENT_TOOLS).toHaveLength(6)
    const tool = BOOKING_AGENT_TOOLS.find(entry => entry.name === "booking.resources")!
    const view: any = await (tool as any).execute({action: "get", data: {resourceId: resource.id}})
    expect(view.id).toBe(resource.id)
    const resolver = new KitBookingGraphQLResolver()
    expect(() => resolver.queryResources(null, undefined, {})).toThrow(BOOKING_ERRORS.PERMISSION_DENIED.message)
    expect(BOOKING_GRAPHQL_FIELDS.some(field => (field as any).mutation)).toBe(true)
    expect(BOOKING_STUDIO_RESOURCES.every(resource => resource.contract.startsWith("booking."))).toBe(true)
    expect(planKitBookingJobs(resolveBookingConfig({})).jobs).toHaveLength(BOOKING_JOBS.length)
    void kernel
  })

  it("generates persistence, registers plugin and supports CLI", async () => {
    const dir = tmp()
    const options = {workdir: dir, orm: "drizzle" as const, dialect: "postgres" as const, capabilities: ["availability", "calendars", "resources", "bookings"], directory: "source/booking", mode: "create" as const}
    const plan = buildPlan(options)
    expect(plan.files.length).toBeGreaterThan(0)
    expect(applyPlan(options, plan).conflicts).toHaveLength(0)
    expect(() => checkAgainstManifest(dir, "drizzle")).not.toThrow()
    const sqlite = planPersistence({orm: "generic", dialect: "sqlite", capabilities: ["availability", "resources"], directory: "source/booking"})
    expect(sqlite.sql).toContain("CREATE TABLE")
    expect(writePersistence(sqlite, dir).length).toBeGreaterThan(0)

    ;(RaitonConfig.current as any).set("kitBooking", {enabled: true, module: {capabilities: [...ALL_CAPABILITIES]}})
    const adapter = new MemoryKitBookingAdapter()
    setKitBookingAdapter(adapter)
    await new KitBookingPlugin().setup(new PluginScope())
    expect(KitBookingRuntime.current!.adapter).toBe(adapter)
    expect((await kitBookingHealth()).adapter).toBe("memory")

    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({name: "booking-app", dependencies: {}}))
    const {KitBookingCliService} = await import("../source/cli/service.ts")
    const cli = new KitBookingCliService(dir)
    expect((await cli.init({yes: true, capabilities: "availability,calendars,resources,bookings", orm: "generic"})).code).toBe(0)
    const seeded = await cli.seed({})
    expect(seeded.code).toBe(0)
    expect((seeded.data as any).seeded).toBe(true)
    expect((await cli.capabilities({})).code).toBe(0)
    expect((await cli.generate({orm: "generic", dryRun: true})).code).toBe(0)
    expect((await cli.init({yes: true})).code).toBe(1)
    void seedCalendar
  })
})
