import { useCallback, useMemo, useState, type MutableRefObject } from 'react';
import { evaluateStrictLockInNavigation } from '../../utils/studyPlannerEngine';
import type { StrictLockInAction } from '../../utils/planner/plannerLockInRules';
import type {
  LockInGuardViolation,
  PlannerNotification,
  PlannerState,
} from '../../types/workbench';
import type { PushNotificationParams } from './usePlannerNotifications';

interface UseStrictLockInParams {
  stateRef: MutableRefObject<PlannerState>;
  pushNotification: (params: PushNotificationParams) => PlannerNotification;
}

export function useStrictLockIn({ stateRef, pushNotification }: UseStrictLockInParams) {
  const [lockInViolation, setLockInViolation] = useState<LockInGuardViolation | null>(null);

  const checkStrictLockIn = useCallback(
    (action: StrictLockInAction): boolean => {
      const violation = evaluateStrictLockInNavigation({
        enforcementMode: stateRef.current.config.enforcementMode,
        timer: stateRef.current.timer,
        action,
      });
      if (!violation) return true;

      setLockInViolation(violation);
      pushNotification({
        category: 'lockin',
        severity: 'urgent',
        title: `Strict Lock-In blocked switch to ${violation.attemptedTarget}`,
        message: violation.reason,
        action: {
          label: 'Return to Focus',
          kind: 'return-to-focus',
          lessonId: violation.activeLessonId,
        },
      });
      return false;
    },
    [pushNotification, stateRef]
  );

  const dismissLockInViolation = useCallback(() => {
    setLockInViolation(null);
  }, []);

  return useMemo(
    () => ({
      lockInViolation,
      checkStrictLockIn,
      dismissLockInViolation,
    }),
    [lockInViolation, checkStrictLockIn, dismissLockInViolation]
  );
}
