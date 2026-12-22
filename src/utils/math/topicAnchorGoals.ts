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
  'prob-m1': {
    target: '100-Person Rare Test (1%)',
    summary:
      'Mission: trace 100 people through a 1% rare disease test to see why a positive alert is still mostly false alarms.',
  },
  'la-m1': {
    target: 'v = [2, 1], w = [−1, 2]',
    summary:
      'Mission: stretch, combine, and test alignment of two 2D arrows until one dot-product number predicts their angle.',
  },
  'sns-m1': {
    target: 'y(t) = 2·x(t − 1)',
    summary:
      'Mission: delay, speed up, and amplify one pulse wave step by step without mixing up horizontal and vertical changes.',
  },
  'em-m1': {
    target: '2x + y = 5, 4x + 3y = 11',
    summary:
      'Mission: eliminate one coupled 2×2 system with legal row moves until the exact pivots and solution pop out.',
  },
  'mp-m1': {
    target: 'ESP32 Real-Time Node',
    summary:
      'Mission: map memory, dual cores, and hard deadlines onto one embedded controller loop.',
  },
  'rust-1': {
    target: 'let mut score: i32 + bool',
    summary:
      'Mission: build a locked binding, an editable counter, and a strict bool flag that pass the Rust compiler cleanly.',
  },
};

export function getTopicAnchorGoal(moduleId: string): TopicAnchorGoal | null {
  return TOPIC_ANCHOR_GOALS[moduleId] ?? null;
}
