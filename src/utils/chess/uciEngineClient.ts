export interface UciEvalInfo {
  depth: number;
  cp: number; // Normalized to White's perspective
  mate: number | null; // Positive = White mates in N, Negative = Black mates in |N|
  winChancePct: number; // White's win chance [0, 100]
  pv: string[];
}

export interface UciEvalResult extends UciEvalInfo {
  bestMove: string | null;
}

export interface UciEvalOptions {
  depth?: number;
  movetimeMs?: number;
  onInfo?: (info: UciEvalInfo) => void;
}

export interface UciWorkerLike {
  postMessage(message: string): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

const MATE_CP_EQUIVALENT = 10000;

/**
 * Standard Lichess sigmoid mapping centipawns (White POV) to White win chance [0, 100].
 */
export function cpToWinChance(cp: number): number {
  if (!Number.isFinite(cp)) return 50;
  const clamped = Math.max(-MATE_CP_EQUIVALENT, Math.min(MATE_CP_EQUIVALENT, cp));
  const raw = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, Math.round(raw * 100) / 100));
}

/**
 * Extracts side to move ('w' or 'b') from a FEN string.
 */
export function fenSideToMove(fen: string): 'w' | 'b' {
  const parts = fen.trim().split(/\s+/);
  return parts[1] === 'b' ? 'b' : 'w';
}

/**
 * Parses a single UCI `info ...` line and normalizes score/mate to White's perspective.
 */
export function parseUciInfoLine(line: string, sideToMove: 'w' | 'b'): UciEvalInfo | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('info ')) return null;
  if (!trimmed.includes(' score ')) return null;

  const depthMatch = /\bdepth\s+(\d+)/.exec(trimmed);
  const depth = depthMatch ? Number.parseInt(depthMatch[1], 10) : 0;

  const cpMatch = /\bscore\s+cp\s+(-?\d+)/.exec(trimmed);
  const mateMatch = /\bscore\s+mate\s+(-?\d+)/.exec(trimmed);

  let cp = 0;
  let mate: number | null = null;
  let winChancePct = 50;
  const sign = sideToMove === 'b' ? -1 : 1;

  if (mateMatch) {
    const rawMate = Number.parseInt(mateMatch[1], 10);
    mate = rawMate * sign;
    if (mate > 0) {
      cp = MATE_CP_EQUIVALENT - Math.min(99, mate) * 10;
      winChancePct = 100;
    } else if (mate < 0) {
      cp = -MATE_CP_EQUIVALENT + Math.min(99, Math.abs(mate)) * 10;
      winChancePct = 0;
    } else {
      cp = sideToMove === 'b' ? MATE_CP_EQUIVALENT : -MATE_CP_EQUIVALENT;
      winChancePct = sideToMove === 'b' ? 100 : 0;
    }
  } else if (cpMatch) {
    cp = Number.parseInt(cpMatch[1], 10) * sign;
    winChancePct = cpToWinChance(cp);
  } else {
    return null;
  }

  const pvMatch = /\bpv\s+([a-h1-8qrbn\s]+)/i.exec(trimmed);
  const pv = pvMatch
    ? pvMatch[1]
        .trim()
        .split(/\s+/)
        .filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(m))
    : [];

  return { depth, cp, mate, winChancePct, pv };
}

/**
 * Formats a White-POV evaluation for compact display (e.g. "+1.4", "-0.3", "M3", "-M2").
 */
export function formatEvalLabel(cp: number, mate: number | null): string {
  if (mate !== null && mate !== 0) {
    return mate > 0 ? `M${mate}` : `-M${Math.abs(mate)}`;
  }
  const pawns = cp / 100;
  const abs = Math.abs(pawns);
  const text = abs >= 10 ? abs.toFixed(0) : abs.toFixed(1);
  if (Math.abs(cp) < 5) return '0.0';
  return pawns > 0 ? `+${text}` : `-${text}`;
}

