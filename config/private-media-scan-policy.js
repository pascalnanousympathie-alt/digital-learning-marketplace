/**
 * Central policy manifest for private-media scanning.
 *
 * This file contains policy metadata and draft governance text only.
 * It MUST NOT contain credentials, personal data, seller files or approval secrets.
 * All approvals default to pending; this is not legal approval or scan activation.
 */
export const PRIVATE_MEDIA_SCAN_POLICY = Object.freeze({
  id: "academie-private-media-scan",
  version: 1,
  status: "draft_pending_approvals",
  environment: "preview",
  target: Object.freeze({
    provider: "backblaze-b2",
    bucket: "academie-numerique-private",
    prefix: "products/",
    permissions: Object.freeze(["readFiles"]),
    manuallyVerifiedVariable: "PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED"
  }),
  secrets: Object.freeze([
    "MEDIA_SCAN_STATUS_SECRET",
    "MEDIA_SCAN_RUNNER_SECRET",
    "MEDIA_SCAN_CALLBACK_SECRET",
    "B2_READONLY_KEY_ID",
    "B2_READONLY_APPLICATION_KEY",
    "B2_READONLY_BUCKET_NAME"
  ]),
  approvals: Object.freeze([
    "PRIVATE_MEDIA_SCAN_ENABLED",
    "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
    "PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",
    "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
    "PRIVATE_MEDIA_SCAN_OWNER_APPROVED",
    "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"
  ]),
  records: Object.freeze({
    privacyNotice: Object.freeze({
      status: "draft",
      version: "draft-1",
      versionVariable: "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION",
      publishedVariable: "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
      draftFr: "Projet de notice — contrôle antivirus des fichiers privés. Finalité : détecter les fichiers malveillants et vérifier les métadonnées techniques des médias soumis à la marketplace. Les fichiers concernés restent privés et ne sont accessibles qu'aux personnes et systèmes autorisés pour la modération et le contrôle de sécurité. Pour l'analyse automatisée, le fichier peut être transféré temporairement à un runner GitHub Actions hébergé par GitHub, puis supprimé à la fin du traitement. Les résultats techniques, empreintes et événements nécessaires à l'audit peuvent être conservés selon une durée à définir. Aucun fichier n'est publié automatiquement à la suite d'un résultat propre. Le vendeur doit être informé de la finalité, du destinataire technique, des durées de conservation, des droits applicables et du moyen de contact du responsable avant toute activation. Responsable, coordonnées, durées et base juridique : à compléter et valider avant publication."
    }),
    sellerConsent: Object.freeze({
      status: "draft",
      version: "draft-1",
      versionVariable: "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION",
      evidenceReferenceVariable: "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF",
      perJobEnforcementRequired: true,
      perJobEnforcementImplemented: true,
      draftFr: "Projet de consentement vendeur — J'autorise, pour le fichier que je soumets et uniquement aux fins de contrôle de sécurité et de modération, son transfert temporaire vers un runner GitHub Actions hébergé par GitHub afin d'effectuer une analyse antivirus et, lorsque pertinent, une vérification de métadonnées. Je comprends que le fichier reste privé, qu'un résultat positif ne publie pas le produit et qu'un échec ou une analyse incomplète ne vaut pas validation. Version de la notice et preuve du consentement à enregistrer par vendeur et par fichier avant toute analyse."
    }),
    processorReview: Object.freeze({
      status: "pending",
      processor: "GitHub Actions hosted runners",
      approvalVariable: "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
      referenceVariable: "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID",
      checklist: Object.freeze([
        "Vérifier les conditions et engagements de traitement applicables au compte.",
        "Vérifier la région, les transferts internationaux et les sous-traitants pertinents.",
        "Vérifier la durée de présence du fichier sur le runner éphémère et sa suppression.",
        "Vérifier l'absence de médias dans les logs, artifacts et caches.",
        "Documenter les risques, mesures de sécurité et décision de validation."
      ])
    }),
    ownerApproval: Object.freeze({
      status: "pending",
      approvalVariable: "PRIVATE_MEDIA_SCAN_OWNER_APPROVED",
      referenceVariable: "PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID",
      requiredDecision: "Approbation explicite du propriétaire après revue de la notice, du consentement, du périmètre B2 et du sous-traitant."
    })
  }),
  safety: Object.freeze({
    credentialsReturnedByApi: false,
    scanEnabledByDefault: false,
    perFileConsentPersistedInD1: true,
    sellerConsentRequiredPerJob: true,
    cleanResultPublishesProduct: false,
    productionAllowed: false
  })
});
