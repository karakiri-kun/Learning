import type { CourseId } from '../../types/course.ts';
import type { LessonSpec, PlannerSkillFocus, StudyBlockKind } from '../../types/workbench.ts';

const MINUTES_PER_MINI_TASK = 12;
const MINUTES_PER_MASTERY_GATE = 18;
const MINUTES_PER_SYNTHESIS_CHECKPOINT = 20;
const SYNTHESIS_MILESTONE_LESSONS = new Set([3, 5, 8, 10, 12, 14]);
export interface UnscheduledStudyUnit {
  courseId?: CourseId;
  moduleId?: string;
  kind: StudyBlockKind;
  lessonId: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  taskIds?: string[];
  skillFocus?: PlannerSkillFocus;
}

export function buildRemainingCurriculumUnits(params: {
  lessons: readonly LessonSpec[];
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  focusBlockMinutes: number;
}): UnscheduledStudyUnit[] {
  const { lessons, completedLessons, completedTaskIds, staleTaskIds, focusBlockMinutes } = params;
  const completedLessonSet = new Set(completedLessons);
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskSet = new Set(staleTaskIds);
  const units: UnscheduledStudyUnit[] = [];
  const clampedBlock = Math.max(15, Math.min(90, focusBlockMinutes));

  for (const lesson of lessons) {
    const lessonCompleted = completedLessonSet.has(lesson.id);
    const pendingTasks = lesson.miniTasks.filter(
      (task) => staleTaskSet.has(task.id) || !completedTaskSet.has(task.id)
    );

    if (lessonCompleted && pendingTasks.length === 0) continue;

    if (pendingTasks.length > 0) {
      const taskMinutes = pendingTasks.length * MINUTES_PER_MINI_TASK;
      if (taskMinutes <= clampedBlock + 10) {
        units.push({
          kind: 'lesson-tasks',
          lessonId: lesson.id,
          title: `Lesson ${lesson.id}: ${lesson.shortLabel}`,
          subtitle: `${pendingTasks.length} rustc ${pendingTasks.length === 1 ? 'task' : 'tasks'} (${pendingTasks.map((t) => `Step ${t.stepNumber}`).join(', ')})`,
          durationMinutes: Math.max(15, taskMinutes),
          taskIds: pendingTasks.map((t) => t.id),
          skillFocus: lesson.primarySkill,
        });
      } else {
        const tasksPerChunk = Math.max(1, Math.floor(clampedBlock / MINUTES_PER_MINI_TASK));
        for (let i = 0; i < pendingTasks.length; i += tasksPerChunk) {
          const slice = pendingTasks.slice(i, i + tasksPerChunk);
          units.push({
            kind: 'lesson-tasks',
            lessonId: lesson.id,
            title: `Lesson ${lesson.id}: ${lesson.shortLabel}`,
            subtitle: `Guided steps ${slice.map((t) => `Step ${t.stepNumber}`).join(', ')}`,
            durationMinutes: Math.max(15, slice.length * MINUTES_PER_MINI_TASK),
            taskIds: slice.map((t) => t.id),
            skillFocus: lesson.primarySkill,
          });
        }
      }
    }

    if (!lessonCompleted) {
      units.push({
        kind: 'mastery-gate',
        lessonId: lesson.id,
        title: `Lesson ${lesson.id} Mastery Gate`,
        subtitle: `Predict proof + coding drill to unlock Lesson ${Math.min(lessons.length, lesson.id + 1)}`,
        durationMinutes: MINUTES_PER_MASTERY_GATE,
        skillFocus: lesson.primarySkill,
      });

      if (SYNTHESIS_MILESTONE_LESSONS.has(lesson.id)) {
        units.push({
          kind: 'synthesis-sprint',
          lessonId: lesson.id,
          title: `Lessons 1–${lesson.id} Synthesis Sprint`,
          subtitle: 'Combined timed sprint + multi-concept mastery checkpoint',
          durationMinutes: MINUTES_PER_SYNTHESIS_CHECKPOINT,
          skillFocus: lesson.primarySkill,
        });
      }
    }
  }

  return units;
}
