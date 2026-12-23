[English](./README.md) | **Français**

# @raiton/kit-booking — Kit réservation

> Disponibilités, calendriers, ressources, réservations atomiques, acomptes et no-show.

**Famille** : Domain Kits  
**Framework cible** : Raiton `6.23.2-beta.51`  
**Version du paquet** : `0.1.0-beta.2`

## Démarrage rapide

```bash
bun add @raiton/kit-booking
bunx raiton kit-booking init --capabilities availability,calendars,resources,bookings,deposits,no-show --orm drizzle
export BOOKING_SIGNING_KEY="change-me"
export BOOKING_ENCRYPTION_KEY="change-me"
bunx raiton kit-booking doctor --json
```

```ts
import {
  KitBookingRuntime,
  MemoryKitBookingAdapter,
  createKitBookingKernel,
} from "@raiton/kit-booking"

const kernel = createKitBookingKernel(
  {capabilities: ["availability", "resources", "calendars", "bookings", "deposits"]},
  {adapter: new MemoryKitBookingAdapter()},
)
KitBookingRuntime.use(kernel)

const operator = {actorId: "operator-1"}
const resource = await kernel.resources.create({
  name: "Room A", capacity: 1, price: 5000, currency: "EUR", depositAmount: 1500,
}, operator)
const calendar = await kernel.calendars.create({
  resourceId: resource.id,
  name: "Main calendar",
  timezone: "UTC",
  rules: [1, 2, 3, 4, 5].map(dayOfWeek => ({dayOfWeek, start: "09:00", end: "17:00"})),
}, operator)
const slots = await kernel.availability.slots({
  calendarId: calendar.id,
  from: "2026-01-05T09:00:00.000Z",
  to: "2026-01-05T11:00:00.000Z",
}, operator)
const booking = await kernel.bookings.create({
  resourceId: resource.id,
  start: slots[0].start, end: slots[0].end,
  customerName: "Ada", customerEmail: "ada@example.test",
  idempotencyKey: "book-1",
}, operator)
```

## Artifact Bridge

Le Kit est consommé via l'**Artifact Bridge** Raiton, chemin d'intégration par défaut. Son `package.json` déclare :

```json
"raiton": { "artifacts": "./source/artifacts.ts" }
```

Le bridge découvre et monte `KitBookingPlugin`, le contrôleur, les handlers CQRS, le serveur MCP, le resolver GraphQL, les jobs, les contrats HTTP, les outils agents, les ressources Studio et les événements de cycle de vie. Le code applicatif n'appelle pas `app.register(new KitBookingPlugin())` et ne câble aucune surface manuellement. Le plugin programmatique reste disponible via `@raiton/kit-booking/plugin`.

## Objectif

`@raiton/kit-booking` assemble une verticale réservation : ressources réservables, calendriers avec synchronisation externe, règles et exceptions de disponibilité, calcul de créneaux, verrous atomiques et réservations idempotentes, acomptes avec remboursement ou conservation selon politique d'annulation, détection de no-show avec frais et contestation, et gestion de liste d'attente.

Ce n'est **pas** un remplacement complet des modules écosystème aval ; il les orchestre. Il ne réimplémente ni auth, ni files, ni événements, ni scheduler, ni contrats schema-first, ni stockage, ni recherche, ni notifications, ni paiements, ni conformité.

## Capacités

| Capacité | Ce qu'elle apporte | Dépend de | Surfaces |
|---|---|---|---|
| `foundation` | Noyau, configuration, adaptateur, plugin, diagnostic, CLI, audit et événements. | — (fondation implicite) | REST, MCP, Studio |
| `availability` | Règles hebdomadaires, fuseaux, exceptions, durée de créneau et capacité. | — (fondation implicite) | REST, MCP, Studio |
| `calendars` | Calendriers par ressource, synchronisation externe et permissions. | availability | REST, MCP, Studio |
| `resources` | Ressources réservables, attributs, capacité et tarifs. | availability | REST, MCP, Studio |
| `bookings` | Verrous de créneau atomiques, réservations idempotentes, confirmation, reprogrammation, annulation et clôture. | calendars | REST, MCP, Studio |
| `deposits` | Acomptes, hook de paiement, remboursements et conservation selon politique d'annulation. | bookings | REST, MCP, Studio |
| `no-show` | Politique de détection, frais, contestation, résolution et remplissage via liste d'attente. | bookings | REST, MCP, Studio |

Les dépendances sont fail-closed : activer une capacité sans ses prérequis lève `BOOKING_CAPABILITY_DEPENDENCY`. Les codes (`001`, `002`, …) et alias sont normalisés vers les identifiants canoniques. `foundation` est toujours activée implicitement. Une capacité désactivée ne monte ni route, ni table, ni commande, ni outil MCP, ni ressource Studio et refuse les appels avec `BOOKING_CAPABILITY_DISABLED`.

## Configuration

Le module lit `raiton-kit-booking.config.json` (ou la clé `kitBooking` / `booking` de `raiton.config.*`). Les valeurs par défaut sont validées au démarrage :

