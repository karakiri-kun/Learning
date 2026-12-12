export interface ModelAttempt {
  model: string;
  useThinking: boolean;
}

export interface ModelCircuitBreakerSnapshot {
  degradedModels: string[];
  cooldownRemainingMsByModel: Record<string, number>;
  consecutiveFailureCounts: Record<string, number>;
}

/**
 * Consecutive-failure-threshold per-model circuit breaker:
 * requires `failureThreshold` consecutive transient failures (default 2) before cooling down
 * a model for `cooldownMs`, preventing a single stray network blip from downgrading all users.
 */
export class ModelCircuitBreaker {
  private readonly cooldownUntil = new Map<string, number>();
  private readonly consecutiveFailures = new Map<string, number>();
  private readonly cooldownMs: number;
  private readonly failureThreshold: number;

  constructor(cooldownMs = 60_000, failureThreshold = 2) {
    this.cooldownMs = cooldownMs;
    this.failureThreshold = Math.max(1, failureThreshold);
  }

  recordFailure(model: string, now = Date.now()): void {
    const nextCount = (this.consecutiveFailures.get(model) ?? 0) + 1;
    this.consecutiveFailures.set(model, nextCount);
    if (nextCount >= this.failureThreshold) {
      this.cooldownUntil.set(model, now + this.cooldownMs);
      this.consecutiveFailures.delete(model);
    }
  }

  recordSuccess(model: string): void {
    this.cooldownUntil.delete(model);
    this.consecutiveFailures.delete(model);
  }

  isCoolingDown(model: string, now = Date.now()): boolean {
    const until = this.cooldownUntil.get(model);
    if (!until) return false;
    if (now >= until) {
      this.cooldownUntil.delete(model);
      return false;
    }
    return true;
  }

  getSnapshot(now = Date.now()): ModelCircuitBreakerSnapshot {
    const degradedModels: string[] = [];
    const cooldownRemainingMsByModel: Record<string, number> = {};
    for (const [model, until] of this.cooldownUntil.entries()) {
      if (now >= until) {
        this.cooldownUntil.delete(model);
      } else {
        degradedModels.push(model);
        cooldownRemainingMsByModel[model] = Math.max(0, until - now);
      }
    }
    const consecutiveFailureCounts = Object.fromEntries(this.consecutiveFailures.entries());
    return { degradedModels, cooldownRemainingMsByModel, consecutiveFailureCounts };
  }

  /**
   * Orders candidate attempts so healthy models always run first, while keeping
   * cooled-down models as last-resort fallbacks in case every model is degraded.
   */
  orderAttempts(preferred: ModelAttempt[], now = Date.now()): ModelAttempt[] {
    const healthy: ModelAttempt[] = [];
    const degraded: ModelAttempt[] = [];
    for (const attempt of preferred) {
      if (this.isCoolingDown(attempt.model, now)) {
        degraded.push(attempt);
      } else {
        healthy.push(attempt);
      }
    }
    return [...healthy, ...degraded];
  }
}

export const modelCircuitBreaker = new ModelCircuitBreaker(60_000, 2);
