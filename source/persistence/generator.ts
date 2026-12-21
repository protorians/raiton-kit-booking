import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import {
  CANONICAL_ENTITIES,
  DEFAULT_ARTIFACTS,
  GENERATOR_VERSION,
  MODEL_VERSION,
  entityForCapabilities,
  type KitOrm,
  type CanonicalEntity,
  type EntityArtifact,
  type GenerationOptions,
  type GenerationPlan,
} from "./model.ts"
import {MANIFEST_FILE, resolveCapabilities} from "../config.ts"
import {BOOKING_ERRORS, BookingError} from "../errors.ts"

export {MANIFEST_FILE}
export type {GenerationOptions, GenerationPlan, EntityArtifact, CanonicalEntity}
export type Dialect = GenerationOptions["dialect"]

const GENERATED_START = "/* @raiton/kit-booking-generated:start */"
const GENERATED_END = "/* @raiton/kit-booking-generated:end */"
const EXTENSION_START = "// @raiton/kit-booking-extension:start"
const EXTENSION_END = "// @raiton/kit-booking-extension:end"

function sha256(value: string): string {
  return `sha256:${crypto.createHash("sha256").update(value).digest("hex")}`
}

function snake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase()
}

export function tableName(entity: CanonicalEntity, prefix = "booking_"): string {
  return `${prefix}${entity.table}`
}

const SQL_TYPES: Record<Dialect, Record<string, string>> = {
  postgres: {uuid: "uuid", string: "varchar(255)", text: "text", integer: "integer", number: "numeric", boolean: "boolean", timestamp: "timestamptz", json: "jsonb", enum: "varchar(64)"},
  mysql: {uuid: "char(36)", string: "varchar(255)", text: "text", integer: "int", number: "decimal(18,4)", boolean: "boolean", timestamp: "datetime(3)", json: "json", enum: "varchar(64)"},
  sqlite: {uuid: "text", string: "text", text: "text", integer: "integer", number: "real", boolean: "integer", timestamp: "text", json: "text", enum: "text"},
}

export function generateSql(dialect: Dialect, capabilities?: string[], prefix = "booking_"): string {
  if (!SQL_TYPES[dialect]) throw new BookingError(BOOKING_ERRORS.CONFIG_INVALID, {field: "dialect", value: dialect})
  const resolved = capabilities ? resolveCapabilities(capabilities) : [...new Set(CANONICAL_ENTITIES.map(entity => entity.capability))]
  const entities = entityForCapabilities(resolved)
  const statements: string[] = []
  const quote = (id: string) => dialect === "mysql" ? `\`${id}\`` : `"${id}"`
  for (const entity of entities) {
    const table = tableName(entity, prefix)
    const columns = entity.fields.map(field => {
      const parts = [quote(field.name), SQL_TYPES[dialect][field.type]]
      if (field.name === "id") parts.push("PRIMARY KEY")
      if (!field.nullable && field.name !== "id") parts.push("NOT NULL")
      if (field.unique && field.name !== "id") parts.push("UNIQUE")
      return `  ${parts.join(" ")}`
    })
    statements.push(`CREATE TABLE IF NOT EXISTS ${quote(table)} (\n${columns.join(",\n")}\n);`)
  }
  return `${statements.join("\n\n")}\n`
}

function baseDirectory(options: GenerationOptions): string {
  return path.join(options.directory ?? "source/booking", "persistence", options.orm)
}

function filePath(entity: CanonicalEntity, artifact: EntityArtifact, options: GenerationOptions): string {
  const base = baseDirectory(options)
  const file = snake(entity.name)
  switch (artifact) {
    case "schema": return path.join(base, "schema", `${file}.ts`)
    case "model": return path.join(base, "model", `${file}.ts`)
    case "repository": return path.join(base, "repositories", `${file}.repository.ts`)
    case "migration": return path.join(base, "migrations", `${file}.ts`)
    case "adapter": return path.join(base, "adapter.ts")
  }
}

function wrap(content: string): string {
  return `${content}\n${GENERATED_START}\n${EXTENSION_START}\n// Zone d'extension conservée lors des régénérations.\n${EXTENSION_END}\n${GENERATED_END}\n`
}

