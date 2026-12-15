import type { MathProblem } from '../../../types/course.ts';

/**
 * Phase 5 Flagship Blueprint Labs (`mp-m3-p5`, `mp-m5-p5`, `mp-m9-p4`) covering
 * 10 V→3.3 V input conditioning, Pulse-Counter / Software Architecture flowcharts,
 * and ESP32 Wireless IoT + ULP node synthesis.
 */
export const MP_M3_INPUT_LED_INTERFACE_DESIGN: MathProblem = {
  id: 'mp-m3-p5',
  moduleId: 'mp-m3',
  stepNumber: 5,
  title: 'Design Lab: 10 V Input Divider & 4 V Series LED Interface',
  category: 'case-study',
  caseStudyTitle: 'EL3012 Blueprint I/O Voltage & Sink-Current Conditioning',
  prompt:
    'An industrial sensor outputs a 10 V digital HIGH signal that must feed an ESP32 GPIO input (V_IH ≥ 2.475 V, abs max 3.30 V). Meanwhile, you must drive a 4 V / 10 mA series LED string and switch a separate 35 mA active-low load (recall ESP32 max GPIO sink = 28 mA).',
  givenBullets: [
    '10 V divider output: V_in = 10 × R₂ / (R₁ + R₂) must stay within [2.475 V, 3.30 V] and draw ≤ 1.0 mA',
    '4 V series LED string (10 mA) exceeds ESP32 3.3 V GPIO rail even though 10 mA < 40 mA',
    '35 mA active-low sink load exceeds ESP32 28 mA max sink current',
  ],
  formulaHint:
    'Pick R₁, R₂ so 2.475 ≤ 10·R₂/(R₁+R₂) ≤ 3.30 V with R₁ + R₂ ≥ 10 kΩ; use 5 V + NPN BJT for >3.3 V LEDs and >28 mA sink loads.',
  inputLabel: 'Design the input divider and output BJT stages',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'r1Kohm',
        kind: 'number',
        label: 'Top Divider Resistor R₁ (from 10 V)',
        unit: 'kΩ',
        min: 1,
        max: 50,
        step: 1,
        defaultValue: 10,
      },
      {
        id: 'r2Kohm',
        kind: 'number',
        label: 'Bottom Divider Resistor R₂ (to GND)',
        unit: 'kΩ',
        min: 1,
        max: 50,
        step: 1,
        defaultValue: 10,
      },
      {
        id: 'ledDriver',
        kind: 'select',
        label: '4 V / 10 mA Series LED Stage',
        defaultValue: 'direct-gpio',
        options: [
          { id: 'direct-gpio', label: 'Drive LEDs directly from 3.3 V GPIO pin' },
          { id: 'npn-5v', label: 'Switch 5 V rail with NPN BJT + (5−4)/0.01 = 100 Ω collector resistor' },
        ],
      },
      {
        id: 'sinkGuard',
        kind: 'select',
        label: '35 mA Active-Low Sink Load Strategy',
        defaultValue: 'direct-35ma',
        options: [
          { id: 'direct-35ma', label: 'Sink 35 mA straight into ESP32 GPIO LOW' },
          { id: 'lowside-bjt', label: 'Buffer via external low-side NPN BJT / MOSFET (< 28 mA limit)' },
        ],
      },
    ],
    evaluate: (values) => {
      const r1 = Number(values.r1Kohm ?? 10);
      const r2 = Number(values.r2Kohm ?? 10);
      const ledDriver = String(values.ledDriver ?? 'direct-gpio');
      const sinkGuard = String(values.sinkGuard ?? 'direct-35ma');
      const totalK = Math.max(0.1, r1 + r2);
      const vIn = (10 * r2) / totalK;
      const iDivMa = 10 / totalK;
      const vOk = vIn >= 2.475 && vIn <= 3.3;
      const iOk = iDivMa <= 1.0;

      return {
        metrics: [
          { label: 'Scaled GPIO V_in', value: `${vIn.toFixed(2)} V`, tone: vOk ? 'accent' : 'warn' },
          { label: 'Divider Current', value: `${iDivMa.toFixed(2)} mA`, tone: iOk ? 'neutral' : 'warn' },
          { label: 'Sink / LED Guard', value: ledDriver === 'npn-5v' && sinkGuard === 'lowside-bjt' ? 'Protected' : 'Over-stress', tone: ledDriver === 'npn-5v' && sinkGuard === 'lowside-bjt' ? 'accent' : 'warn' },
        ],
        checks: [
          {
            id: 'vin-window',
            label: 'Scaled voltage hits safe ESP32 logic HIGH (2.475 V ≤ V_in ≤ 3.30 V)',
            passed: vOk,
            detail: `V_in = ${vIn.toFixed(2)} V`,
            hint: 'Increase R₁ relative to R₂ (e.g. R₁ = 22 kΩ, R₂ = 10 kΩ → 3.13 V) so 10 V never exceeds 3.3 V.',
          },
          {
            id: 'divider-current',
            label: 'Divider quiescent draw stays low (I_div ≤ 1.0 mA)',
            passed: iOk,
            detail: `I_div = ${iDivMa.toFixed(2)} mA`,
            hint: 'Keep R₁ + R₂ ≥ 10 kΩ so divider current is at most 1 mA.',
          },
          {
            id: 'led-5v-bjt',
            label: '4 V series LED powered from 5 V rail via NPN BJT (3.3 V GPIO cannot forward-bias 4 V)',
            passed: ledDriver === 'npn-5v',
            detail: ledDriver === 'npn-5v' ? '5 V + NPN BJT' : 'Direct 3.3 V (insufficient headroom)',
            hint: 'Even at 10 mA, a 4 V series LED string needs a 5 V supply switched by an NPN transistor.',
          },
          {
            id: 'sink-28ma',
            label: '35 mA sink buffered externally (exceeds ESP32 28 mA max sink limit)',
            passed: sinkGuard === 'lowside-bjt',
            detail: sinkGuard === 'lowside-bjt' ? 'External BJT/MOSFET' : 'Direct 35 mA > 28 mA max!',
            hint: 'ESP32 GPIOs can source 40 mA but only sink 28 mA max; offload 35 mA to a transistor.',
          },
        ],
        summary: `R₁=${r1}k, R₂=${r2}k → V_in=${vIn.toFixed(2)} V (${iDivMa.toFixed(2)} mA), LED=${ledDriver}, Sink=${sinkGuard}`,
      };
    },
    canonicalSolution: { r1Kohm: 22, r2Kohm: 10, ledDriver: 'npn-5v', sinkGuard: 'lowside-bjt' },
    canonicalFlawedAttempt: { r1Kohm: 10, r2Kohm: 10, ledDriver: 'direct-gpio', sinkGuard: 'direct-35ma' },
    canonicalDisplay: 'R₁=22 kΩ, R₂=10 kΩ (V_in=3.13 V, 0.31 mA) + 5 V NPN BJT for 4 V LED & 35 mA sink',
  },
  derivationSteps: [
    'With R₁ = 22 kΩ and R₂ = 10 kΩ, V_in = 10 × 10 / 32 = 3.125 V ∈ [2.475 V, 3.30 V] and I_div = 10 / 32 kΩ = 0.31 mA.',
    'Because the 4 V LED string exceeds 3.3 V, switch a 5 V supply with an NPN BJT (R_C = (5−4)/0.01 = 100 Ω).',
    'Because 35 mA exceeds ESP32’s 28 mA sink limit, drive it through an external low-side transistor.',
  ],
  takeaway: 'Check BOTH voltage headroom and asymmetric source (40 mA) vs. sink (28 mA) limits before wiring GPIO pins.',
};

