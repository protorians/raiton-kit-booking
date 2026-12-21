import "reflect-metadata"
import {Plugin} from "raiton/framework"
import {EventBus, RaitonConfig, type PluginScope} from "raiton/core"
import {
  loadBookingConfig,
  resolveBookingConfig,
  validateCapabilityComposition,
  validateBookingSecrets,
} from "./config.ts"
import {BOOKING_ERRORS, BookingError} from "./errors.ts"
import {
  getKitBookingAdapter,
  getKitBookingKernel,
  KitBookingKernel,
  KitBookingRuntime,
  setKitBookingAdapter,
} from "./kernel.ts"
import {MemoryKitBookingAdapter} from "./adapters/memory.ts"
import {InstallationCompleted, Started} from "./events.ts"
import type {BookingHealthReport, BookingHooks, KitBookingAdapter} from "./types.ts"

let lastKernel: KitBookingKernel | null = getKitBookingKernel()

async function moduleConfig(project: Record<string, any>): Promise<{
  input: any
  hooks: BookingHooks
  enabled: boolean
}> {
  const key = "kitBooking"
  const raw = project[key] ?? project["booking"] ?? {}
  const nested = raw.module ?? project["kitBookingModule"] ?? raw
  const adapter = raw.adapter
  if (adapter && typeof adapter === "object" && Array.isArray(adapter.capabilities) && typeof adapter.transaction === "function") {
    setKitBookingAdapter(adapter as KitBookingAdapter)
  }
  let fileConfig: any = null
  try { fileConfig = await loadBookingConfig(process.cwd()) } catch { fileConfig = null }
  const hooks: BookingHooks = {
    ...((fileConfig as any)?.hooks ?? {}),
    ...(nested?.hooks ?? {}),
    ...(raw.hooks ?? {}),
  }
  const input = {...(fileConfig ?? {}), ...nested} as any
  delete input.hooks
  const enabled = Boolean(raw.enabled ?? false)
  return {input, hooks, enabled}
}

/** Idempotent module plugin. It configures the kernel, exposes health and publishes lifecycle events. */
@Plugin({name: "@raiton/kit-booking"})
export class KitBookingPlugin {
  async setup(scope: PluginScope): Promise<void> {
    const project = RaitonConfig.toObject() as Record<string, any>
    const {input, hooks, enabled} = await moduleConfig(project)
    const config = resolveBookingConfig(input)
    validateCapabilityComposition(config)
    if (enabled) validateBookingSecrets(config)
    if (config.persistence.orm && process.env.NODE_ENV === "production" && !getKitBookingAdapter().name) {
      throw new BookingError(BOOKING_ERRORS.ADAPTER_MISSING, {orm: config.persistence.orm})
    }
    const adapter = input.adapter && typeof input.adapter === "object"
      ? input.adapter as KitBookingAdapter
      : getKitBookingAdapter() ?? new MemoryKitBookingAdapter()
    const kernel = new KitBookingKernel(config, adapter, undefined, hooks)
    try {
      kernel.events.setHost((definition, payload, metadata) =>
        EventBus.current.publish(definition as any, payload as any, metadata as any) as any)
    } catch { /* host event bus optional outside full app */ }
    lastKernel = kernel
    KitBookingRuntime.use(kernel)
    if (typeof (scope as any).use === "function") {
      ;(scope as any).use(async ({context, next}: any) => {
        context.state.bookingModule = {
          name: "@raiton/kit-booking",
          capabilities: config.capabilities,
          adapter: kernel.adapter.name,
        }
        return next()
      })
    }
    await kernel.emit(InstallationCompleted, {capabilities: config.capabilities, adapter: kernel.adapter.name}, {})
    scope.addHook("onStart", async () => {
      await kernel.emit(Started, {capabilities: config.capabilities, adapter: kernel.adapter.name}, {})
    })
  }
}

export async function kitBookingHealth(
  kernel: KitBookingKernel | null = KitBookingRuntime.current ?? lastKernel,
): Promise<BookingHealthReport> {
  if (!kernel) {
    return {
      status: "unhealthy",
      adapter: "none",
      adapterVersion: "none",
      capabilities: [],
      pendingMigrations: [],
      checks: [{name: "kernel", status: "fail", message: "Kernel non configuré", remediation: "Montez KitBookingPlugin ou configurez le runtime."}],
    }
  }
  return kernel.health()
}

export {MemoryKitBookingAdapter, setKitBookingAdapter}
