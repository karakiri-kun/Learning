import type { MathProblem } from '../../types/course.ts';

/**
 * Phase 3 Cross-Course Diagram & Architecture Labs:
 * - Interactive Bayes Event-Tree Builder (`prob-m1-p4`)
 * - 4-State Augmented Markov Chain Graph (`prob-m10-p6`)
 * - FreeRTOS Priority, Timing & Mutex Architecture Designer (`mp-m8-p4`)
 */
export const PROB_M1_BAYES_TREE_DESIGN: MathProblem = {
  id: 'prob-m1-p4',
  moduleId: 'prob-m1',
  stepNumber: 4,
  title: 'Diagram Lab: 2-Stage Bayes Medical-Test Event Tree',
  category: 'case-study',
  caseStudyTitle: 'Constructing Priors, Likelihoods & Posterior Leaves',
  prompt:
    'A rare condition affects 1% of people (P(D) = 0.01). A screening test has 99% sensitivity (P(+ | D) = 0.99) and 5% false-positive rate (P(+ | D^c) = 0.05). Build the 2-stage probability tree by setting Stage-1 priors, Stage-2 positive likelihoods, and selecting the conditioned numerator leaf for P(D | +).',
  givenBullets: [
    'Sibling branches out of every node must sum to 1 (P(D) + P(D^c) = 1)',
    'Total positive probability: P(+) = P(D)·P(+|D) + P(D^c)·P(+|D^c)',
    'Posterior P(D | +) = P(D ∩ +) / P(+) ≈ 16.67% (why rare-disease positives are mostly false alarms!)',
  ],
  formulaHint: 'Verify P(D) + P(D^c) = 1, set P(+|D) = 0.99 and P(+|D^c) = 0.05, then condition on leaf D ∩ +.',
  inputLabel: 'Build the 2-stage Bayes probability tree',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'pD',
        kind: 'number',
        label: 'Stage 1 Prior P(D)',
        min: 0.01,
        max: 0.5,
        step: 0.01,
        defaultValue: 0.1,
      },
      {
        id: 'pNotD',
        kind: 'number',
        label: 'Stage 1 Complement P(D^c)',
        min: 0.5,
        max: 0.99,
        step: 0.01,
        defaultValue: 0.8,
        helper: 'Must sum with P(D) to exactly 1.00.',
      },
      {
        id: 'pPosGivenD',
        kind: 'number',
        label: 'Stage 2 Sensitivity P(+ | D)',
        min: 0.5,
        max: 1.0,
        step: 0.01,
        defaultValue: 0.9,
      },
      {
        id: 'pPosGivenNotD',
        kind: 'number',
        label: 'Stage 2 False-Positive Rate P(+ | D^c)',
        min: 0.01,
        max: 0.3,
        step: 0.01,
        defaultValue: 0.1,
      },
      {
        id: 'numeratorLeaf',
        kind: 'select',
        label: 'Conditioned Numerator Leaf for P(D | +)',
        defaultValue: 'notD-pos',
        options: [
          { id: 'D-pos', label: 'True Positive Leaf: P(D ∩ +) = P(D)·P(+ | D)' },
          { id: 'notD-pos', label: 'False Positive Leaf: P(D^c ∩ +) = P(D^c)·P(+ | D^c)' },
          { id: 'D-neg', label: 'False Negative Leaf: P(D ∩ −) = P(D)·P(− | D)' },
        ],
      },
    ],
    evaluate: (values) => {
      const pD = Number(values.pD ?? 0.1);
      const pNotD = Number(values.pNotD ?? 0.8);
      const sens = Number(values.pPosGivenD ?? 0.9);
      const fpr = Number(values.pPosGivenNotD ?? 0.1);
      const leaf = String(values.numeratorLeaf ?? 'notD-pos');

      const siblingSum = pD + pNotD;
      const jointTruePos = pD * sens;
      const jointFalsePos = pNotD * fpr;
      const pPos = jointTruePos + jointFalsePos;
      const posteriorPct = pPos > 0 ? (jointTruePos / pPos) * 100 : 0;

      return {
        metrics: [
          { label: 'Stage-1 Sum P(D)+P(D^c)', value: siblingSum.toFixed(2), tone: Math.abs(siblingSum - 1) > 1e-4 ? 'warn' : 'neutral' },
          { label: 'Total Evidence P(+)', value: pPos.toFixed(4), tone: 'accent' },
          { label: 'Posterior P(D | +)', value: `${posteriorPct.toFixed(2)}%`, tone: 'accent' },
        ],
        checks: [
          {
            id: 'sibling-sum',
            label: 'Stage-1 sibling branches sum to 1 (P(D) + P(D^c) = 1)',
            passed: Math.abs(siblingSum - 1) <= 0.001,
            detail: `${pD.toFixed(2)} + ${pNotD.toFixed(2)} = ${siblingSum.toFixed(2)}`,
            hint: 'Set P(D) = 0.01 and P(D^c) = 0.99 so Stage-1 probabilities sum to 1.',
          },
          {
            id: 'priors',
            label: 'Matches 1% base-rate prior (P(D) = 0.01, P(D^c) = 0.99)',
            passed: Math.abs(pD - 0.01) <= 0.001 && Math.abs(pNotD - 0.99) <= 0.001,
            detail: `P(D)=${pD.toFixed(2)}, P(D^c)=${pNotD.toFixed(2)}`,
            hint: 'Use the 1% prevalence given in the problem: P(D) = 0.01.',
          },
          {
            id: 'likelihoods',
            label: 'Stage-2 test likelihoods match P(+|D) = 0.99 and P(+|D^c) = 0.05',
            passed: Math.abs(sens - 0.99) <= 0.001 && Math.abs(fpr - 0.05) <= 0.001,
            detail: `sens=${sens.toFixed(2)}, fpr=${fpr.toFixed(2)}`,
            hint: 'Set Sensitivity P(+|D) = 0.99 and False-Positive Rate P(+|D^c) = 0.05.',
          },
          {
            id: 'numerator-leaf',
            label: 'Selects True Positive leaf P(D ∩ +) for Bayes numerator',
            passed: leaf === 'D-pos',
            detail: leaf === 'D-pos' ? 'P(D ∩ +) / P(+) = 16.67%' : 'Wrong leaf',
            hint: 'P(D | +) divides the True Positive leaf P(D ∩ +) by total positive evidence P(+).',
          },
        ],
        summary: `P(D|+) = ${jointTruePos.toFixed(4)} / ${pPos.toFixed(4)} = ${posteriorPct.toFixed(2)}%`,
      };
    },
    canonicalSolution: {
      pD: 0.01,
      pNotD: 0.99,
      pPosGivenD: 0.99,
      pPosGivenNotD: 0.05,
      numeratorLeaf: 'D-pos',
    },
    canonicalFlawedAttempt: {
      pD: 0.1,
      pNotD: 0.8,
      pPosGivenD: 0.9,
      pPosGivenNotD: 0.1,
      numeratorLeaf: 'notD-pos',
    },
    canonicalDisplay: 'P(D)=0.01, P(D^c)=0.99, P(+|D)=0.99, P(+|D^c)=0.05, leaf D∩+ → P(D|+)=16.67%',
  },
  derivationSteps: [
    'Stage 1 splits the population into P(D) = 0.01 and P(D^c) = 0.99 (sum = 1).',
    'Stage 2 multiplies along each branch: P(D ∩ +) = 0.01 × 0.99 = 0.0099 and P(D^c ∩ +) = 0.99 × 0.05 = 0.0495.',
    'Total positive rate P(+) = 0.0099 + 0.0495 = 0.0594 ⇒ P(D | +) = 0.0099 / 0.0594 = 16.67%.',
  ],
  takeaway: 'Drawing the 2-stage probability tree makes base-rate neglect impossible: you literally see 0.0495 false positives dwarfing 0.0099 true positives.',
};

