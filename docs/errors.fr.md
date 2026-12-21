[English](./errors.md) | **Français**

# Catalogue d'erreurs — @raiton/kit-booking

Chaque erreur publique expose un code stable `BOOKING_*`, un message français par défaut, un statut HTTP et une ancre de documentation. Les codes ne révèlent jamais l'existence d'un enregistrement ou d'un tenant.

| Code | Statut | Signification | Remédiation |
|---|---|---|---|
| `BOOKING_CONFIG_INVALID` | 500 | La configuration est invalide. | Corrigez les champs signalés ; exécutez `raiton kit-booking doctor`. |
| `BOOKING_CONTRACT_INCOMPATIBLE` | 500 | Le contrat du kit est incompatible avec cette version du runtime. | Suivez le guide de migration et alignez `configVersion`. |
| `BOOKING_CAPABILITY_UNKNOWN` | 500 | La capacité demandée est inconnue. | Utilisez un identifiant, un code à 3 chiffres ou un alias de `CAPABILITIES`. |
| `BOOKING_CAPABILITY_DEPENDENCY` | 500 | Une dépendance de capacité est manquante. | Activez la capacité requise (dépendances fail-closed). |
| `BOOKING_CAPABILITY_DISABLED` | 403 | Cette capacité est désactivée. | Activez-la dans la configuration ou via `raiton kit-booking init`. |
| `BOOKING_SECRET_MISSING` | 500 | Un secret requis est absent de l'environnement. | Définissez `BOOKING_SIGNING_KEY` et `BOOKING_ENCRYPTION_KEY`, ou injectez les secrets. |
| `BOOKING_ADAPTER_MISSING` | 500 | Aucun adaptateur de persistance n'est configuré. | Fournissez l'adaptateur mémoire, un adaptateur généré ou montez le plugin. |
| `BOOKING_ADAPTER_INCOMPLETE` | 500 | L'adaptateur de persistance est incomplet. | Implémentez les opérations manquantes nommées ; régénérez l'adaptateur. |
| `BOOKING_TENANT_REQUIRED` | 403 | Un tenant est requis pour cette opération. | Résolvez le tenant côté serveur en mode multi-tenant. |
| `BOOKING_TENANT_FORBIDDEN` | 403 | Accès refusé. | Résolvez le tenant côté serveur en mode multi-tenant. |
| `BOOKING_PERMISSION_DENIED` | 403 | Permission refusée. | Authentifiez-vous et utilisez un rôle ou scope autorisé. |
| `BOOKING_VALIDATION_FAILED` | 422 | La requête est invalide. | Corrigez le champ signalé. |
| `BOOKING_IDEMPOTENCY_CONFLICT` | 409 | Cette opération a déjà été traitée avec un autre contenu. | Réutilisez la clé ou le résultat d'origine. |
| `BOOKING_NOT_IMPLEMENTED` | 501 | Cette opération n'est pas implémentée. | Utilisez une action supportée ou mettez à jour le paquet. |
| `BOOKING_RESOURCE_NOT_FOUND` | 404 | Ressource introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_RESOURCE_CONFLICT` | 409 | Une ressource existe déjà avec ce nom. | Utilisez un identifiant distinct ou mettez à jour l'enregistrement existant. |
| `BOOKING_RESOURCE_INVALID` | 422 | La ressource est invalide. | Corrigez les champs signalés. |
| `BOOKING_CALENDAR_NOT_FOUND` | 404 | Calendrier introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_CALENDAR_CONFLICT` | 409 | Un calendrier existe déjà pour cette ressource. | Utilisez un identifiant distinct ou mettez à jour l'enregistrement existant. |
| `BOOKING_CALENDAR_INVALID` | 422 | Le calendrier est invalide. | Corrigez les champs signalés. |
| `BOOKING_CALENDAR_SYNC_FAILED` | 502 | La synchronisation du calendrier externe a échoué. | Inspectez les détails et réessayez si approprié. |
| `BOOKING_AVAILABILITY_RULE_INVALID` | 422 | La règle de disponibilité est invalide. | Corrigez les champs signalés. |
| `BOOKING_SLOT_UNAVAILABLE` | 409 | Ce créneau n'est pas disponible. | Choisissez une autre option ou attendez la disponibilité. |
| `BOOKING_SLOT_LOCK_NOT_FOUND` | 404 | Verrou de créneau introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_SLOT_LOCK_EXPIRED` | 410 | Le verrou de créneau a expiré. | Créez un nouvel enregistrement ou renouvelez-le. |
| `BOOKING_BOOKING_NOT_FOUND` | 404 | Réservation introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_BOOKING_CONFLICT` | 409 | Cette réservation entre en conflit avec une réservation existante. | Utilisez un identifiant distinct ou mettez à jour l'enregistrement existant. |
| `BOOKING_BOOKING_INVALID_STATE` | 409 | Cette action n'est pas autorisée dans l'état de la réservation. | Vérifiez le statut courant avant de réessayer. |
| `BOOKING_BOOKING_INVALID` | 422 | La réservation est invalide. | Corrigez les champs signalés. |
| `BOOKING_BOOKING_IN_PAST` | 422 | Une réservation ne peut pas être créée dans le passé. | Consultez les détails de l'erreur et corrigez la requête. |
| `BOOKING_DEPOSIT_NOT_FOUND` | 404 | Acompte introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_DEPOSIT_NOT_REQUIRED` | 409 | Aucun acompte n'est requis pour cette réservation. | Fournissez la valeur ou le consentement requis. |
| `BOOKING_DEPOSIT_INVALID_STATE` | 409 | Cette action n'est pas autorisée dans l'état de l'acompte. | Vérifiez le statut courant avant de réessayer. |
| `BOOKING_PAYMENT_FAILED` | 402 | Le paiement de l'acompte a échoué. | Inspectez les détails et réessayez si approprié. |
| `BOOKING_NO_SHOW_POLICY_NOT_FOUND` | 404 | Politique de no-show introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_NO_SHOW_NOT_FOUND` | 404 | No-show introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_NO_SHOW_NOT_ELIGIBLE` | 409 | Cette réservation n'est pas éligible au no-show. | Consultez les détails de l'erreur et corrigez la requête. |
| `BOOKING_NO_SHOW_INVALID_STATE` | 409 | Cette action n'est pas autorisée dans l'état du no-show. | Vérifiez le statut courant avant de réessayer. |
| `BOOKING_WAITLIST_ENTRY_NOT_FOUND` | 404 | Entrée de liste d'attente introuvable. | Vérifiez l'identifiant et le périmètre effectif. |
| `BOOKING_WAITLIST_UNAVAILABLE` | 409 | La liste d'attente est désactivée. | Choisissez une autre option ou attendez la disponibilité. |
