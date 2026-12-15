import type {
  DistributionBlitzItem,
  GuidedStageLessonSpec,
} from '../probability/cramLessonsData.ts';

export const MICROPROCESSOR_GUIDED_STAGE_LESSONS: Readonly<Record<string, GuidedStageLessonSpec>> = {
  'mp-cram-s1': {
    stageId: 'mp-cram-s1',
    stageNumber: 1,
    title: 'Memory Sizing & GPIO Port Registers (DDRx / PORTx / PINx)',
    visualizerKind: 'mp-gpio-register',
    intuitionPrimer: {
      coreIdea:
        'Hardware registers are just 8-bit or 32-bit rows of ON/OFF switches mapped to fixed memory addresses. Each bit index k controls pin k with weight 2^k.',
      quickLegend: [
        { symbol: 'DDRx', meaning: 'Data Direction Register: 1 = Output, 0 = Input' },
        { symbol: 'PORTx', meaning: 'Output HIGH/LOW (if Out) OR Internal Pull-Up ON/OFF (if In!)' },
        { symbol: 'PINx', meaning: 'Live physical voltage read on the external pin' },
      ],
      sandboxGuide:
        'Toggle DDR and PORT bits in the GPIO Register Lab below and watch the hex/decimal register values update live.',
    },
    predictPrompt:
      'On ATmega328, pin PC2 is an INPUT (DDRC2 = 0) with its internal pull-up enabled (PORTC2 = 1). A button shorts PC2 to GND (0 V). What is PINC bit 2?',
    predictChoices: [
      { id: 'zero', label: '0 — PINC always reads the real physical voltage (GND = 0 V)' },
      { id: 'one', label: '1 — because PORTC2 is set to 1' },
      { id: 'float', label: 'Undefined — pull-ups disable PINC' },
    ],
    correctPredictId: 'zero',
    intuitionReveal:
      'PORTC2 = 1 turns on the weak internal pull-up resistor, so the pin floats HIGH (1) when open and reads 0 on PINC when the button pulls it to GND.',
    formulaId: 'mp-m2-f1',
    formulaFallback: 'DDRx[i] = 1 → Output; DDRx[i] = 0 & PORTx[i] = 1 → Input + Pull-Up',
    decoderTokens: [
      {
        symbol: 'DDRx[i]',
        label: 'Direction Bit',
        meaning: '1 configures pin i as output; 0 configures pin i as input.',
        examTrap: 'Students often flip 1 and 0 on UTS — remember 1 looks like O(utput) driver ON, 0 = driver OFF (Input).',
      },
      {
        symbol: '(1 << k)',
        label: 'Bitmask Shift',
        meaning: 'Creates a mask with a single 1 at bit position k (decimal weight 2^k).',
        examTrap: 'Never write REG = (1 << k) when other pins are active; use |= or ESP32 W1TS/W1TC.',
      },
    ],
    fadedExample: {
      title: 'ESP32 Output Enable Mask for GPIO3 and GPIO6',
      scenario: 'Enable GPIO3 and GPIO6 simultaneously via mask = (1 << 3) | (1 << 6).',
      givenSteps: [
        '1 << 3 = 2^3 = 8',
        '1 << 6 = 2^6 = 64',
      ],
      fadedPrompt: 'Compute the decimal value of (1 << 3) | (1 << 6):',
      placeholder: 'e.g. 72',
      expected: 72,
      tolerance: 0.01,
      canonicalAnswer: '72 (0x48)',
      explanation: '8 + 64 = 72 (0b01001000 = 0x48).',
    },
  },
  'mp-cram-s2': {
    stageId: 'mp-cram-s2',
    stageNumber: 2,
    title: 'BJT Relay Drivers, LED Resistors & ADC/DAC Conversion',
    visualizerKind: 'mp-adc-timer',
    intuitionPrimer: {
      coreIdea:
        'Microcontroller pins are low-power logic signals (3.3 V, ≤ 40 mA), so heavy loads need a transistor switch + flyback diode. Meanwhile, ADCs chop continuous voltage into 2^M discrete steps of size Q = E_FSR / 2^M.',
      quickLegend: [
        { symbol: 'Q', meaning: 'Quantization step = E_FSR / 2^M (volts per LSB)' },
        { symbol: 'N_comp', meaning: 'Flash ADC comparators = 2^M − 1' },
        { symbol: 'V_out', meaning: 'Ideal N-bit DAC output = V_ref · D / 2^N' },
      ],
      sandboxGuide:
        'Slide ADC bit depth M and input voltage V_in in the ADC & Timer Lab to see how Q shrinks exponentially with each extra bit.',
    },
    predictPrompt:
      'A 5 V relay has a 70 Ω coil (I = 71.4 mA). Can an ESP32 GPIO pin (3.3 V, 40 mA max) drive this relay directly?',
    predictChoices: [
      { id: 'no-bjt', label: 'No — both voltage (5 V > 3.3 V) and current (71.4 mA > 40 mA) exceed GPIO limits; use an NPN BJT + flyback diode.' },
      { id: 'yes-direct', label: 'Yes — just add a 100 Ω resistor in series with the coil.' },
      { id: 'yes-pullup', label: 'Yes — enable internal pull-up to boost current.' },
    ],
    correctPredictId: 'no-bjt',
    intuitionReveal:
      'Always check V_load vs V_GPIO AND I_load vs I_GPIO_max! Here 71.4 mA > 40 mA, so a low-side NPN BJT switch with a reverse-biased flyback diode across the coil is required.',
    formulaId: 'mp-m4-f1',
    formulaFallback: 'Q = E_FSR / 2^M,   N_comp = 2^M − 1,   V_out = V_ref · (D / 2^N)',
    decoderTokens: [
      {
        symbol: 'E_FSR',
        label: 'Full-Scale Range',
        meaning: 'V_REFHI − V_REFLO (e.g. 3.3 V on ESP32 or 5.0 V on ATmega328).',
        examTrap: 'Watch units! Converting E_FSR to mV (3300 mV) avoids decimal-place mistakes.',
      },
      {
        symbol: '2^M − 1',
        label: 'Flash Comparators',
        meaning: 'Number of threshold comparators inside an M-bit Flash ADC.',
        examTrap: 'Do not answer 2^M — 2^M levels have 2^M − 1 boundaries between them.',
      },
    ],
    fadedExample: {
      title: '10-Bit ADC Resolution over 5.0 V',
      scenario: 'An ATmega328 10-bit ADC (M = 10) uses V_ref = 5.0 V (5000 mV).',
      givenSteps: [
        'Number of levels = 2^10 = 1024',
        'Q = 5000 mV / 1024',
      ],
      fadedPrompt: 'Compute Q in millivolts (rounded to 2 decimal places):',
      placeholder: 'e.g. 4.88',
      expected: 4.88,
      tolerance: 0.05,
      canonicalAnswer: '4.88 mV',
      explanation: '5000 / 1024 = 4.8828 mV per LSB.',
    },
  },
  'mp-cram-s3': {
    stageId: 'mp-cram-s3',
    stageNumber: 3,
    title: 'ESP32 Hardware Timers, Interrupts & UART 8N1 Framing',
    visualizerKind: 'mp-adc-timer',
    intuitionPrimer: {
      coreIdea:
        'Hardware timers count divided clock ticks in silicon so the CPU stays free. Asynchronous UART sends each byte wrapped in Start + Stop framing bits, so 8N1 costs 10 wire bits per byte.',
      quickLegend: [
        { symbol: 'P', meaning: 'Timer prescaler dividing 80 MHz APB clock' },
        { symbol: 'N_alarm', meaning: 'Ticks until timer interrupt = (f_APB / P) · T' },
        { symbol: 'L_frame', meaning: 'Total UART bits/byte = 1 + N_data + N_parity + N_stop' },
      ],
      sandboxGuide:
        'Switch the lab below to Timer Prescaler mode and test P = 80 with different target periods T.',
    },
    predictPrompt:
      'At 9600 bps with 8N1 framing, what is the maximum payload transfer rate in bytes per second?',
    predictChoices: [
      { id: '960', label: '960 bytes/sec (9600 / 10 bits per 8N1 frame)' },
      { id: '1200', label: '1200 bytes/sec (9600 / 8 data bits)' },
      { id: '9600', label: '9600 bytes/sec (1 baud = 1 byte)' },
    ],
    correctPredictId: '960',
    intuitionReveal:
      '8N1 wraps 8 data bits with 1 start bit and 1 stop bit = 10 bits per byte. Dividing 9600 bps by 10 gives 960 bytes/sec.',
    formulaId: 'mp-m5-f1',
    formulaFallback: 'f_tick = f_APB / P,  N_alarm = f_tick · T  |  T_tx = (N_bytes · L_frame) / Baud',
    decoderTokens: [
      {
        symbol: 'P = 80',
        label: 'ESP32 1 µs Prescaler',
        meaning: 'Divides 80 MHz APB clock to exactly 1 MHz (1 microsecond per tick).',
        examTrap: 'Always divide f_APB by P before multiplying by target period T!',
      },
      {
        symbol: 'L_frame = 10',
        label: '8N1 Wire Frame',
        meaning: '1 Start + 8 Data + 0 Parity + 1 Stop = 10 bits per byte.',
        examTrap: 'For 8E1 or 8O1 (with parity), L_frame increases to 11 bits/byte.',
      },
    ],
    fadedExample: {
      title: 'UART Transfer Time for 500 Bytes at 9600 bps (8N1)',
      scenario: 'Send 500 raw bytes back-to-back over 9600 bps 8N1 UART.',
      givenSteps: [
        'L_frame = 1 + 8 + 1 = 10 bits/byte',
        'Total bits = 500 × 10 = 5000 bits',
      ],
      fadedPrompt: 'Compute transfer time T_tx = 5000 / 9600 in seconds (3 decimal places):',
      placeholder: 'e.g. 0.521',
      expected: 0.521,
      tolerance: 0.005,
      canonicalAnswer: '0.521 s',
      explanation: '5000 / 9600 = 0.5208 s ≈ 0.521 s.',
    },
  },
  'mp-cram-s4': {
    stageId: 'mp-cram-s4',
    stageNumber: 4,
    title: 'Bilinear Digital Filters, Extended FSM & FreeRTOS Scheduling',
    visualizerKind: 'mp-rtos-fsm',
    intuitionPrimer: {
      coreIdea:
        'Real-time embedded software never blocks the CPU with `delay()`. Use Extended FSMs on single-loop MCUs, and FreeRTOS periodic tasks (`vTaskDelayUntil` + Mutex) when multitasking on ESP32.',
      quickLegend: [
        { symbol: 'U', meaning: 'Total CPU utilization = Σ (C_i / T_i)' },
        { symbol: 'H', meaning: 'Hyperperiod = LCM(T_1, ..., T_n)' },
        { symbol: 'α', meaning: 'Bilinear LPF parameter = ω_c T_s / 2' },
      ],
      sandboxGuide:
        'Adjust Task 1 and Task 2 execution times C and periods T below to watch U cross the Liu-Layland RM bound (82.8%) and compute the hyperperiod LCM.',
    },
    predictPrompt:
      'A FreeRTOS sensor task takes 4 ms to execute and ends with `vTaskDelay(pdMS_TO_TICKS(20))`. How often does it actually start?',
    predictChoices: [
      { id: '24ms', label: 'Every 24 ms (4 ms work + 20 ms relative delay — it drifts!)' },
      { id: '20ms', label: 'Every 20 ms exactly' },
      { id: '16ms', label: 'Every 16 ms (20 − 4)' },
    ],
    correctPredictId: '24ms',
    intuitionReveal:
      '`vTaskDelay` sleeps relative to the moment it is called, adding execution time to the period. Use `vTaskDelayUntil(&xLastWakeTime, period)` for exact periodic sampling.',
    formulaId: 'mp-m8-f1',
    formulaFallback: 'U = Σ(C_i / T_i) ≤ n(2^(1/n) − 1)  |  H = LCM(T_1, ..., T_n)',
    decoderTokens: [
      {
        symbol: 'C_i / T_i',
        label: 'Task Utilization',
        meaning: 'Fraction of CPU time consumed by periodic task i (WCET / Period).',
        examTrap: 'For n = 2 tasks, RM guaranteed bound is 0.828 (82.8%), NOT 1.00 (which is EDF).',
      },
      {
        symbol: 'Mutex',
        label: 'Mutual Exclusion Lock',
        meaning: 'Guards shared UART/LCD/globals and includes priority inheritance to prevent priority inversion.',
        examTrap: 'Never call blocking xSemaphoreTake/Give inside an ISR — use ...FromISR() APIs.',
      },
    ],
    fadedExample: {
      title: 'Two-Task FreeRTOS Utilization Check',
      scenario: 'Task 1: C_1 = 3 ms, T_1 = 10 ms. Task 2: C_2 = 5 ms, T_2 = 25 ms.',
      givenSteps: [
        'U_1 = 3 / 10 = 0.30',
        'U_2 = 5 / 25 = 0.20',
      ],
      fadedPrompt: 'Compute total CPU utilization U = U_1 + U_2 (as a decimal):',
      placeholder: 'e.g. 0.50',
      expected: 0.5,
      tolerance: 0.005,
      canonicalAnswer: '0.50 (50% ≤ 82.8% RM bound)',
      explanation: '0.30 + 0.20 = 0.50, well below the 2-task RM bound of 0.828.',
    },
  },
  'mp-cram-s5': {
    stageId: 'mp-cram-s5',
    stageNumber: 5,
    title: 'Cross-Module EL3012 UTS + UAS Synthesis',
    visualizerKind: 'mp-gpio-register',
    intuitionPrimer: {
      coreIdea:
        'When an EL3012 exam mixes hardware sizing (DDR/PORT, BJT/flyback, ADC/DAC), timing/serial (80 MHz prescaler, UART 8N1), and real-time software (Bilinear DSP, Extended FSM, FreeRTOS), identify the subsystem layer first so you pick the exact formula immediately.',
      quickLegend: [
        { symbol: 'Hardware I/O', meaning: 'DDRx/PORTx, 10 V divider, I_C > 40 mA / sink > 28 mA → BJT + flyback' },
        { symbol: 'Timing & Bus', meaning: 'f_tick = 80 MHz / P, UART 8N1 = 10 bits/byte, RS-485 & MOSFET I²C' },
        { symbol: 'Real-Time SW', meaning: 'Bilinear C FSM, FreeRTOS Mutex/RMS, Wi-Fi STA/AP & ULP sleep' },
      ],
      sandboxGuide:
        'Verify register bitmasks, ADC/timer values, or FreeRTOS utilization before starting the Timed Mock Exam.',
    },
    predictPrompt:
      'An ESP32 controls 4 SPI sensors and streams 200 bytes/sec over 9600 bps 8N1 UART. How many GPIO pins does the SPI bus need (excluding power/GND)?',
    predictChoices: [
      { id: '7-pins', label: '7 GPIO pins (MOSI, MISO, SCK + 4 dedicated CS lines)' },
      { id: '2-pins', label: '2 GPIO pins (SDA and SCL)' },
      { id: '4-pins', label: '4 GPIO pins (1 per sensor only)' },
    ],
    correctPredictId: '7-pins',
    intuitionReveal:
      'SPI shares 3 bus lines (MOSI, MISO, SCK) across all slaves plus 1 active-low Chip Select (CS) pin per slave: 3 + 4 = 7 GPIO pins.',
    formulaId: 'mp-m6-f3',
    formulaFallback: 'SPI: 3 + N_slaves  |  I²C: 2 (SDA/SCL)  |  UART: 2 (TX/RX)',
    decoderTokens: [
      {
        symbol: '3 + N_slaves',
        label: 'SPI Pin Count',
        meaning: 'Shared MOSI, MISO, SCK plus 1 CS pin per slave device.',
        examTrap: 'Do not confuse SPI (3 + N wires, fastest full-duplex) with I²C (2 wires, addressed).',
      },
    ],
    fadedExample: {
      title: '12 V H-Bridge Motor at 60% PWM Duty Cycle',
      scenario: 'A 12 V DC motor is driven via H-Bridge PWM with D = 60%.',
      givenSteps: ['D = 60% = 0.60', 'V_avg = D · V_supply = 0.60 × 12'],
      fadedPrompt: 'Compute average motor voltage V_avg (in V):',
      placeholder: 'e.g. 7.2',
      expected: 7.2,
      tolerance: 0.05,
      canonicalAnswer: '7.2 V',
      explanation: '0.60 × 12 V = 7.2 V average across the motor terminals.',
    },
  },
};

