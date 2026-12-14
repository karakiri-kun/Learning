/**
 * Single Source of Truth for External Browser Integrations, CSP Origins, and
 * Lazy-Loaded Heavy SDK Quarantine Rules.
 *
 * WHY THIS FILE EXISTS:
 *  1. Prevents "Silent CSP Blocks": Whenever you add a new external API or OAuth provider
 *     in `src/`, register its origins in `EXTERNAL_INTEGRATIONS` below. Both the Express
 *     `Content-Security-Policy` middleware (`server/middleware/security.ts`) AND the automated
 *     codebase URL-to-CSP scanner (`src/utils/architectureBoundaries.test.ts` + `npm run doctor`)
 *     read from this registry. If client code calls `fetch('https://api.example.com/...')` without
 *     registering the origin here, `npm run doctor` and `npm test` immediately tell you what to add.
 *  2. Prevents "Accidental Initial-Bundle Bloat": Heavy optional SDKs (like `firebase/*`) are
 *     listed in `LAZY_QUARANTINED_MODULES`. They are allowed ONLY inside their designated lazy
 *     adapter file and must be loaded on user action via `createLazyModuleLoader(() => import(...))`.
 */

export interface ExternalIntegrationSpec {
  id: string;
  description: string;
  scriptSrc?: readonly string[];
  connectSrc?: readonly string[];
  frameSrc?: readonly string[];
  imgSrc?: readonly string[];
  styleSrc?: readonly string[];
  fontSrc?: readonly string[];
  /**
   * Non-fetched reference URLs (e.g., external `<a href="...">` links or XML namespaces)
   * that appear in `src/` string literals so the static origin scanner knows they are
   * navigational links rather than missing `connect-src` / `script-src` origins.
   */
  navigationalOrigins?: readonly string[];
}

export const SAFE_HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

/**
 * Resolves the exact Firebase Auth iframe origin (`https://<authDomain>`) when a valid
 * `authDomain` is available from `firebase-applet-config.json`, or falls back to
 * `https://*.firebaseapp.com` only when unconfigured.
 */
export function resolveFirebaseFrameOrigin(firebaseAuthDomain?: string | null): string {
  if (firebaseAuthDomain && SAFE_HOSTNAME_RE.test(firebaseAuthDomain.trim())) {
    return `https://${firebaseAuthDomain.trim().toLowerCase()}`;
  }
  return 'https://*.firebaseapp.com';
}

/**
 * Returns the complete list of registered external integrations for this workbench.
 * To add a new external API or OAuth flow in the future, add an entry here once:
 * `buildContentSecurityPolicy` and all CSP tests/scanners will update automatically.
 */
export function getExternalIntegrationSpecs(options?: {
  firebaseAuthDomain?: string | null;
}): readonly ExternalIntegrationSpec[] {
  const firebaseFrameOrigin = resolveFirebaseFrameOrigin(options?.firebaseAuthDomain);

  return [
    {
      id: 'rust-playground',
      description: 'Official Rust Playground execution & formatting fallback',
      connectSrc: ['https://play.rust-lang.org'],
    },
    {
      id: 'google-fonts',
      description: 'Google Fonts stylesheets and font binary assets',
      styleSrc: ['https://fonts.googleapis.com'],
      fontSrc: ['https://fonts.gstatic.com'],
    },
    {
      id: 'firebase-google-auth',
      description: 'On-demand Firebase Authentication & Firestore cloud persistence',
      scriptSrc: ['https://apis.google.com'],
      connectSrc: [
        'https://identitytoolkit.googleapis.com',
        'https://securetoken.googleapis.com',
        'https://firestore.googleapis.com',
      ],
      frameSrc: [firebaseFrameOrigin, 'https://accounts.google.com'],
      imgSrc: ['https://lh3.googleusercontent.com'],
    },
    {
      id: 'supabase-postgres-cloud',
      description: 'Supabase PostgreSQL Data API & GoTrue Google OAuth',
      connectSrc: ['https://barlmjebqylivgtqsury.supabase.co'],
    },
    {
      id: 'google-calendar-api',
      description: 'Direct browser-to-Google Calendar v3 REST sync',
      connectSrc: ['https://www.googleapis.com'],
      navigationalOrigins: ['https://calendar.google.com'],
    },
    {
      id: 'rust-reference-links',
      description: 'External documentation & SVG namespace links',
      navigationalOrigins: [
        'https://doc.rust-lang.org',
        'https://react.dev',
        'http://www.w3.org',
      ],
    },
  ];
}

export interface LazyQuarantinedModuleRule {
  /** Human-readable name of the heavy SDK or lazy adapter */
  id: string;
  /** Regex matching static import specifiers that are forbidden in eager application files */
  forbiddenStaticImportPattern: RegExp;
  /** Relative file paths (from repo root) that are permitted to statically import this SDK */
  allowedImporterFiles: readonly string[];
  /** Expected Vite chunk filename prefix in `dist/assets/` that must NOT be modulepreloaded in `dist/index.html` */
  expectedLazyChunkPrefix: string;
  /** Actionable developer guidance printed when a violation is detected */
  remediationHint: string;
}

/**
 * Heavy optional SDKs that must NEVER be statically imported in eager UI, hook, or context code.
 */
export const LAZY_QUARANTINED_MODULES: readonly LazyQuarantinedModuleRule[] = [
  {
    id: 'firebase-sdk',
    forbiddenStaticImportPattern:
      /^\s*import\s+(?!type\b)[\s\S]*?from\s+['"]firebase\/[^'"]+['"]/gm,
    allowedImporterFiles: [
      'src/utils/googleCalendarClient.ts',
      'src/utils/cloudSyncClient.ts',
      'src/utils/governance/governanceCloudClient.ts',
    ],
    expectedLazyChunkPrefix: 'firebase-auth-',
    remediationHint:
      'Keep `firebase/*` imports inside designated lazy adapter files (`googleCalendarClient.ts`, `cloudSyncClient.ts`, or `governanceCloudClient.ts`) and load them via `createLazyModuleLoader(() => import(...))` in `src/utils/lazyClientModule.ts`.',
  },
  {
    id: 'google-calendar-client',
    forbiddenStaticImportPattern:
      /^\s*import\s+(?!type\b)[\s\S]*?from\s+['"][^'"]*googleCalendarClient(?:\.ts)?['"]/gm,
    allowedImporterFiles: [],
    expectedLazyChunkPrefix: 'googleCalendarClient-',
    remediationHint:
      'Import pure types/helpers from `src/utils/googleCalendarSync.ts` and load `googleCalendarClient` lazily on user action via `createLazyModuleLoader(() => import("../../utils/googleCalendarClient"))`.',
  },
  {
    id: 'governance-cloud-client',
    forbiddenStaticImportPattern:
      /^\s*import\s+(?!type\b)[\s\S]*?from\s+['"][^'"]*governanceCloudClient(?:\.ts)?['"]/gm,
    allowedImporterFiles: [],
    expectedLazyChunkPrefix: 'governanceCloudClient-',
    remediationHint:
      'Import pure types/helpers from `src/utils/governance/governancePolicy.ts` and load `governanceCloudClient` lazily via `createLazyModuleLoader(() => import("../utils/governance/governanceCloudClient"))`.',
  },
];