function contentFor(entity: CanonicalEntity, artifact: EntityArtifact, options: GenerationOptions, entities: CanonicalEntity[]): string {
  const header = [
    "/**", ` * @raiton/kit-booking-generated`, ` * artifact: ${artifact}`, ` * entity: ${entity.name}`,
    ` * capability: ${entity.capability}`, ` * orm: ${options.orm}`, ` * dialect: ${options.dialect}`,
    ` * schema-version: ${MODEL_VERSION}`, ` * generator-version: ${GENERATOR_VERSION}`, " */",
  ].join("\n")
  const prefix = options.tablePrefix ?? "booking_"
  let body = ""
  if (artifact === "schema") {
    body = `export const table = "${prefix}${entity.table}"\nexport const columns = ${JSON.stringify(entity.fields, null, 2)}\nexport const indexes = ${JSON.stringify(entity.indexes, null, 2)}`
  } else if (artifact === "model") {
    body = `export interface ${entity.name}Record {` + `\n` + entity.fields.map(f => `  ${f.name}: unknown`).join("\n") + "\n}"
  } else if (artifact === "repository") {
    body = `export interface ${entity.name}Repository {\n  findById(id: string): Promise<${entity.name}Record | null>\n  create(data: Partial<${entity.name}Record>): Promise<${entity.name}Record>\n}`
  } else if (artifact === "migration") {
    body = `export const migration = ${JSON.stringify({table: `${prefix}${entity.table}`, columns: entity.fields.map(f => f.name)}, null, 2)}`
  } else {
    body = `/** Generated KitBookingAdapter skeleton for ${options.orm}. */\n// Entities: ${entities.map(e => e.name).join(", ")}\nexport function createBookingAdapter(db: any) {\n  if (!db || typeof db.transaction !== "function") throw new Error("Un client transactionnel est requis.")\n  return { name: "${options.orm}", version: "${GENERATOR_VERSION}", capabilities: ${JSON.stringify(resolveCapabilities(options.capabilities ?? ["foundation"]))}, transaction: (fn: any) => db.transaction(fn) }\n}`
  }
  return wrap(`${header}\n${body}`)
}

export function buildPlan(options: GenerationOptions): GenerationPlan {
  const capabilities = resolveCapabilities(options.capabilities ?? ["foundation"])
  let entities = entityForCapabilities(capabilities)
  if (options.entities?.length) {
    const wanted = new Set(options.entities.map(name => name.toLowerCase()))
    entities = entities.filter(entity => wanted.has(entity.name.toLowerCase()) || wanted.has(entity.table.toLowerCase()))
  }
  const artifacts = options.artifacts?.length ? options.artifacts : DEFAULT_ARTIFACTS
  const tablePrefix = options.tablePrefix ?? "booking_"
  const files: GenerationPlan["files"] = []
  const seenAdapter = new Set<string>()
  for (const entity of entities) {
    for (const artifact of artifacts) {
      if (artifact === "adapter") {
        const relative = filePath(entity, artifact, options)
        if (seenAdapter.has(relative)) continue
        seenAdapter.add(relative)
      }
      const content = contentFor(entity, artifact, {...options, tablePrefix}, entities)
      files.push({
        path: filePath(entity, artifact, {...options, tablePrefix}),
        artifact,
        capability: entity.capability,
        entity: entity.name,
        content,
        hash: sha256(content),
        status: "create",
      })
    }
  }
  return {orm: options.orm, dialect: options.dialect, tablePrefix, capabilities, entities: entities.map(e => e.name), files}
}

function mergeExtension(existing: string, next: string): string {
  const start = existing.indexOf(EXTENSION_START)
  const end = existing.indexOf(EXTENSION_END)
  if (start < 0 || end < 0 || end < start) return next
  const zone = existing.slice(start, end + EXTENSION_END.length)
  const nextStart = next.indexOf(EXTENSION_START)
  const nextEnd = next.indexOf(EXTENSION_END)
  if (nextStart < 0 || nextEnd < 0) return next
  return `${next.slice(0, nextStart)}${zone}${next.slice(nextEnd + EXTENSION_END.length)}`
}

