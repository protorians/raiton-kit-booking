import type {CapabilityId, BookingContext} from "./types.ts"

const DOCS = "https://github.com/protorians/raiton-kit-booking/blob/main/docs/errors.md"

export interface BookingErrorDefinition {
  code: string
  status: number
  message: string
  docsUrl: string
}

function define(code: string, status: number, message: string): BookingErrorDefinition {
  return {code, status, message, docsUrl: `${DOCS}#${code.toLowerCase()}`}
}

export const BOOKING_ERRORS = {
  CONFIG_INVALID: define("BOOKING_CONFIG_INVALID", 500, "La configuration est invalide."),
  CONTRACT_INCOMPATIBLE: define("BOOKING_CONTRACT_INCOMPATIBLE", 500, "Le contrat du kit est incompatible avec cette version du runtime."),
  CAPABILITY_UNKNOWN: define("BOOKING_CAPABILITY_UNKNOWN", 500, "La capacit\u00e9 demand\u00e9e est inconnue."),
  CAPABILITY_DEPENDENCY: define("BOOKING_CAPABILITY_DEPENDENCY", 500, "Une d\u00e9pendance de capacit\u00e9 est manquante."),
  CAPABILITY_DISABLED: define("BOOKING_CAPABILITY_DISABLED", 403, "Cette capacit\u00e9 est d\u00e9sactiv\u00e9e."),
  SECRET_MISSING: define("BOOKING_SECRET_MISSING", 500, "Un secret requis est absent de l'environnement."),
  ADAPTER_MISSING: define("BOOKING_ADAPTER_MISSING", 500, "Aucun adaptateur de persistance n'est configur\u00e9."),
  ADAPTER_INCOMPLETE: define("BOOKING_ADAPTER_INCOMPLETE", 500, "L'adaptateur de persistance est incomplet."),
  TENANT_REQUIRED: define("BOOKING_TENANT_REQUIRED", 403, "Un tenant est requis pour cette op\u00e9ration."),
  TENANT_FORBIDDEN: define("BOOKING_TENANT_FORBIDDEN", 403, "Acc\u00e8s refus\u00e9."),
  PERMISSION_DENIED: define("BOOKING_PERMISSION_DENIED", 403, "Permission refus\u00e9e."),
  VALIDATION_FAILED: define("BOOKING_VALIDATION_FAILED", 422, "La requ\u00eate est invalide."),
  IDEMPOTENCY_CONFLICT: define("BOOKING_IDEMPOTENCY_CONFLICT", 409, "Cette op\u00e9ration a d\u00e9j\u00e0 \u00e9t\u00e9 trait\u00e9e avec un autre contenu."),
  NOT_IMPLEMENTED: define("BOOKING_NOT_IMPLEMENTED", 501, "Cette op\u00e9ration n'est pas impl\u00e9ment\u00e9e."),
  RESOURCE_NOT_FOUND: define("BOOKING_RESOURCE_NOT_FOUND", 404, "Ressource introuvable."),
  RESOURCE_CONFLICT: define("BOOKING_RESOURCE_CONFLICT", 409, "Une ressource existe d\u00e9j\u00e0 avec ce nom."),
  RESOURCE_INVALID: define("BOOKING_RESOURCE_INVALID", 422, "La ressource est invalide."),
  CALENDAR_NOT_FOUND: define("BOOKING_CALENDAR_NOT_FOUND", 404, "Calendrier introuvable."),
  CALENDAR_CONFLICT: define("BOOKING_CALENDAR_CONFLICT", 409, "Un calendrier existe d\u00e9j\u00e0 pour cette ressource."),
  CALENDAR_INVALID: define("BOOKING_CALENDAR_INVALID", 422, "Le calendrier est invalide."),
  CALENDAR_SYNC_FAILED: define("BOOKING_CALENDAR_SYNC_FAILED", 502, "La synchronisation du calendrier externe a \u00e9chou\u00e9."),
  AVAILABILITY_RULE_INVALID: define("BOOKING_AVAILABILITY_RULE_INVALID", 422, "La r\u00e8gle de disponibilit\u00e9 est invalide."),
  SLOT_UNAVAILABLE: define("BOOKING_SLOT_UNAVAILABLE", 409, "Ce cr\u00e9neau n'est pas disponible."),
  SLOT_LOCK_NOT_FOUND: define("BOOKING_SLOT_LOCK_NOT_FOUND", 404, "Verrou de cr\u00e9neau introuvable."),
  SLOT_LOCK_EXPIRED: define("BOOKING_SLOT_LOCK_EXPIRED", 410, "Le verrou de cr\u00e9neau a expir\u00e9."),
  BOOKING_NOT_FOUND: define("BOOKING_BOOKING_NOT_FOUND", 404, "R\u00e9servation introuvable."),
  BOOKING_CONFLICT: define("BOOKING_BOOKING_CONFLICT", 409, "Cette r\u00e9servation entre en conflit avec une r\u00e9servation existante."),
  BOOKING_INVALID_STATE: define("BOOKING_BOOKING_INVALID_STATE", 409, "Cette action n'est pas autoris\u00e9e dans l'\u00e9tat de la r\u00e9servation."),
  BOOKING_INVALID: define("BOOKING_BOOKING_INVALID", 422, "La r\u00e9servation est invalide."),
  BOOKING_IN_PAST: define("BOOKING_BOOKING_IN_PAST", 422, "Une r\u00e9servation ne peut pas \u00eatre cr\u00e9\u00e9e dans le pass\u00e9."),
  DEPOSIT_NOT_FOUND: define("BOOKING_DEPOSIT_NOT_FOUND", 404, "Acompte introuvable."),
  DEPOSIT_NOT_REQUIRED: define("BOOKING_DEPOSIT_NOT_REQUIRED", 409, "Aucun acompte n'est requis pour cette r\u00e9servation."),
  DEPOSIT_INVALID_STATE: define("BOOKING_DEPOSIT_INVALID_STATE", 409, "Cette action n'est pas autoris\u00e9e dans l'\u00e9tat de l'acompte."),
  PAYMENT_FAILED: define("BOOKING_PAYMENT_FAILED", 402, "Le paiement de l'acompte a \u00e9chou\u00e9."),
  NO_SHOW_POLICY_NOT_FOUND: define("BOOKING_NO_SHOW_POLICY_NOT_FOUND", 404, "Politique de no-show introuvable."),
  NO_SHOW_NOT_FOUND: define("BOOKING_NO_SHOW_NOT_FOUND", 404, "No-show introuvable."),
  NO_SHOW_NOT_ELIGIBLE: define("BOOKING_NO_SHOW_NOT_ELIGIBLE", 409, "Cette r\u00e9servation n'est pas \u00e9ligible au no-show."),
  NO_SHOW_INVALID_STATE: define("BOOKING_NO_SHOW_INVALID_STATE", 409, "Cette action n'est pas autoris\u00e9e dans l'\u00e9tat du no-show."),
  WAITLIST_ENTRY_NOT_FOUND: define("BOOKING_WAITLIST_ENTRY_NOT_FOUND", 404, "Entr\u00e9e de liste d'attente introuvable."),
  WAITLIST_UNAVAILABLE: define("BOOKING_WAITLIST_UNAVAILABLE", 409, "La liste d'attente est d\u00e9sactiv\u00e9e."),
} as const

