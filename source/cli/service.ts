import fs from "node:fs"
import path from "node:path"
import {
  CONFIG_FILE,
  DEFAULT_BOOKING_CONFIG,
  MANIFEST_FILE,
  configPath,
  loadBookingConfig,
  loadResolvedBookingConfig,
  resolveCapabilities,
  resolveBookingConfig,
  writeBookingConfig,
} from "../config.ts"
import {BOOKING_ERRORS, BookingError, isBookingError} from "../errors.ts"
import {MemoryKitBookingAdapter} from "../adapters/memory.ts"
import {createKitBookingKernel, KitBookingKernel, KitBookingRuntime} from "../kernel.ts"
import {applyPlan, buildPlan, checkAgainstManifest} from "../persistence/generator.ts"
import {CAPABILITY_DEFINITIONS, type BookingConfigInput} from "../types.ts"
import {seedDemo} from "../services/domain.ts"

export interface CliResult {
  code: number
  data?: unknown
  message?: string
}

const EXIT = {success: 0, error: 1, prerequisite: 2}

function result(code: number, data?: unknown, message?: string): CliResult {
  return {code, data, message}
}

function list(value: unknown): string[] | undefined {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== "string" || !value.trim()) return undefined
  return value.split(",").map(item => item.trim()).filter(Boolean)
}

function boolean(value: unknown): boolean {
  return value === true || value === "true" || value === "1" || value === ""
}

function projectExists(workdir: string): boolean {
  return fs.existsSync(path.join(workdir, "package.json"))
}

function exitCodeFor(error: unknown): number {
  if (isBookingError(error)) {
    if (error.status >= 500 || error.code === BOOKING_ERRORS.CAPABILITY_DISABLED.code) return EXIT.prerequisite
    if ([BOOKING_ERRORS.CAPABILITY_UNKNOWN.code, BOOKING_ERRORS.CAPABILITY_DEPENDENCY.code, BOOKING_ERRORS.CONFIG_INVALID.code].includes(error.code as any)) return EXIT.prerequisite
    return EXIT.error
  }
  return EXIT.error
}

function errorResult(error: unknown): CliResult {
  if (isBookingError(error)) return result(exitCodeFor(error), {error: true, ...error.toJSON()}, error.message)
  const anyError = error as any
  const message = anyError?.message ?? String(error)
  return result(EXIT.error, {error: true, code: "BOOKING_INTERNAL_ERROR", message}, message)
}

export class KitBookingCliService {
  private kernelCache: KitBookingKernel | null = null

  constructor(private readonly workdir: string = process.cwd()) {}

  useKernel(kernel: KitBookingKernel): this {
    this.kernelCache = kernel
    KitBookingRuntime.use(kernel)
    return this
  }

  reset(): void {
    this.kernelCache = null
    KitBookingRuntime.reset()
  }

  async kernel(options: {fresh?: boolean; validateSecrets?: boolean} = {}): Promise<KitBookingKernel> {
    if (!options.fresh && this.kernelCache) {
      KitBookingRuntime.use(this.kernelCache)
      return this.kernelCache
    }
    const config = await loadResolvedBookingConfig(this.workdir)
    const kernel = createKitBookingKernel(config, {
      adapter: new MemoryKitBookingAdapter(),
      validateSecrets: options.validateSecrets ?? false,
    })
    this.kernelCache = kernel
    KitBookingRuntime.use(kernel)
    return kernel
  }

  async init(options: Record<string, any> = {}): Promise<CliResult> {
    try {
      if (!projectExists(this.workdir)) {
        return result(EXIT.prerequisite, {error: true, code: "NOT_A_PROJECT", message: "package.json introuvable dans le répertoire courant."}, "package.json introuvable dans le répertoire courant.")
      }
      const existing = configPath(this.workdir)
      const dryRun = boolean(options.dryRun)
      if (existing && !boolean(options.force)) {
        return result(EXIT.error, {error: true, code: BOOKING_ERRORS.IDEMPOTENCY_CONFLICT.code, file: path.relative(this.workdir, existing)}, "Une configuration existe déjà. Relancez avec --force pour la remplacer.")
      }
      const current = await loadBookingConfig(this.workdir).catch(() => null)
      const capabilities = resolveCapabilities(
        options.capabilities ? list(options.capabilities)
          : current?.capabilities ? current.capabilities as any
            : DEFAULT_BOOKING_CONFIG.capabilities,
      )
      const orm = options.orm ?? current?.persistence?.orm
      const dialect = options.dialect ?? current?.persistence?.dialect ?? "postgres"
      const directory = options.directory ?? current?.persistence?.directory ?? "source/booking"
      const configInput: BookingConfigInput = {
        ...(current ?? {}),
        capabilities,
        multiTenant: options.multiTenant !== undefined ? boolean(options.multiTenant) : current?.multiTenant ?? false,
        ...(options.currency ? {currency: String(options.currency)} : {}),
        persistence: {
          ...(current?.persistence ?? {}),
          ...(orm ? {orm} : {}),
          dialect,
          directory,
          tablePrefix: "booking_",
          strategy: "row",
          manifest: MANIFEST_FILE,
        },
      }
      const resolved = resolveBookingConfig(configInput)
      const outputs: string[] = []
      if (!dryRun) {
        writeBookingConfig(this.workdir, configInput, true)
        outputs.push(CONFIG_FILE)
        const cliManifest = path.join(this.workdir, "main.console.ts")
        if (!fs.existsSync(cliManifest)) {
          fs.writeFileSync(cliManifest, [
            "import {defineCli} from \"raiton/core\"",
            "",
            "export default defineCli({",
            "  packages: [\"@raiton/kit-booking\"],",
            "})",
            "",
          ].join("\n"), "utf-8")
          outputs.push("main.console.ts")
        } else if (!fs.readFileSync(cliManifest, "utf-8").includes("@raiton/kit-booking")) {
          outputs.push("main.console.ts (à compléter: packages: [\"@raiton/kit-booking\")")
        }
      } else {
        outputs.push(CONFIG_FILE)
      }
      if (boolean(options.withPersistence)) {
        const planOptions = {
          workdir: this.workdir,
          orm: (orm ?? "generic") as any,
          dialect: dialect as any,
          capabilities: resolved.capabilities,
          artifacts: ["schema", "model", "repository", "migration", "adapter"] as any,
          directory,
          mode: "create" as const,
        }
        const plan = buildPlan(planOptions)
        const applied = applyPlan(planOptions, plan, dryRun)
        if (applied.conflicts.length && !dryRun) return result(EXIT.error, {conflicts: applied.conflicts, applied: applied.applied}, "Conflits de génération détectés.")
        outputs.push(...applied.applied.map(file => file.path))
        if (!dryRun) outputs.push(MANIFEST_FILE)
      }
      return result(EXIT.success, {
        config: CONFIG_FILE,
        capabilities: resolved.capabilities,
        currency: resolved.currency,
        orm: orm ?? null,
        dialect,
        adapter: options.adapter ?? "memory",
        files: outputs,
        dryRun,
      }, dryRun ? `Configuration prête (${resolved.capabilities.join(", ")}), aucune écriture.` : `Initialisation terminée. Capacités actives: ${resolved.capabilities.join(", ")}.`)
    } catch (error) {
      return errorResult(error)
    }
  }

