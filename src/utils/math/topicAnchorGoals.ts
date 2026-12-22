import { TOPIC_ANCHOR_GOALS, type TopicAnchorGoal } from '../../data/courses/topicAnchorGoalsData';

export type { TopicAnchorGoal };
export { TOPIC_ANCHOR_GOALS };

export function getTopicAnchorGoal(moduleId: string): TopicAnchorGoal | null {
  return TOPIC_ANCHOR_GOALS[moduleId] ?? null;
}
