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
 *  2. Prevents "Accidental Initial-Bundle Bloat": Heavy optional client integrations (like
 *     `googleCalendarClient`) are listed in `LAZY_QUARANTINED_MODULES`. They must be loaded
 *     on user action via `createLazyModuleLoader(() => import(...))`.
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

/**
 * Returns the complete list of registered external integrations for this workbench.
 * To add a new external API or OAuth flow in the future, add an entry here once:
 * `buildContentSecurityPolicy` and all CSP tests/scanners will update automatically.
 */
export function getExternalIntegrationSpecs(): readonly ExternalIntegrationSpec[] {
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
      id: 'supabase-postgres-cloud',
      description: 'Supabase PostgreSQL Data API, Realtime WebSockets & GoTrue Google OAuth',
      connectSrc: [
        'https://barlmjebqylivgtqsury.supabase.co',
        'wss://barlmjebqylivgtqsury.supabase.co',
      ],
      imgSrc: ['https://lh3.googleusercontent.com'],
    },
    {
      id: 'google-calendar-api',
      description: 'Direct browser-to-Google Calendar v3 REST sync',
      connectSrc: ['https://www.googleapis.com'],
      navigationalOrigins: ['https://calendar.google.com'],
    },
    {
      id: 'youtube-focus-audio',
      description: 'Privacy-enhanced YouTube IFrame Player API for optional Focus Audio Player',
      scriptSrc: ['https://www.youtube.com'],
      frameSrc: ['https://www.youtube-nocookie.com', 'https://www.youtube.com'],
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
    {
      id: 'local-llm-loopback',
      description: 'Local Ollama and LM Studio loopback endpoints for on-device AI tutor',
      connectSrc: [
        'http://localhost:11434',
        'http://127.0.0.1:11434',
        'http://localhost:1234',
        'http://127.0.0.1:1234',
      ],
    },
    {
      id: 'discord-webhooks',
      description: 'Opt-in Discord study check-in webhooks and Study VC quick-links',
      connectSrc: ['https://discord.com', 'https://discordapp.com'],
      navigationalOrigins: ['https://discord.gg'],
    },
    {
      id: 'lichess-api',
      description: 'Lichess public games export API (CORS-enabled)',
      connectSrc: ['https://lichess.org'],
    },
    {
      id: 'huggingface-webgpu-models',
      description: 'Hugging Face model weight delivery and ORT WASM runtime for in-browser WebGPU inference',
      scriptSrc: ['https://cdn.jsdelivr.net'],
      connectSrc: [
        'https://huggingface.co',
        'https://cdn-lfs.hf.co',
        'https://cdn-lfs-us-1.hf.co',
        'https://cdn-lfs-eu-1.hf.co',
        'https://cas-bridge.xethub.hf.co',
        'https://transfer.xethub.hf.co',
        'https://us.aws.cdn.hf.co',
        'https://eu.aws.cdn.hf.co',
        'https://ap.aws.cdn.hf.co',
        'https://cdn.jsdelivr.net',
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
    id: 'google-calendar-client',
    forbiddenStaticImportPattern:
      /^\s*import\s+(?!type\b)[\s\S]*?from\s+['"][^'"]*googleCalendarClient(?:\.ts)?['"]/gm,
    allowedImporterFiles: [],
    expectedLazyChunkPrefix: 'googleCalendarClient-',
    remediationHint:
      'Import pure types/helpers from `src/utils/googleCalendarSync.ts` and load `googleCalendarClient` lazily on user action via `createLazyModuleLoader(() => import("../../utils/googleCalendarClient"))`.',
  },
  {
    id: 'webgpu-llm-client',
    forbiddenStaticImportPattern:
      /^\s*import\s+(?!type\b)[^;]*?from\s+['"][^'"]*webGpuLlmClient(?:\.ts)?['"]/gm,
    allowedImporterFiles: [],
    expectedLazyChunkPrefix: 'webGpuLlmClient-',
    remediationHint:
      'Load `webGpuLlmClient` lazily on user action via `createLazyModuleLoader(() => import("../../utils/ai/webGpuLlmClient"))` instead of static imports in eager code.',
  },
];