  async seed(options: Record<string, any> = {}): Promise<CliResult> {
    try {
      const dryRun = boolean(options.dryRun)
      if (dryRun) {
        return result(EXIT.success, {dryRun: true, demo: true}, "Aperçu des données de démonstration (aucune écriture).")
      }
      const kernel = await this.kernel()
      const ctx = {actorId: options.actorId ?? "cli", tenantId: options.tenantId ?? null, correlationId: null}
      const data = await seedDemo(kernel, ctx)
      return result(EXIT.success, data, "Données de démonstration chargées.")
    } catch (error) {
      return errorResult(error)
    }
  }

  async doctor(options: Record<string, any> = {}): Promise<CliResult> {
    try {
      const config = await loadResolvedBookingConfig(this.workdir)
      if (options.orm) config.persistence.orm = options.orm
      const kernel = await this.kernel()
      const health = await kernel.health()
      const code = health.status === "healthy" ? EXIT.success : health.status === "degraded" ? EXIT.success : EXIT.prerequisite
      const failed = health.checks.filter(check => check.status !== "pass")
      return result(code, health, health.status === "healthy"
        ? `Diagnostic @raiton/kit-booking: healthy (${health.adapter}, ${health.capabilities.length} capacité(s)).`
        : `Diagnostic @raiton/kit-booking: ${health.status} (${failed.map(check => check.name).join(", ")}).`)
    } catch (error) {
      return errorResult(error)
    }
  }

  async capabilities(options: Record<string, any> = {}): Promise<CliResult> {
    try {
      const input = await loadBookingConfig(this.workdir) ?? {}
      const config = resolveBookingConfig(input)
      const enabled = new Set(config.capabilities)
      const data = CAPABILITY_DEFINITIONS.map(definition => ({
        id: definition.id,
        code: definition.code,
        label: definition.label,
        requires: [...definition.requires],
        aliases: [...definition.aliases],
        enabled: enabled.has(definition.id),
        routes: [...definition.routes],
        commands: [...definition.commands],
        mcpTools: [...definition.mcpTools],
        events: [...definition.events],
      }))
      return result(EXIT.success, {capabilities: data, active: config.capabilities}, `Capacités actives: ${config.capabilities.join(", ")}.`)
    } catch (error) {
      return errorResult(error)
    }
  }

  async generate(options: Record<string, any> = {}): Promise<CliResult> {
    try {
      const config = await loadResolvedBookingConfig(this.workdir)
      const orm = (options.orm ?? config.persistence.orm ?? "generic") as any
      const dialect = (options.dialect ?? config.persistence.dialect ?? "postgres") as any
      checkAgainstManifest(this.workdir, orm)
      const planOptions = {
        workdir: this.workdir,
        orm,
        dialect,
        capabilities: config.capabilities,
        entities: options.entity ? list(options.entity) : undefined,
        artifacts: options.artifact ? list(options.artifact) as any : undefined,
        tablePrefix: config.persistence.tablePrefix,
        tenantStrategy: config.persistence.strategy,
        directory: config.persistence.directory,
        mode: (options.patch ? "patch" : "create") as "create" | "patch",
      }
      const plan = buildPlan(planOptions)
      const dryRun = boolean(options.dryRun)
      const applied = applyPlan(planOptions, plan, dryRun)
      if (applied.conflicts.length) return result(EXIT.error, {conflicts: applied.conflicts, applied: applied.applied}, "Conflits de génération détectés.")
      return result(EXIT.success, {
        orm, dialect, files: applied.applied.map(file => file.path), manifest: MANIFEST_FILE, dryRun,
      }, `${applied.applied.length} fichier(s) généré(s).`)
    } catch (error) {
      return errorResult(error)
    }
  }
}
