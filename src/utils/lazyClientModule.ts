/**
 * Memoized On-Demand Dynamic Module Loader (`createLazyModuleLoader`).
 *
 * Standardizes lazy-loading of heavy optional client SDKs (such as `firebase/auth`
 * via `googleCalendarClient`) so:
 *  1. Zero bytes of the heavy SDK are downloaded or evaluated on initial page load.
 *  2. Concurrent callers share the same in-flight `import()` promise.
 *  3. If a transient network error fails the chunk download, the cached promise is
 *     automatically cleared so the user's next click retries cleanly.
 */

export interface LazyModuleLoader<TModule> {
  /** Dynamically imports the module once and caches the resolved namespace */
  load: () => Promise<TModule>;
  /** Returns the resolved module synchronously if already loaded, or `null` */
  peekLoaded: () => TModule | null;
  /** Resets the cached module/promise (useful for tests or forced reloads) */
  reset: () => void;
}

export function createLazyModuleLoader<TModule>(
  importer: () => Promise<TModule>
): LazyModuleLoader<TModule> {
  let resolvedModule: TModule | null = null;
  let inFlightPromise: Promise<TModule> | null = null;

  return {
    async load(): Promise<TModule> {
      if (resolvedModule) {
        return resolvedModule;
      }
      if (!inFlightPromise) {
        inFlightPromise = importer()
          .then((mod) => {
            resolvedModule = mod;
            return mod;
          })
          .catch((err) => {
            inFlightPromise = null;
            throw err;
          });
      }
      return inFlightPromise;
    },
    peekLoaded(): TModule | null {
      return resolvedModule;
    },
    reset(): void {
      resolvedModule = null;
      inFlightPromise = null;
    },
  };
}
