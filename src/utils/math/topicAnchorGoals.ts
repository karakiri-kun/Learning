export interface TopicAnchorGoal {
  readonly target: string;
  readonly summary: string;
}

const TOPIC_ANCHOR_GOALS: Readonly<Record<string, TopicAnchorGoal>> = {
  'ieee-m1': {
    target: '−6.5  &  binary16',
    summary:
      'Mission: pack −6.5 into 32 switches step by step — and see how far any 16/32/64-bit float can reach.',
  },
  'ieee-m2': {
    target: '0x3DCCCCCD (0.1)',
    summary:
      'Mission: read 32-bit floats in compact hexadecimal and see why decimal 0.1 rounds in binary.',
  },
};

export function getTopicAnchorGoal(moduleId: string): TopicAnchorGoal | null {
  return TOPIC_ANCHOR_GOALS[moduleId] ?? null;
}
