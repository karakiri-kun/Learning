import { useEffect, useMemo, useState } from 'react';
import type { MathModuleSpec } from '../../types/course';
import {
  buildFallbackMathTopicIntuition,
  getCachedMathTopicIntuition,
  loadMathTopicIntuition,
  type MathTopicIntuition,
} from '../../utils/math/mathTopicIntuitionLoader';

/**
 * Loads curated topic intuition on demand when the learner enters lab/formula/example
 * chapters, returning a synchronous fallback immediately and serving cached values
 * with zero flicker on revisits.
 */
export function useMathTopicIntuition(
  module: MathModuleSpec,
  shouldLoad: boolean
): MathTopicIntuition {
  const fallback = useMemo(() => buildFallbackMathTopicIntuition(module), [module]);
  const [loaded, setLoaded] = useState<{
    moduleId: string;
    value: MathTopicIntuition;
  } | null>(() => {
    const cached = getCachedMathTopicIntuition(module.id);
    return cached ? { moduleId: module.id, value: cached } : null;
  });

  useEffect(() => {
    if (!shouldLoad) return;
    const cached = getCachedMathTopicIntuition(module.id);
    if (cached) {
      setLoaded((prev) =>
        prev?.moduleId === module.id && prev.value === cached
          ? prev
          : { moduleId: module.id, value: cached }
      );
      return;
    }
    let cancelled = false;
    void loadMathTopicIntuition(module)
      .then((value) => {
        if (cancelled) return;
        setLoaded({ moduleId: module.id, value });
      })
      .catch(() => {
        // Fallback intuition already rendered synchronously
      });
    return () => {
      cancelled = true;
    };
  }, [module, shouldLoad]);

  if (loaded && loaded.moduleId === module.id) return loaded.value;
  return getCachedMathTopicIntuition(module.id) ?? fallback;
}