export const PROB_M10_AUGMENTED_MARKOV_FLOWCHART: MathProblem = {
  id: 'prob-m10-p6',
  moduleId: 'prob-m10',
  stepNumber: 6,
  title: 'Markov Graph Lab: 4-State Augmented Chain V_n = (Y_{n−1}, Y_n)',
  category: 'case-study',
  caseStudyTitle: 'Turning 2-Step Memory Into a 1-Step Markov Chain (m10-f5)',
  prompt:
    'A binary channel sum X_n = Y_{n−1} + Y_n is NOT Markov on its own, so we augment the state to the last two bits V_n = (Y_{n−1}, Y_n) ∈ {00, 01, 10, 11}. Wire the 4-state transition graph so seeing next bit Y_{n+1} ∈ {0, 1} shifts (a, b) → (b, Y_{n+1}).',
  givenBullets: [
    'Augmented states: S00=(0,0), S01=(0,1), S10=(1,0), S11=(1,1)',
    'Shift rule: from state (a, b), observing next bit c transitions to (b, c)',
    'Use the Trace Debugger to step through bit streams [1, 0, 1, 1] and [0, 1, 1, 0]',
  ],
  formulaHint: 'Drop the oldest bit a and append the new bit c: (a, b) + c → (b, c).',
  inputLabel: 'Wire the 4-state augmented Markov transitions',
  inputPlaceholder: 'Use the Interactive FSM Builder',
  answerSpec: {
    kind: 'flowchart',
    mode: 'fsm',
    initialNodeId: 's00',
    maxStates: 4,
    nodes: [
      { id: 's00', label: '(0,0)', shape: 'state', x: 95, y: 75, output: '00' },
      { id: 's01', label: '(0,1)', shape: 'state', x: 430, y: 75, output: '01' },
      { id: 's10', label: '(1,0)', shape: 'state', x: 95, y: 205, output: '10' },
      { id: 's11', label: '(1,1)', shape: 'state', x: 430, y: 205, output: '11' },
    ],
    slots: [
      { id: 's00-0', from: 's00', conditionLabel: 'Y=0', matchInput: '0', defaultTarget: 's00', locked: true },
      { id: 's00-1', from: 's00', conditionLabel: 'Y=1', matchInput: '1', defaultTarget: 's10' },
      { id: 's01-0', from: 's01', conditionLabel: 'Y=0', matchInput: '0', defaultTarget: 's00' },
      { id: 's01-1', from: 's01', conditionLabel: 'Y=1', matchInput: '1', defaultTarget: 's01' },
      { id: 's10-0', from: 's10', conditionLabel: 'Y=0', matchInput: '0', defaultTarget: 's10' },
      { id: 's10-1', from: 's10', conditionLabel: 'Y=1', matchInput: '1', defaultTarget: 's11' },
      { id: 's11-0', from: 's11', conditionLabel: 'Y=0', matchInput: '0', defaultTarget: 's00' },
      { id: 's11-1', from: 's11', conditionLabel: 'Y=1', matchInput: '1', defaultTarget: 's11', locked: true },
    ],
    testCases: [
      {
        id: 'bits-1011',
        label: 'Bit stream [1, 0, 1, 1] visits (0,1) → (1,0) → (0,1) → (1,1)',
        fsmInputs: ['1', '0', '1', '1'],
        expectedOutputs: ['01', '10', '01', '11'],
        hint: 'From (0,0) on Y=1 go to (0,1); from (0,1) on Y=0 go to (1,0); from (1,0) on Y=1 go to (0,1); from (0,1) on Y=1 go to (1,1).',
      },
      {
        id: 'bits-1100',
        label: 'Bit stream [1, 1, 0, 0] visits (0,1) → (1,1) → (1,0) → (0,0)',
        fsmInputs: ['1', '1', '0', '0'],
        expectedOutputs: ['01', '11', '10', '00'],
        hint: 'From (1,1) on Y=0 drop the leading 1 to reach (1,0); from (1,0) on Y=0 reach (0,0).',
      },
    ],
    canonicalSolution: {
      edges: {
        's00-0': 's00',
        's00-1': 's01',
        's01-0': 's10',
        's01-1': 's11',
        's10-0': 's00',
        's10-1': 's01',
        's11-0': 's10',
        's11-1': 's11',
      },
    },
    canonicalFlawedAttempt: {
      edges: {
        's00-0': 's00',
        's00-1': 's10',
        's01-0': 's00',
        's01-1': 's01',
        's10-0': 's10',
        's10-1': 's11',
        's11-0': 's00',
        's11-1': 's11',
      },
    },
    canonicalDisplay: 'Shift-register Markov graph: (a,b) + Y → (b,Y) across all 4 states',
  },
  derivationSteps: [
    'Augmenting state memory to V_n = (Y_{n−1}, Y_n) makes the next state depend ONLY on V_n and the fresh independent bit Y_{n+1}.',
    'Each state (a, b) has exactly 2 valid outgoing arrows: to (b, 0) on Y=0 and to (b, 1) on Y=1.',
    'This 4-state shift-register graph is a true 1st-order Markov chain from which X_n = a + b can be read directly.',
  ],
  takeaway: 'Any finite-memory non-Markov process becomes Markov by expanding the state vector to carry the required history.',
};

