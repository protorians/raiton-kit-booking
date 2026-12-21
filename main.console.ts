import {defineCli} from "raiton/core"
import KitBookingCommand from "./source/commands/definitions.ts"

export default defineCli({
  packages: [],
  commands: [KitBookingCommand],
})
