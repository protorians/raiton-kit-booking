import "reflect-metadata"

const TRACKED = Symbol.for("@raiton/kit-booking:tracked-fields")

export interface TrackedOptions {
  description?: string
  sensitive?: boolean
}

export interface TrackedMetadata extends TrackedOptions {
  property: string
}

/** Declare a property as tracked in audit metadata. Metadata only. */
export function Tracked(options: TrackedOptions = {}): PropertyDecorator {
  return (target: object, propertyKey: string | symbol) => {
    if (typeof propertyKey !== "string") return
    const fields = trackedFields(target.constructor)
    fields[propertyKey] = {...options, property: propertyKey}
    Reflect.defineMetadata(TRACKED, fields, target.constructor)
  }
}

export function trackedFields(target: Function): Record<string, TrackedMetadata> {
  return {...(Reflect.getMetadata(TRACKED, target) ?? {})}
}
