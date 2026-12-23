#!/usr/bin/env node
import "reflect-metadata"
import {Command} from "commander"
import {RaitonCommands, RaitonConfig} from "raiton/core"
import KitBookingCommand from "../commands/definitions.ts"

const cli = new Command().name("raiton-kit-booking").version("0.1.0-beta.2")

try { await RaitonConfig.sync(process.cwd()) } catch { /* usable outside a Raiton project */ }

const appdir = new URL("../..", import.meta.url).pathname
const harvester = new RaitonCommands(cli, appdir, process.cwd())
await harvester.harvest()
const domain = cli.commands.find(command => command.name() === "kit-booking")
if (!domain || !domain.commands.some(command => command.name() === "init")) {
  const command = new KitBookingCommand(cli, process.cwd(), appdir)
  command.register()
}
cli.parse(process.argv)