export const MP_M8_FREERTOS_ARCH_DESIGN: MathProblem = {
  id: 'mp-m8-p4',
  moduleId: 'mp-m8',
  stepNumber: 4,
  title: 'Architecture Lab: FreeRTOS Priority, Drift & Mutex Design',
  category: 'case-study',
  caseStudyTitle: 'EL3012 Real-Time Concurrency & Synchronization',
  prompt:
    'An ESP32 runs two periodic tasks sharing one UART bus: a fast Sensor Task (T₁ = 10 ms, C₁ = 2 ms) triggered by a timer ISR, and a slow Logger Task (T₂ = 50 ms, C₂ = 10 ms). Configure Rate-Monotonic priorities, drift-free scheduling, safe ISR wakeup, and shared UART protection.',
  givenBullets: [
    'CPU Utilization: U = 2/10 + 10/50 = 0.20 + 0.20 = 0.40 ≤ 0.828 (RMS schedulable)',
    'Rate-Monotonic Scheduling (RMS): shorter period T_i gets strictly higher priority',
    'Both tasks write to the same UART port, and a hardware timer ISR notifies the Sensor Task',
  ],
  formulaHint: 'Higher rate (shorter T) → higher priority; vTaskDelayUntil prevents drift; FromISR in ISRs; Mutex on shared UART.',
  inputLabel: 'Configure your FreeRTOS task architecture',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'sensorPrio',
        kind: 'number',
        label: 'Sensor Task Priority (T₁ = 10 ms)',
        min: 1,
        max: 5,
        step: 1,
        defaultValue: 1,
      },
      {
        id: 'loggerPrio',
        kind: 'number',
        label: 'Logger Task Priority (T₂ = 50 ms)',
        min: 1,
        max: 5,
        step: 1,
        defaultValue: 3,
      },
      {
        id: 'delayApi',
        kind: 'select',
        label: 'Periodic Timing API',
        defaultValue: 'vTaskDelay',
        options: [
          { id: 'vTaskDelayUntil', label: 'vTaskDelayUntil() (absolute wake time)' },
          { id: 'vTaskDelay', label: 'vTaskDelay() (relative delay — drifts)' },
        ],
      },
      {
        id: 'isrSync',
        kind: 'select',
        label: 'Timer ISR → Sensor Task Wakeup',
        defaultValue: 'xSemaphoreGive',
        options: [
          { id: 'xSemaphoreGiveFromISR', label: 'xSemaphoreGiveFromISR() (ISR-safe)' },
          { id: 'xSemaphoreGive', label: 'xSemaphoreGive() (blocking task API)' },
        ],
      },
      {
        id: 'uartGuard',
        kind: 'select',
        label: 'Shared UART Peripheral Protection',
        defaultValue: 'none',
        options: [
          { id: 'mutex', label: 'Mutex (xSemaphoreCreateMutex + Priority Inheritance)' },
          { id: 'none', label: 'No Lock (Direct Serial.print)' },
        ],
      },
    ],
    evaluate: (values) => {
      const sPrio = Number(values.sensorPrio ?? 1);
      const lPrio = Number(values.loggerPrio ?? 3);
      const delayApi = String(values.delayApi ?? 'vTaskDelay');
      const isrSync = String(values.isrSync ?? 'xSemaphoreGive');
      const uartGuard = String(values.uartGuard ?? 'none');
      const rmsOk = sPrio > lPrio;

      return {
        metrics: [
          { label: 'Total CPU Load U', value: '0.40 ≤ 0.828', tone: 'accent' },
          { label: 'Priority Order', value: `Sensor(${sPrio}) vs Logger(${lPrio})`, tone: rmsOk ? 'accent' : 'warn' },
          { label: 'Hyperperiod H', value: 'LCM(10, 50) = 50 ms', tone: 'neutral' },
        ],
        checks: [
          {
            id: 'rms-prio',
            label: 'Rate-Monotonic Priority: faster 10 ms Sensor Task outranks 50 ms Logger Task',
            passed: rmsOk,
            detail: `Sensor=${sPrio}, Logger=${lPrio}`,
            hint: 'Under RMS, shorter period T_i always gets strictly higher priority (Sensor > Logger).',
          },
          {
            id: 'no-drift',
            label: 'Uses vTaskDelayUntil() to prevent cumulative period drift',
            passed: delayApi === 'vTaskDelayUntil',
            detail: delayApi,
            hint: 'vTaskDelay() adds execution + preemption time to the period; vTaskDelayUntil() locks to an exact schedule.',
          },
          {
            id: 'isr-safe',
            label: 'Timer ISR uses ISR-safe FromISR API (xSemaphoreGiveFromISR)',
            passed: isrSync === 'xSemaphoreGiveFromISR',
            detail: isrSync,
            hint: 'Calling normal task-level semaphore APIs inside an ISR crashes FreeRTOS.',
          },
          {
            id: 'uart-mutex',
            label: 'Shared UART bus is guarded by a Mutex with priority inheritance',
            passed: uartGuard === 'mutex',
            detail: uartGuard === 'mutex' ? 'Mutex Protected' : 'Unprotected Race',
            hint: 'Without a Mutex, preemption mid-print interleaves UART bytes from both tasks.',
          },
        ],
        summary: `Prio(${sPrio}>${lPrio}), ${delayApi}, ${isrSync}, UART=${uartGuard}`,
      };
    },
    canonicalSolution: {
      sensorPrio: 3,
      loggerPrio: 1,
      delayApi: 'vTaskDelayUntil',
      isrSync: 'xSemaphoreGiveFromISR',
      uartGuard: 'mutex',
    },
    canonicalFlawedAttempt: {
      sensorPrio: 1,
      loggerPrio: 3,
      delayApi: 'vTaskDelay',
      isrSync: 'xSemaphoreGive',
      uartGuard: 'none',
    },
    canonicalDisplay: 'Sensor prio > Logger prio + vTaskDelayUntil() + xSemaphoreGiveFromISR() + UART Mutex',
  },
  derivationSteps: [
    'T₁ = 10 ms < T₂ = 50 ms ⇒ assign Sensor Task a higher FreeRTOS priority than Logger Task.',
    'Use vTaskDelayUntil() so wake times stay locked at 10 ms intervals with zero drift.',
    'Notify from the hardware timer ISR via xSemaphoreGiveFromISR(), and wrap shared UART writes with a Mutex.',
  ],
  takeaway: 'Safe RTOS architecture combines RMS priority ordering, drift-free timing, ISR-safe signaling, and Mutex ownership.',
};
