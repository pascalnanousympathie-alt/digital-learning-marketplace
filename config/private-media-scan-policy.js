/**
 * Central policy manifest for private-media scanning.
 *
 * This file contains policy metadata, draft governance text and owner-approved
 * public controller/contact details only. It MUST NOT contain credentials,
 * unrelated personal data, seller files or approval secrets.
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
      version: "draft-2",
      versionVariable: "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION",
      publishedVariable: "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
      draftFr: `NOTICE PROVISOIRE — CONTRÔLE DE SÉCURITÉ DES FICHIERS VENDEURS

Responsable du traitement : Pascal Nanou Sympathi.
Contact vie privée : pascalnanousympathie@gmail.com ; adresse communiquée : Antananarivo.

Finalités : (1) détecter les fichiers malveillants avant modération; (2) vérifier les métadonnées techniques nécessaires à la sécurité et à la compatibilité; (3) conserver une preuve minimale du contrôle et de son résultat. Le scan ne décide jamais de la publication : toute publication reste soumise à une décision humaine distincte.

Données traitées : contenu binaire du fichier soumis, nom du fichier, taille, type MIME détecté, identifiants techniques du média et du produit, identifiant du compte vendeur, empreinte SHA-256, résultat antivirus, versions du scanner et de sa base de signatures, dates de soumission et de contrôle. Ne déposez pas de données sensibles ou de documents contenant des données personnelles de tiers sans base juridique et autorisation appropriées.

Destinataires et sous-traitants envisagés : l'hébergement privé Backblaze B2; Cloudflare Pages/D1 pour les métadonnées et preuves; GitHub Actions hosted runners pour l'analyse automatisée. GitHub indique que ses services peuvent traiter des données dans plusieurs lieux, notamment aux États-Unis et dans d'autres pays où GitHub, ses affiliés et sous-traitants opèrent. Le lieu exact d'exécution d'un runner et l'applicabilité du Data Protection Agreement au compte utilisé doivent être confirmés avant activation.

Transfert international : un transfert hors de Madagascar est envisagé lorsque le fichier est envoyé au runner GitHub. L'article 20 de la loi malagasy n° 2014-038 encadre les transferts vers les États étrangers. Le niveau de protection applicable, les garanties contractuelles et, si nécessaire, l'autorisation de la CMIL doivent être vérifiés. Aucune conclusion de conformité ni autorisation de transfert n'est revendiquée par cette version provisoire. Aucun fichier vendeur ne sera envoyé au runner tant que ces vérifications ne sont pas terminées.

Base juridique : [BASE LÉGALE ET ANALYSE À VALIDER, notamment consentement explicite et règles applicables aux données de tiers]. Le consentement du vendeur ne remplace pas automatiquement la base juridique requise pour les données personnelles d'autres personnes éventuellement contenues dans le fichier.

Durées : les fichiers de travail sont destinés à être traités sur un runner éphémère détruit après le job; les journaux GitHub du workflow peuvent être conservés séparément selon les paramètres du dépôt et les règles GitHub. Durée exacte des médias, résultats, empreintes et journaux : [DURÉES ET POLITIQUE DE PURGE À COMPLÉTER]. Aucun contenu de fichier ne doit être écrit dans les logs ou artifacts.

Droits : droits d'information, d'accès, de rectification et d'opposition selon la loi applicable. Contact : pascalnanousympathie@gmail.com. Modalités d'exercice : [PROCÉDURE À COMPLÉTER].

Statut : BROUILLON NON PUBLIÉ. Ne pas utiliser comme notice finale ni activer le transfert avant validation du responsable et de la conformité juridique.`
    }),
    sellerConsent: Object.freeze({
      status: "draft",
      version: "draft-2",
      versionVariable: "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION",
      evidenceReferenceVariable: "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF",
      perJobEnforcementRequired: true,
      perJobEnforcementImplemented: true,
      draftFr: `CONSENTEMENT PROVISOIRE PAR FICHIER — NON ACTIVÉ

Responsable du traitement : Pascal Nanou Sympathi.
Contact vie privée : pascalnanousympathie@gmail.com ; adresse communiquée : Antananarivo.

Pour le fichier que je soumets, j'ai été informé que son contenu binaire et ses métadonnées pourraient être transférés temporairement depuis le stockage privé vers un runner GitHub Actions hébergé par GitHub, potentiellement traité aux États-Unis ou dans d'autres pays où GitHub et ses sous-traitants opèrent, afin d'effectuer une analyse antivirus et une vérification technique. Je comprends que le fichier reste privé, qu'un résultat « propre » ne publie pas le produit et qu'un résultat infecté, incomplet ou en erreur ne vaut pas validation.

Je comprends que le transfert international est soumis à la loi malagasy n° 2014-038, notamment son article 20, et que les garanties, la base juridique et les éventuelles formalités auprès de la CMIL doivent être vérifiées avant le premier transfert. Je ne soumets pas, dans ce cadre, de fichier contenant des données sensibles ou des données personnelles de tiers sans base juridique distincte et autorisation appropriée.

Ce consentement doit être libre, spécifique, informé, versionné et enregistré séparément pour chaque fichier. Il peut être retiré pour les traitements futurs selon une procédure à définir; un retrait ne peut pas annuler un transfert déjà commencé. Les modalités de retrait et la durée de conservation doivent être complétées avant activation.

Statut : BROUILLON. Cette acceptation technique n'autorise aucun scan tant que la notice finale, les garanties de transfert, la revue du sous-traitant et l'approbation formelle ne sont pas établies.`
    }),
    processorReview: Object.freeze({
      status: "pending",
      processor: "GitHub Actions hosted runners",
      executionBackend: "github-hosted",
      approvalVariable: "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
      referenceVariable: "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID",
      checklist: Object.freeze([
        "Vérifier que le GitHub Data Protection Agreement s'applique réellement au plan et au compte utilisés.",
        "Vérifier les conditions et engagements de traitement applicables au compte.",
        "Vérifier l'article 20 de la loi malagasy 2014-038, la destination du transfert et les garanties ou formalités CMIL requises.",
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