export const MP_M5_PULSE_ARCH_FLOWCHART: MathProblem = {
  id: 'mp-m5-p5',
  moduleId: 'mp-m5',
  stepNumber: 5,
  title: 'Flowchart Lab: Pulse-Counter & Software Architecture Selector',
  category: 'case-study',
  caseStudyTitle: 'Superloop Polling vs. EXTI vs. Hardware Counter vs. RTOS',
  prompt:
    'Wire the EL3012 software architecture decision flowchart so any pulse-counting or real-time requirement routes cleanly to Superloop Polling, External Interrupt (EXTI), Hardware Timer/Counter (PCNT), or RTOS Multithread.',
  givenBullets: [
    'Multiple concurrent networking/DSP/sensor loops with mixed periods → RTOS Multithread',
    'Single counting problem with high-frequency bursts needing 0% CPU overhead → Hardware Counter (PCNT)',
    'Moderate button/sensor edges while CPU sleeps or runs other code → External Interrupt (EXTI); dedicated idle MCU → Superloop Polling',
  ],
  formulaHint:
    'Check concurrency first (RTOS), then pulse rate / zero-CPU requirement (Hardware Counter), then CPU availability (EXTI vs. Polling).',
  inputLabel: 'Wire the Pulse-Counter & Architecture Flowchart',
  inputPlaceholder: 'Use the Decision Flowchart Builder',
  answerSpec: {
    kind: 'flowchart',
    mode: 'decision',
    initialNodeId: 'q_multi',
    nodes: [
      { id: 'q_multi', label: 'Multi-task?', shape: 'decision', x: 110, y: 65, predicateKey: 'multiConcurrent' },
      { id: 'q_fast', label: 'High-freq pulse?', shape: 'decision', x: 265, y: 65, predicateKey: 'highFreqOrBurst' },
      { id: 'q_busy', label: 'CPU busy/sleep?', shape: 'decision', x: 420, y: 65, predicateKey: 'cpuBusyOrSleep' },
      { id: 'rtos', label: 'RTOS Multithread', shape: 'terminal', x: 110, y: 235, output: 'RTOS' },
      { id: 'pcnt', label: 'HW Counter (PCNT)', shape: 'terminal', x: 265, y: 235, output: 'PCNT' },
      { id: 'exti', label: 'External ISR (EXTI)', shape: 'terminal', x: 380, y: 235, output: 'EXTI' },
      { id: 'poll', label: 'GPIO Superloop', shape: 'terminal', x: 490, y: 235, output: 'Polling' },
    ],
    slots: [
      { id: 'm-y', from: 'q_multi', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'pcnt', allowedTargets: ['rtos', 'pcnt', 'exti'] },
      { id: 'm-n', from: 'q_multi', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'q_fast', locked: true },
      { id: 'f-y', from: 'q_fast', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'exti', allowedTargets: ['pcnt', 'exti', 'rtos'] },
      { id: 'f-n', from: 'q_fast', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'q_busy', locked: true },
      { id: 'b-y', from: 'q_busy', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'poll', allowedTargets: ['exti', 'poll', 'pcnt'] },
      { id: 'b-n', from: 'q_busy', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'exti', allowedTargets: ['poll', 'exti', 'rtos'] },
    ],
    testCases: [
      {
        id: 'tc-rtos',
        label: 'ESP32 runs Wi-Fi HTTP telemetry, BLE provisioning, and a 10 ms PID loop together',
        predicates: { multiConcurrent: 'yes', highFreqOrBurst: 'no', cpuBusyOrSleep: 'yes' },
        expectedTerminal: 'RTOS',
        hint: 'Multiple concurrent tasks with different periods/deadlines require RTOS Multithread.',
      },
      {
        id: 'tc-pcnt',
        label: 'Count 200 kHz encoder pulses continuously with near-zero CPU interrupt load',
        predicates: { multiConcurrent: 'no', highFreqOrBurst: 'yes', cpuBusyOrSleep: 'yes' },
        expectedTerminal: 'PCNT',
        hint: 'High-frequency pulses saturate CPU ISRs; let a hardware timer/pulse counter (PCNT) count in silicon.',
      },
      {
        id: 'tc-exti',
        label: 'Detect slow human button presses while MCU mostly sleeps or computes LTI filters',
        predicates: { multiConcurrent: 'no', highFreqOrBurst: 'no', cpuBusyOrSleep: 'yes' },
        expectedTerminal: 'EXTI',
        hint: 'External GPIO interrupts wake or preempt only on button edges.',
      },
      {
        id: 'tc-poll',
        label: 'Trivial dedicated toy MCU whose only job is counting a slow switch in while(1)',
        predicates: { multiConcurrent: 'no', highFreqOrBurst: 'no', cpuBusyOrSleep: 'no' },
        expectedTerminal: 'Polling',
        hint: 'When the MCU does nothing else and timing is non-critical, GPIO Superloop Polling is simplest.',
      },
    ],
    canonicalSolution: {
      edges: {
        'm-y': 'rtos',
        'm-n': 'q_fast',
        'f-y': 'pcnt',
        'f-n': 'q_busy',
        'b-y': 'exti',
        'b-n': 'poll',
      },
    },
    canonicalFlawedAttempt: {
      edges: {
        'm-y': 'pcnt',
        'm-n': 'q_fast',
        'f-y': 'exti',
        'f-n': 'q_busy',
        'b-y': 'poll',
        'b-n': 'exti',
      },
    },
    canonicalDisplay: 'Multi? RTOS : (High-Freq? HW Counter PCNT : (CPU Busy/Sleep? EXTI : Superloop Polling))',
  },
  derivationSteps: [
    'Multi-task concurrency (Wi-Fi + sensor control + logging) escalates to RTOS Multithread.',
    'Single-purpose high-frequency pulses bypass software ISR overhead via Hardware Timer/Counter (PCNT).',
    'Sporadic edges on a busy/sleeping MCU use External Interrupt (EXTI); trivial dedicated nodes use Superloop Polling.',
  ],
  takeaway: 'Every embedded software architecture trades CPU overhead, response latency, and complexity.',
};