export class UciEngineClient {
  private worker: UciWorkerLike | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private lineListeners = new Set<(line: string) => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private readonly workerFactory: () => UciWorkerLike;

  constructor(workerFactory?: () => UciWorkerLike) {
    this.workerFactory =
      workerFactory ?? (() => new Worker('/engines/lozza.js') as unknown as UciWorkerLike);
  }

  private ensureWorker(): UciWorkerLike {
    if (!this.worker) {
      const worker = this.workerFactory();
      worker.onmessage = (event) => {
        const text = typeof event.data === 'string' ? event.data : String(event.data ?? '');
        for (const rawLine of text.split(/\r?\n/)) {
          const line = rawLine.trim();
          if (!line) continue;
          for (const listener of this.lineListeners) {
            listener(line);
          }
        }
      };
      this.worker = worker;
    }
    return this.worker;
  }

  private waitForToken(token: string, timeoutMs = 15000): Promise<void> {
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const listener = (line: string) => {
        if (line === token || line.startsWith(`${token} `)) {
          cleanup();
          resolve();
        }
      };
      const cleanup = () => {
        this.lineListeners.delete(listener);
        if (timer) clearTimeout(timer);
      };
      this.lineListeners.add(listener);
      timer = setTimeout(() => {
        cleanup();
        reject(new Error(`UCI engine timed out waiting for "${token}"`));
      }, timeoutMs);
    });
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const worker = this.ensureWorker();
      const uciOk = this.waitForToken('uciok');
      worker.postMessage('uci');
      await uciOk;

      const readyOk = this.waitForToken('readyok');
      worker.postMessage('isready');
      await readyOk;
      this.initialized = true;
    })().catch((err) => {
      this.initPromise = null;
      throw err;
    });

    return this.initPromise;
  }

  evaluatePosition(fen: string, opts: UciEvalOptions = {}): Promise<UciEvalResult> {
    const run = async (): Promise<UciEvalResult> => {
      await this.init();
      const worker = this.ensureWorker();
      const sideToMove = fenSideToMove(fen);
      const depth = opts.depth ?? 8;
      const movetimeMs = opts.movetimeMs;

      return new Promise<UciEvalResult>((resolve, reject) => {
        let bestInfo: UciEvalInfo = {
          depth: 0,
          cp: 0,
          mate: null,
          winChancePct: 50,
          pv: [],
        };
        let timer: ReturnType<typeof setTimeout> | null = null;

        const cleanup = () => {
          this.lineListeners.delete(listener);
          if (timer) clearTimeout(timer);
        };

        const listener = (line: string) => {
          const parsed = parseUciInfoLine(line, sideToMove);
          if (parsed && parsed.depth >= bestInfo.depth) {
            bestInfo = parsed;
            opts.onInfo?.(parsed);
            return;
          }
          if (line.startsWith('bestmove')) {
            const parts = line.split(/\s+/);
            const rawBest = parts[1];
            const bestMove =
              rawBest && rawBest !== '(none)' && /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(rawBest)
                ? rawBest
                : null;
            cleanup();
            resolve({ ...bestInfo, bestMove });
          }
        };

        this.lineListeners.add(listener);
        const timeout = Math.max(10000, (movetimeMs ?? 2000) * 8);
        timer = setTimeout(() => {
          worker.postMessage('stop');
          cleanup();
          reject(new Error('UCI evaluation timed out'));
        }, timeout);

        worker.postMessage(`position fen ${fen}`);
        if (movetimeMs && depth) {
          worker.postMessage(`go depth ${depth} movetime ${movetimeMs}`);
        } else if (movetimeMs) {
          worker.postMessage(`go movetime ${movetimeMs}`);
        } else {
          worker.postMessage(`go depth ${depth}`);
        }
      });
    };

    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  stop(): void {
    this.worker?.postMessage('stop');
  }

  dispose(): void {
    this.lineListeners.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initialized = false;
    this.initPromise = null;
  }
}