export type BookingErrorCode = (typeof BOOKING_ERRORS)[keyof typeof BOOKING_ERRORS]["code"]

export class BookingError extends Error {
  public readonly code: string
  public readonly status: number
  public readonly details?: Record<string, unknown>
  public readonly docsUrl: string

  constructor(definition: BookingErrorDefinition | string, details?: Record<string, unknown>, message?: string) {
    const resolved = typeof definition === "string"
      ? Object.values(BOOKING_ERRORS).find(error => error.code === definition) ?? BOOKING_ERRORS.NOT_IMPLEMENTED
      : definition
    const hint = details?.hint ? ` ${String(details.hint)}` : ""
    super(message ?? `${resolved.message}${hint}`)
    this.name = "BookingError"
    this.code = resolved.code
    this.status = resolved.status
    this.details = details
    this.docsUrl = resolved.docsUrl
  }

  toJSON(): Record<string, unknown> {
    return {
      error: true,
      code: this.code,
      status: this.status,
      statusCode: this.status,
      message: this.message,
      ...(this.details ? {details: this.details} : {}),
      docsUrl: this.docsUrl,
    }
  }
}

export function isBookingError(error: unknown): error is BookingError {
  return error instanceof BookingError
    || Boolean(error && typeof error === "object" && (error as any).name === "BookingError" && typeof (error as any).code === "string")
}

export function bookingErrorFor(code: string): BookingErrorDefinition {
  return Object.values(BOOKING_ERRORS).find(error => error.code === code) ?? BOOKING_ERRORS.NOT_IMPLEMENTED
}

export function assertCapabilityError(capability: CapabilityId, active: CapabilityId[]): void {
  if (!active.includes(capability)) {
    throw new BookingError(BOOKING_ERRORS.CAPABILITY_DISABLED, {capability, active})
  }
}

export type {CapabilityId, BookingContext}