```json
{
  "configVersion": 1,
  "capabilities": [
    "foundation",
    "availability",
    "calendars",
    "resources",
    "bookings",
    "deposits",
    "no-show"
  ],
  "multiTenant": false,
  "currency": "EUR",
  "bookings": {
    "slotMinutes": 30,
    "holdMinutes": 10,
    "allowPastBooking": false
  },
  "deposits": {
    "refundNoticeHours": 24
  },
  "noShow": {
    "graceMinutes": 15,
    "feeAmount": 2000
  },
  "persistence": {
    "dialect": "postgres",
    "directory": "source/booking",
    "tablePrefix": "booking_",
    "strategy": "row",
    "manifest": "raiton-kit-booking.persistence.json"
  },
  "secrets": {
    "signingKeyEnv": "BOOKING_SIGNING_KEY",
    "encryptionKeyEnv": "BOOKING_ENCRYPTION_KEY"
  },
  "observability": {
    "logLevel": "info",
    "metrics": false,
    "traces": false
  }
}
```

- Les secrets viennent de `BOOKING_SIGNING_KEY` et `BOOKING_ENCRYPTION_KEY` ; la création du kernel les valide sauf `validateSecrets: false` explicite, et le plugin les valide lorsqu'il est activé.
- Toute valeur invalide échoue avec `BOOKING_CONFIG_INVALID`.

## Comportements clés

- La disponibilité calcule les créneaux depuis les règles hebdomadaires, le fuseau, les exceptions et les réservations existantes, en respectant la capacité.
- Les verrous de créneau sont atomiques et sérialisés ; les tentatives concurrentes sur le même créneau produisent une seule réservation, les autres échouent avec `SLOT_UNAVAILABLE`.
- Les réservations sont idempotentes par clé, refusent les dates passées et gèrent confirmation, reprogrammation, clôture et annulation.
- Les acomptes sont demandés selon la politique et payés via le hook de paiement ; l'annulation rembourse ou conserve selon le préavis.
- La détection de no-show exige la fin du délai de grâce, enregistre des frais, permet contestation et résolution, et peut notifier la liste d'attente lorsqu'un créneau se libère.

## Contrats et surfaces

- **CQRS** — une commande/requête et un handler par action dans `source/cqrs/contracts.ts` et `source/cqrs/handlers.ts` ; REST, GraphQL, MCP, agents, Studio et CLI délèguent aux mêmes méthodes de service.
- **REST** — contrats TypeBox schema-first dans `source/http/contracts.ts`, `*_HTTP_CONTRACTS` et contrôleur gardé avec `GET /booking/health` public et routes JWT scopées.
- **GraphQL** — resolver gardé optionnel déléguant aux mêmes services et résolveur de contexte.
- **MCP & agents** — un outil MCP et un outil agent par capacité avec scopes explicites ; le serveur est aussi exposé via l'Artifact Bridge.
- **Studio** — ressources générées depuis les contrats publics.
- **Jobs** — descripteurs filtrés par capacité avec clés de déduplication, politique de retry, DLQ et timeout.
- **Persistence** — contrat d'adaptateur ORM-agnostique, adaptateur mémoire déterministe avec transactions snapshot, et générateur SQL/ORM multi-dialecte.
- **CLI** — `raiton kit-booking init|seed|doctor|capabilities|generate` avec sortie lisible et JSON, codes de sortie stables, `--dry-run` et `--force`.

## Sécurité et conformité

- Configuration, capacités, dépendances, secrets et complétude de l'adaptateur échouent en mode fail-closed au démarrage.
- Chaque enregistrement est scopé par tenant en mode multi-tenant ; les enregistrements étrangers et absents renvoient la même erreur introuvable.
- Chaque action sensible écrit une preuve d'audit avec acteur, tenant, ressource, décision et corrélation ; secrets et PII sont expurgés des événements et métadonnées d'audit.
- Signature vault, preuve conformité, notifications, stockage et hooks fournisseurs sont optionnels et injectés ; les métriques sont opt-in et gratuites lorsqu'elles sont désactivées.
- Les tests déterministes injectent horloge, faux secrets et adaptateurs mémoire ; aucun vrai secret n'est versionné.

## Dépendances

Peers optionnels composés via des hooks injectés : `@raiton/payments`, `@raiton/notify`, `@raiton/workflow`, `@raiton/integrations`, `@raiton/compliance`. Les imports statiques de peers optionnels sont interdits.

## Tests

```bash
bun install
bun run typecheck
bun test tests
```

La suite déterministe couvre le socle, les capacités, l'isolation multi-tenant, les parcours métier, les codes d'erreur, les contrats, le plugin, la CLI et la persistance (15 tests, adaptateur mémoire, horloge injectée et faux secrets).

## Déploiement

- Montez le paquet via l'Artifact Bridge Raiton ; activez uniquement les capacités nécessaires.
- Générez et appliquez les migrations de persistance avec `raiton kit-booking generate` ; utilisez l'adaptateur mémoire pour les tests et démos locales.
- Chargez les secrets de signature et chiffrement depuis votre gestionnaire de secrets ; ne les versionnez jamais.

## Documentation

- [Catalogue d'erreurs](./docs/errors.fr.md) / [Error catalogue](./docs/errors.md)
- [AGENTS.md](./AGENTS.md) et [llms.txt](./llms.txt) pour les agents
- [Changelog](./CHANGELOG.md)

## Licence

MIT
