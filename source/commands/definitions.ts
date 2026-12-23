import {RaitonCommand} from "raiton/core"
import type {Command} from "commander"
import {KitBookingCliService, type CliResult} from "../cli/service.ts"

function emit(result: CliResult, options: Record<string, any> = {}): void {
  if (result.data !== undefined) {
    if (options.json || options.ci) {
      process.stdout.write(JSON.stringify({
        code: result.code,
        ...((result.data && typeof result.data === "object" && !Array.isArray(result.data)) ? result.data as object : {result: result.data}),
      }) + "\n")
    } else if (result.message) process.stdout.write(`${result.message}\n`)
    else if (typeof result.data === "string") process.stdout.write(`${result.data}\n`)
    else process.stdout.write(JSON.stringify(result.data, null, 2) + "\n")
  } else if (result.message) {
    if (options.json || options.ci) process.stdout.write(JSON.stringify({code: result.code, message: result.message}) + "\n")
    else process.stdout.write(`${result.message}\n`)
  }
  process.exitCode = result.code
}

export abstract class KitBookingDomainCommand extends RaitonCommand {
  protected readonly service: KitBookingCliService

  constructor(cli: Command, workdir: string, appdir = "") {
    super(cli, workdir, appdir)
    this.service = new KitBookingCliService(workdir)
  }

  protected get parentCommand(): Command {
    const existing = this.cli.commands.find(command => command.name() === "kit-booking")
    if (existing) return existing
    return this.cli.command("kit-booking").description("Booking kit (@raiton/kit-booking)")
  }

  protected define(parent: Command, name: string, description: string, configure: (command: Command) => void): Command {
    const existing = parent.commands.find(command => command.name() === name)
    if (existing) {
      if ((existing as any).__raitonKitBookingCommand) return existing
      const index = parent.commands.indexOf(existing)
      if (index >= 0) (parent.commands as Command[]).splice(index, 1)
    }
    const command = parent.command(name).description(description)
    ;(command as any).__raitonKitBookingCommand = true
    configure(command)
    return command
  }

  protected options(command: any): Record<string, any> {
    if (command && typeof command.opts === "function") return command.opts()
    return command && typeof command === "object" ? command : {}
  }

  protected async done(result: CliResult | Promise<CliResult>, options: Record<string, any> = {}): Promise<void> {
    emit(await result, options)
  }
}

export class InitCommand extends KitBookingDomainCommand {
  readonly name = "init"
  readonly description = "Configure @raiton/kit-booking dans une application Raiton"
  readonly version = "0.1.0-beta.2"
  register(): void {
    this.define(this.parentCommand, "init", this.description, command => {
      command
        .option("--yes", "Mode non interactif")
        .option("--capabilities <liste>", "Capacités séparées par des virgules")
        .option("--currency <devise>", "Devise ISO 4217")
        .option("--multi-tenant", "Active le mode multi-tenant")
        .option("--orm <orm>", "prisma, drizzle, typeorm, kysely, sequelize, generic")
        .option("--dialect <dialect>", "postgres, mysql, sqlite")
        .option("--directory <directory>", "Répertoire de persistance")
        .option("--with-persistence", "Génère les artefacts de persistance")
        .option("--dry-run", "Aucune écriture")
        .option("--force", "Remplace la configuration existante")
        .option("--json", "Sortie JSON")
        .action((cmd: Command) => this.done(this.service.init(this.options(cmd)), this.options(cmd)))
    })
  }
}

export class SeedCommand extends KitBookingDomainCommand {
  readonly name = "seed"
  readonly description = "Charge des données de démonstration"
  readonly version = "0.1.0-beta.2"
  register(): void {
    this.define(this.parentCommand, "seed", this.description, command => {
      command
        .option("--tenant-id <tenant>", "Tenant")
        .option("--dry-run", "Aucune écriture")
        .option("--json", "Sortie JSON")
        .action((cmd: Command) => this.done(this.service.seed(this.options(cmd)), this.options(cmd)))
    })
  }
}

export class DoctorCommand extends KitBookingDomainCommand {
  readonly name = "doctor"
  readonly description = "Diagnostique la configuration, les migrations et les dépendances"
  readonly version = "0.1.0-beta.2"
  register(): void {
    this.define(this.parentCommand, "doctor", this.description, command => {
      command
        .option("--orm <orm>", "ORM attendu dans le manifeste")
        .option("--json", "Sortie JSON")
        .option("--ci", "Sortie CI")
        .action((cmd: Command) => this.done(this.service.doctor(this.options(cmd)), this.options(cmd)))
    })
  }
}

export class CapabilitiesCommand extends KitBookingDomainCommand {
  readonly name = "capabilities"
  readonly description = "Liste les capacités du kit et leur activation"
  readonly version = "0.1.0-beta.2"
  register(): void {
    this.define(this.parentCommand, "capabilities", this.description, command => {
      command.option("--json", "Sortie JSON")
        .action((cmd: Command) => this.done(this.service.capabilities(this.options(cmd)), this.options(cmd)))
    })
  }
}

export class GenerateCommand extends KitBookingDomainCommand {
  readonly name = "generate"
  readonly description = "Génère les artefacts de persistance ORM-agnostiques"
  readonly version = "0.1.0-beta.2"
  register(): void {
    this.define(this.parentCommand, "generate", this.description, command => {
      command
        .option("--orm <orm>", "prisma, drizzle, typeorm, kysely, sequelize, generic")
        .option("--dialect <dialect>", "postgres, mysql, sqlite")
        .option("--entity <nom>", "Entité(s) à générer")
        .option("--artifact <nom>", "Artefact(s) à générer")
        .option("--patch", "Met à jour les fichiers générés en préservant la zone d'extension")
        .option("--dry-run", "Aucune écriture")
        .option("--json", "Sortie JSON")
        .action((cmd: Command) => this.done(this.service.generate(this.options(cmd)), this.options(cmd)))
    })
  }
}

const DOMAIN_COMMANDS = [InitCommand, SeedCommand, DoctorCommand, CapabilitiesCommand, GenerateCommand]

export default class KitBookingCommand extends KitBookingDomainCommand {
  readonly name = "kit-booking"
  readonly description = "Booking kit (@raiton/kit-booking)"
  readonly version = "0.1.0-beta.2"
  register(): void {
    const parent = this.parentCommand
    for (const CommandClass of DOMAIN_COMMANDS) {
      const command = new CommandClass(parent, this.workdir, this.appdir)
      command.register()
    }
  }
}

export {KitBookingCommand}
