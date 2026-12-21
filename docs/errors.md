**English** | [Français](./errors.fr.md)

# Error catalogue — @raiton/kit-booking

Every public error exposes a stable `BOOKING_*` code, a French default message, an HTTP status and a documentation anchor. Codes never reveal whether a record or tenant exists.

| Code | Status | Meaning | Remediation |
|---|---|---|---|
| `BOOKING_CONFIG_INVALID` | 500 | Configuration is invalid. | Fix the reported fields; run `raiton kit-booking doctor`. |
| `BOOKING_CONTRACT_INCOMPATIBLE` | 500 | Configuration or contract version is incompatible with this runtime. | Follow the migration guide and align `configVersion`. |
| `BOOKING_CAPABILITY_UNKNOWN` | 500 | Unknown capability. | Use an id, 3-digit code or alias from `CAPABILITIES`. |
| `BOOKING_CAPABILITY_DEPENDENCY` | 500 | A capability dependency is missing. | Enable the required capability; dependencies are fail-closed. |
| `BOOKING_CAPABILITY_DISABLED` | 403 | Capability is disabled. | Enable it in configuration or via `raiton kit-booking init`. |
| `BOOKING_SECRET_MISSING` | 500 | A required secret is absent. | Define `BOOKING_SIGNING_KEY` and `BOOKING_ENCRYPTION_KEY`, or inject secrets. |
| `BOOKING_ADAPTER_MISSING` | 500 | No persistence adapter or kernel is configured. | Provide the memory adapter, a generated adapter, or mount the plugin. |
| `BOOKING_ADAPTER_INCOMPLETE` | 500 | Adapter is incomplete or lacks a capability. | Implement the missing operations named in details; regenerate the adapter. |
| `BOOKING_TENANT_REQUIRED` | 403 | A tenant is required for this operation. | Resolve the tenant server-side in multi-tenant mode. |
| `BOOKING_TENANT_FORBIDDEN` | 403 | Tenant is missing or access is refused. | Resolve the tenant server-side in multi-tenant mode. |
| `BOOKING_PERMISSION_DENIED` | 403 | Actor lacks permission for this action or resource. | Authenticate and use an authorized role or scope. |
| `BOOKING_VALIDATION_FAILED` | 422 | Request is invalid. | Fix the reported field. |
| `BOOKING_IDEMPOTENCY_CONFLICT` | 409 | Operation was already processed with different content. | Reuse the original key or result. |
| `BOOKING_NOT_IMPLEMENTED` | 501 | Operation is not implemented. | Use a supported action or upgrade the package. |
| `BOOKING_RESOURCE_NOT_FOUND` | 404 | Resource not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_RESOURCE_CONFLICT` | 409 | Resource already exists or conflicts with an existing record. | Use a distinct identifier or update the existing record. |
| `BOOKING_RESOURCE_INVALID` | 422 | Resource is invalid. | Fix the reported fields. |
| `BOOKING_CALENDAR_NOT_FOUND` | 404 | Calendar not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_CALENDAR_CONFLICT` | 409 | Calendar already exists or conflicts with an existing record. | Use a distinct identifier or update the existing record. |
| `BOOKING_CALENDAR_INVALID` | 422 | Calendar is invalid. | Fix the reported fields. |
| `BOOKING_CALENDAR_SYNC_FAILED` | 502 | External calendar synchronization failed. | Check the calendar provider hook and retry. |
| `BOOKING_AVAILABILITY_RULE_INVALID` | 422 | Availability rule is invalid. | Fix day, time range or timezone. |
| `BOOKING_SLOT_UNAVAILABLE` | 409 | Slot is unavailable or already booked. | Choose another slot or join the waitlist. |
| `BOOKING_SLOT_LOCK_NOT_FOUND` | 404 | Slot lock not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_SLOT_LOCK_EXPIRED` | 410 | Slot lock has expired. | Create a new record or renew it. |
| `BOOKING_BOOKING_NOT_FOUND` | 404 | Booking not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_BOOKING_CONFLICT` | 409 | Booking already exists or conflicts with an existing record. | Use a distinct identifier or update the existing record. |
| `BOOKING_BOOKING_INVALID_STATE` | 409 | This booking transition is not allowed in the current state. | Check the booking status before retrying. |
| `BOOKING_BOOKING_INVALID` | 422 | Booking is invalid. | Fix the reported fields. |
| `BOOKING_BOOKING_IN_PAST` | 422 | Booking is in the past. | Use a future date. |
| `BOOKING_DEPOSIT_NOT_FOUND` | 404 | Deposit not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_DEPOSIT_NOT_REQUIRED` | 409 | No deposit is required for this booking. | Proceed without a deposit. |
| `BOOKING_DEPOSIT_INVALID_STATE` | 409 | Operation is not allowed in the current state of deposit. | Check the current status before retrying. |
| `BOOKING_PAYMENT_FAILED` | 402 | Payment was declined or returned no result. | Retry payment or use another payment method. |
| `BOOKING_NO_SHOW_POLICY_NOT_FOUND` | 404 | No show policy not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_NO_SHOW_NOT_FOUND` | 404 | No show not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_NO_SHOW_NOT_ELIGIBLE` | 409 | No show is not eligible. | Check the eligibility rules in details. |
| `BOOKING_NO_SHOW_INVALID_STATE` | 409 | This no-show transition is not allowed in the current state. | Check the no-show record status before retrying. |
| `BOOKING_WAITLIST_ENTRY_NOT_FOUND` | 404 | Waitlist entry not found (or outside the effective scope). | Check the identifier and effective tenant scope. |
| `BOOKING_WAITLIST_UNAVAILABLE` | 409 | Waitlist entry is not available or already resolved. | Check the waitlist entry status. |