export function applyPlan(options: GenerationOptions, plan: GenerationPlan, dryRun = false): {applied: Array<{path: string; artifact: EntityArtifact}>; conflicts: Array<{path: string; reason: string}>} {
  const applied: Array<{path: string; artifact: EntityArtifact}> = []
  const conflicts: Array<{path: string; reason: string}> = []
  const manifestEntities = new Map<string, any>()
  for (const file of plan.files) {
    const absolute = path.join(options.workdir, file.path)
    const existing = fs.existsSync(absolute) ? fs.readFileSync(absolute, "utf-8") : null
    let content = file.content
    if (existing !== null) {
      if (!existing.includes("@raiton/kit-booking-generated")) {
        conflicts.push({path: file.path, reason: "Fichier non marqué comme généré."})
        file.status = "conflict"
        continue
      }
      if (options.mode === "create") {
        conflicts.push({path: file.path, reason: "Le fichier existe déjà."})
        file.status = "conflict"
        continue
      }
      content = mergeExtension(existing, content)
      file.status = "update"
    } else {
      file.status = "create"
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(absolute), {recursive: true})
      fs.writeFileSync(absolute, content, "utf-8")
    }
    applied.push({path: file.path, artifact: file.artifact})
    const entry = manifestEntities.get(file.entity) ?? {name: file.entity, table: `${plan.tablePrefix}${snake(file.entity)}`, artifacts: [], files: []}
    if (!entry.artifacts.includes(file.artifact)) entry.artifacts.push(file.artifact)
    entry.files.push({path: file.path, hash: file.hash})
    manifestEntities.set(file.entity, entry)
  }
  if (!dryRun) {
    const manifest = {
      schemaVersion: MODEL_VERSION, generatorVersion: GENERATOR_VERSION, orm: plan.orm, dialect: plan.dialect,
      tablePrefix: plan.tablePrefix, tenantStrategy: options.tenantStrategy ?? "row",
      capabilities: plan.capabilities, entities: [...manifestEntities.values()], generatedAt: new Date().toISOString(),
    }
    fs.writeFileSync(path.join(options.workdir, MANIFEST_FILE), JSON.stringify(manifest, null, 2) + "\n", "utf-8")
  }
  return {applied, conflicts}
}

export function readManifest(workdir: string): {manifest: any | null; error?: string} {
  const file = path.join(workdir, MANIFEST_FILE)
  if (!fs.existsSync(file)) return {manifest: null}
  try { return {manifest: JSON.parse(fs.readFileSync(file, "utf-8"))} }
  catch (error: any) { return {manifest: null, error: error?.message ?? String(error)} }
}

export function checkAgainstManifest(workdir: string, orm: string): void {
  const {manifest, error} = readManifest(workdir)
  if (error) throw new BookingError(BOOKING_ERRORS.CONFIG_INVALID, {manifest: MANIFEST_FILE, message: error})
  if (manifest && manifest.orm !== orm) {
    throw new BookingError(BOOKING_ERRORS.CONFIG_INVALID, {field: "persistence.orm", configured: orm, manifest: manifest.orm})
  }
}

export interface SimplePersistencePlan {
  orm: KitOrm
  dialect: Dialect
  directory: string
  tablePrefix: string
  capabilities: string[]
  entities: string[]
  sql: string
  files: Record<string, string>
}

export function planPersistence(options: {orm?: KitOrm; dialect?: Dialect; directory?: string; tablePrefix?: string; capabilities?: string[]} = {}): SimplePersistencePlan {
  const orm = options.orm ?? "generic"
  const dialect = options.dialect ?? "postgres"
  const directory = options.directory ?? "source/booking"
  const tablePrefix = options.tablePrefix ?? "booking_"
  const capabilities = resolveCapabilities(options.capabilities ?? ["foundation"])
  const entities = entityForCapabilities(capabilities)
  const sql = generateSql(dialect, capabilities, tablePrefix)
  const files: Record<string, string> = {
    [path.join(directory, "schema.sql")]: sql,
    [path.join(directory, `${orm}.adapter.ts`)]: wrap(`/** Generated adapter skeleton for ${orm}. */\nexport function createBookingAdapter(db: any) { return { orm: "${orm}", transaction: (fn: any) => db.transaction(fn) } }`),
  }
  return {orm, dialect, directory, tablePrefix, capabilities, entities: entities.map(e => e.name), sql, files}
}

export function writePersistence(plan: SimplePersistencePlan, workdir: string, dryRun = false): string[] {
  const written: string[] = []
  for (const [relative, content] of Object.entries(plan.files)) {
    if (!dryRun) {
      const absolute = path.join(workdir, relative)
      fs.mkdirSync(path.dirname(absolute), {recursive: true})
      fs.writeFileSync(absolute, content, "utf-8")
    }
    written.push(relative)
  }
  if (!dryRun) {
    const manifest = {
      schemaVersion: MODEL_VERSION, generatorVersion: GENERATOR_VERSION, orm: plan.orm, dialect: plan.dialect,
      tablePrefix: plan.tablePrefix, tenantStrategy: "row", capabilities: plan.capabilities,
      entities: plan.entities.map(name => ({name, table: `${plan.tablePrefix}${snake(name)}`, artifacts: ["schema", "adapter"], files: []})),
      generatedAt: new Date().toISOString(),
    }
    fs.writeFileSync(path.join(workdir, MANIFEST_FILE), JSON.stringify(manifest, null, 2) + "\n", "utf-8")
    written.push(MANIFEST_FILE)
  }
  return written
}
