export type RustExecutionBackend = 'local-rustc' | 'rust-playground';

export interface RustRuntimeInfo {
  rustEdition: string;
  executionBackend: RustExecutionBackend;
}

export interface RustExecuteResult {
  success: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  error?: string;
  cached?: boolean;
  edition?: string;
  backend?: RustExecutionBackend;
}

export interface RustcDiagnostic {
  severity: 'error' | 'warning';
  code: string | null;
  message: string;
  line: number | null;
  column?: number | null;
  endColumn?: number | null;
  detail?: string | null;
  help?: string | null;
}

export interface TaskSpecCheck {
  label: string;
  passed: boolean;
  detail?: string;
}

export interface TaskVerificationResult {
  taskId: string;
  status: 'pass' | 'partial' | 'fail';
  message: string;
  checks: TaskSpecCheck[];
}

export interface QuickErrorCard {
  code: string;
  headline: string;
  plainEnglish: string;
  specRef: string;
  quickCheck: string;
}
