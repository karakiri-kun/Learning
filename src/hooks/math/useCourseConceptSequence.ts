import { useEffect, useMemo, useState } from 'react';
import type { ModuleConceptSequence } from '../../components/math/conceptEngine/types';
import {
  getCachedConceptSequence,
  loadCourseConceptSequences,
  resolveMathCourseIdFromModuleId,
  toConceptBridgeChapters,
} from '../../data/courses/conceptSequenceLoader';

/**
 * Loads only the active math course's concept sequences on demand, backed by
 * a synchronous in-memory cache so revisiting any module renders with zero flicker.
 */
export function useCourseConceptSequence(moduleId: string) {
  const [sequence, setSequence] = useState<ModuleConceptSequence | null>(
    () => getCachedConceptSequence(moduleId)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !getCachedConceptSequence(moduleId) && resolveMathCourseIdFromModuleId(moduleId) !== null
  );

  useEffect(() => {
    const cached = getCachedConceptSequence(moduleId);
    if (cached) {
      setSequence(cached);
      setIsLoading(false);
      return;
    }
    const courseId = resolveMathCourseIdFromModuleId(moduleId);
    if (!courseId) {
      setSequence(null);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setSequence(null);
    setIsLoading(true);
    void loadCourseConceptSequences(courseId)
      .then((byModule) => {
        if (cancelled) return;
        setSequence(byModule[moduleId] ?? null);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSequence(null);
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [moduleId]);

  const bridgeChapters = useMemo(() => toConceptBridgeChapters(sequence), [sequence]);

  return { sequence, isLoading, bridgeChapters };
}