export const MICROPROCESSOR_BLITZ_ITEMS: readonly DistributionBlitzItem[] = [
  {
    id: 'mp-blitz-1',
    prompt: 'Which ATmega328 register sets pin direction (1 = Output, 0 = Input)?',
    correctModel: 'DDRx (Data Direction Register)',
    choices: ['DDRx (Data Direction Register)', 'PINx (Pin Input Register)', 'PORTx (Port Output Latch)', 'TCCR0A (Timer Control)'],
    cueWords: ['direction', '1 = Output', '0 = Input'],
    formulaId: 'mp-m2-f1',
    formulaFallback: 'DDRx[i] = 1 → Output, DDRx[i] = 0 → Input',
    why: 'DDRx configures output vs input; PORTx sets output voltage or input pull-up; PINx reads physical voltage.',
  },
  {
    id: 'mp-blitz-2',
    prompt: 'A 5 V relay coil draws 71 mA from an ESP32 (40 mA pin max). What interface circuit is mandatory?',
    correctModel: 'NPN BJT switch + flyback diode',
    choices: ['NPN BJT switch + flyback diode', 'Direct GPIO with internal pull-up', 'Series 10 kΩ resistor only', 'Capacitor across GPIO to GND'],
    cueWords: ['71 mA > 40 mA', 'relay coil'],
    formulaId: 'mp-m3-f2',
    formulaFallback: 'I_C = V_coil / R_coil, I_B ≥ I_C / h_FE',
    why: 'The BJT amplifies current (I_C = 71 mA from < 2 mA base current) and the flyback diode clamps inductive kickback.',
  },
  {
    id: 'mp-blitz-3',
    prompt: 'How many analog comparators are needed inside an M-bit Flash ADC?',
    correctModel: '2^M − 1 comparators',
    choices: ['2^M − 1 comparators', 'M comparators', '2^M comparators', '1 comparator (SAR)'],
    cueWords: ['Flash ADC', 'comparators'],
    formulaId: 'mp-m4-f2',
    formulaFallback: 'N_comp = 2^M − 1',
    why: '2^M voltage levels are separated by 2^M − 1 threshold comparators operating in parallel.',
  },
  {
    id: 'mp-blitz-4',
    prompt: 'Which ESP32 prescaler turns the 80 MHz APB clock into an exact 1 µs timer tick?',
    correctModel: 'P = 80 (f_tick = 1 MHz)',
    choices: ['P = 80 (f_tick = 1 MHz)', 'P = 8 (f_tick = 10 MHz)', 'P = 1000 (f_tick = 80 kHz)', 'P = 240 (f_tick = 333 kHz)'],
    cueWords: ['80 MHz', '1 µs tick'],
    formulaId: 'mp-m5-f1',
    formulaFallback: 'f_tick = f_APB / P = 80 MHz / 80 = 1 MHz',
    why: '80 MHz / 80 = 1 MHz, so 1 tick = 1 µs.',
  },
  {
    id: 'mp-blitz-5',
    prompt: 'An ISR increments `pulseCount` but optimized `loop()` never sees changes. What keyword is missing?',
    correctModel: 'volatile',
    choices: ['volatile', 'static', 'const', 'register'],
    cueWords: ['ISR', 'optimized', 'never sees'],
    formulaId: 'mp-m5-f1',
    formulaFallback: 'volatile int pulseCount = 0;',
    why: '`volatile` prevents the compiler from caching the variable in a CPU register across loop iterations.',
  },
  {
    id: 'mp-blitz-6',
    prompt: 'How many total bits are sent on the wire per byte in standard UART 8N1 framing?',
    correctModel: '10 bits (1 start + 8 data + 1 stop)',
    choices: ['10 bits (1 start + 8 data + 1 stop)', '8 bits (data only)', '9 bits (1 start + 8 data)', '11 bits (with parity)'],
    cueWords: ['UART', '8N1', 'wire bits'],
    formulaId: 'mp-m6-f1',
    formulaFallback: 'L_frame = 1 + 8 + 0 + 1 = 10 bits/byte',
    why: '8N1 means 8 data, No parity, 1 stop — plus the mandatory 1 start bit = 10 bits/frame.',
  },
  {
    id: 'mp-blitz-7',
    prompt: 'Which serial bus uses only 2 shared wires (SDA, SCL) with 7-bit device addresses and pull-up resistors?',
    correctModel: 'I²C (Inter-Integrated Circuit)',
    choices: ['I²C (Inter-Integrated Circuit)', 'SPI (4+ wires with CS)', 'UART (point-to-point TX/RX)', 'Parallel 8-bit bus'],
    cueWords: ['SDA/SCL', '2 wires', 'pull-up'],
    formulaId: 'mp-m6-f3',
    formulaFallback: 'I²C: 2 wires (SDA, SCL) + open-drain pull-ups',
    why: 'I²C uses open-drain SDA + SCL with external pull-ups to address many slaves on 2 wires.',
  },
  {
    id: 'mp-blitz-8',
    prompt: 'Which substitution converts an analog Laplace filter H(s) into a discrete C difference equation?',
    correctModel: 'Bilinear Transform: s = (2/T_s)(1−z⁻¹)/(1+z⁻¹)',
    choices: ['Bilinear Transform: s = (2/T_s)(1−z⁻¹)/(1+z⁻¹)', 'Euler forward: s = z/T_s', 'Ohm’s Law: V = I·R', 'Nyquist: f_s = 2·f_c'],
    cueWords: ['H(s)', 'difference equation', 'discretize'],
    formulaId: 'mp-m7-f1',
    formulaFallback: 's = (2 / T_s) · (1 − z⁻¹) / (1 + z⁻¹)',
    why: 'The Bilinear Transform maps the entire stable left-half s-plane inside the z-plane unit circle.',
  },
  {
    id: 'mp-blitz-9',
    prompt: 'Which FreeRTOS delay API guarantees an exact 10 ms sampling period with zero execution-time drift?',
    correctModel: 'vTaskDelayUntil()',
    choices: ['vTaskDelayUntil()', 'vTaskDelay()', 'delay()', 'for() NOP loop'],
    cueWords: ['exact period', 'zero drift', 'FreeRTOS'],
    formulaId: 'mp-m8-f3',
    formulaFallback: 'vTaskDelayUntil(&xLastWakeTime, pdMS_TO_TICKS(10))',
    why: 'vTaskDelayUntil() wakes at fixed absolute tick timestamps rather than sleeping relative to the end of work.',
  },
  {
    id: 'mp-blitz-10',
    prompt: 'Two FreeRTOS tasks print to the same UART and garble text. Which primitive prevents race conditions AND priority inversion?',
    correctModel: 'Mutex (xSemaphoreCreateMutex)',
    choices: ['Mutex (xSemaphoreCreateMutex)', 'vTaskDelay(1)', 'Plain global boolean flag', 'Higher UART baud rate'],
    cueWords: ['shared UART', 'garble', 'priority inversion'],
    formulaId: 'mp-m8-f1',
    formulaFallback: 'xSemaphoreTake(uartMutex, portMAX_DELAY)',
    why: 'A FreeRTOS Mutex enforces exclusive ownership and automatically applies priority inheritance.',
  },
  {
    id: 'mp-blitz-11',
    prompt: 'What is the hyperperiod of periodic tasks with periods T₁ = 4 ms, T₂ = 6 ms, and T₃ = 10 ms?',
    correctModel: '60 ms (LCM of 4, 6, 10)',
    choices: ['60 ms (LCM of 4, 6, 10)', '20 ms (sum of periods)', '240 ms (product of periods)', '2 ms (GCD of periods)'],
    cueWords: ['hyperperiod', 'periodic tasks'],
    formulaId: 'mp-m8-f2',
    formulaFallback: 'H = LCM(4, 6, 10) = 60 ms',
    why: 'The hyperperiod is the Least Common Multiple (LCM) of all task periods.',
  },
  {
    id: 'mp-blitz-12',
    prompt: 'Which memory type is non-volatile AND electrically rewritable by ESP32 firmware at runtime (NVS)?',
    correctModel: 'Flash / EEPROM',
    choices: ['Flash / EEPROM', 'SRAM (volatile)', 'DRAM (volatile)', 'Mask ROM (read-only)'],
    cueWords: ['non-volatile', 'rewritable by firmware', 'NVS'],
    formulaId: 'mp-m1-f1',
    formulaFallback: 'SRAM (volatile runtime) + Flash/EEPROM (non-volatile NVS)',
    why: 'Flash (ESP32 NVS) and EEPROM retain settings across power loss while allowing software updates.',
  },
];