export const MP_M9_IOT_WIRELESS_DESIGN: MathProblem = {
  id: 'mp-m9-p4',
  moduleId: 'mp-m9',
  stepNumber: 4,
  title: 'Design Lab: ESP32 Wireless IoT Node & Interrupt Integration',
  category: 'case-study',
  caseStudyTitle: 'EL3012 Blueprint Capstone: Sensor + ISR + Wireless + NVS',
  prompt:
    'Architect a battery-powered ESP32 IoT sensor node: users configure Wi-Fi credentials via a local captive portal, data uploads to an HTTP server, a hardware GPIO interrupt detects alarm events, user config must survive reboot, and deep sleep uses the ULP coprocessor.',
  givenBullets: [
    'Dual-Core ESP32 Xtensa LX6 can pin Wi-Fi/BT protocol stack to Core 0 and real-time sensing to Core 1',
    'ISRs must finish in microseconds (IRAM_ATTR); TCP/HTTP requests block for milliseconds',
    'ULP coprocessor inside RTC domain reads GPIO/ADC thresholds while main cores deep-sleep',
  ],
  formulaHint:
    'Use AP+STA provisioning, NVS Flash for persistent config, xQueueSendFromISR to hand off events to a network task, Core 0/1 split, and ULP deep sleep.',
  inputLabel: 'Configure your ESP32 IoT software & power architecture',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'wifiMode',
        kind: 'select',
        label: 'Wi-Fi Operating Mode',
        defaultValue: 'ap-only',
        options: [
          { id: 'ap-only', label: 'Access Point Only (AP — no router uplink)' },
          { id: 'sta-only', label: 'Station Only (STA — hardcoded SSID)' },
          { id: 'ap-sta', label: 'AP + STA (local setup portal + router HTTP upload)' },
        ],
      },
      {
        id: 'isrHandoff',
        kind: 'select',
        label: 'Interrupt-to-Wireless Integration',
        defaultValue: 'http-in-isr',
        options: [
          { id: 'http-in-isr', label: 'Call HTTP POST directly inside the GPIO ISR' },
          { id: 'queue-from-isr', label: 'Push event with xQueueSendFromISR() to a FreeRTOS Wi-Fi task' },
        ],
      },
      {
        id: 'configStorage',
        kind: 'select',
        label: 'Wi-Fi Credentials & Threshold Storage',
        defaultValue: 'sram',
        options: [
          { id: 'sram', label: 'Global C structs in SRAM only' },
          { id: 'nvs-flash', label: 'ESP32 NVS (Non-Volatile Flash) partition' },
        ],
      },
      {
        id: 'corePin',
        kind: 'select',
        label: 'Dual-Core Xtensa LX6 Partitioning',
        defaultValue: 'both-core0',
        options: [
          { id: 'both-core0', label: 'Run all time-critical DSP + Wi-Fi on Core 0 only' },
          { id: 'split-c0-c1', label: 'Core 0 runs Wi-Fi/BT stack; Core 1 runs real-time app/sensor task' },
        ],
      },
      {
        id: 'sleepPolicy',
        kind: 'select',
        label: 'Low-Power Deep-Sleep Monitoring',
        defaultValue: 'active-always',
        options: [
          { id: 'active-always', label: 'Keep both Xtensa LX6 cores at 240 MHz + Wi-Fi always ON' },
          { id: 'ulp-deep-sleep', label: 'Deep Sleep main CPUs + poll threshold via RTC ULP coprocessor' },
        ],
      },
    ],
    evaluate: (values) => {
      const wifiMode = String(values.wifiMode ?? 'ap-only');
      const isrHandoff = String(values.isrHandoff ?? 'http-in-isr');
      const configStorage = String(values.configStorage ?? 'sram');
      const corePin = String(values.corePin ?? 'both-core0');
      const sleepPolicy = String(values.sleepPolicy ?? 'active-always');
      const score =
        Number(wifiMode === 'ap-sta') +
        Number(isrHandoff === 'queue-from-isr') +
        Number(configStorage === 'nvs-flash') +
        Number(corePin === 'split-c0-c1') +
        Number(sleepPolicy === 'ulp-deep-sleep');

      return {
        metrics: [
          { label: 'Architecture Constraints', value: `${score} / 5`, tone: score === 5 ? 'accent' : 'warn' },
          { label: 'ISR Safety', value: isrHandoff === 'queue-from-isr' ? 'Non-blocking' : 'WDT Crash', tone: isrHandoff === 'queue-from-isr' ? 'accent' : 'warn' },
          { label: 'Battery Mode', value: sleepPolicy === 'ulp-deep-sleep' ? 'ULP Deep Sleep' : '~120 mA Continuous', tone: sleepPolicy === 'ulp-deep-sleep' ? 'accent' : 'warn' },
        ],
        checks: [
          {
            id: 'wifi-mode',
            label: 'Wi-Fi AP+STA supports both local provisioning portal and upstream HTTP client',
            passed: wifiMode === 'ap-sta',
            detail: wifiMode,
            hint: 'AP mode serves the setup portal; STA connects to the router for HTTP client uploads.',
          },
          {
            id: 'isr-queue',
            label: 'Interrupt defers HTTP/Wi-Fi work via xQueueSendFromISR() to a task',
            passed: isrHandoff === 'queue-from-isr',
            detail: isrHandoff,
            hint: 'Calling blocking TCP/HTTP inside an ISR crashes FreeRTOS and triggers Watchdog resets.',
          },
          {
            id: 'nvs-persist',
            label: 'User credentials persist across power loss in software-writable NVS Flash',
            passed: configStorage === 'nvs-flash',
            detail: configStorage,
            hint: 'SRAM loses user configuration on reboot; ESP32 NVS writes safely to Flash.',
          },
          {
            id: 'dual-core',
            label: 'Dual-Core split isolates Core 0 Wi-Fi/BT stack from Core 1 real-time app',
            passed: corePin === 'split-c0-c1',
            detail: corePin,
            hint: 'Separating Wi-Fi/BT bursts on Core 0 protects real-time sensor loops on Core 1.',
          },
          {
            id: 'ulp-sleep',
            label: 'ULP coprocessor monitors sensors during deep sleep to save battery',
            passed: sleepPolicy === 'ulp-deep-sleep',
            detail: sleepPolicy,
            hint: 'The RTC ULP coprocessor runs in microamps while both main LX6 cores sleep.',
          },
        ],
        summary: `Wi-Fi=${wifiMode}, ISR=${isrHandoff}, Store=${configStorage}, Cores=${corePin}, Sleep=${sleepPolicy}`,
      };
    },
    canonicalSolution: {
      wifiMode: 'ap-sta',
      isrHandoff: 'queue-from-isr',
      configStorage: 'nvs-flash',
      corePin: 'split-c0-c1',
      sleepPolicy: 'ulp-deep-sleep',
    },
    canonicalFlawedAttempt: {
      wifiMode: 'ap-only',
      isrHandoff: 'http-in-isr',
      configStorage: 'sram',
      corePin: 'both-core0',
      sleepPolicy: 'active-always',
    },
    canonicalDisplay: 'AP+STA + xQueueSendFromISR() + NVS Flash + Core 0/Core 1 Split + ULP Deep Sleep',
  },
  derivationSteps: [
    'AP+STA allows the phone to configure Wi-Fi locally while maintaining router connectivity for HTTP telemetry.',
    'An ISR signals a FreeRTOS network task via xQueueSendFromISR() so TCP/HTTP blocking never happens in interrupt context.',
    'NVS Flash persists user configuration; Core 0/1 split protects real-time timing; ULP deep sleep cuts average current.',
  ],
  takeaway: 'Never block on Wi-Fi/HTTP inside an ISR — combine xQueueSendFromISR, NVS Flash, Core 0/1 isolation, and ULP deep sleep.',
};
