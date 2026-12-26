import type { MathModuleSpec } from '../../../types/course.ts';
import { MP_M5_TIMER_PRESCALER_DESIGN } from '../flagshipDesignProblems.ts';
import {
  MP_M7_DEBOUNCE_FSM_FLOWCHART,
  MP_M7_EXTENDED_FSM_BLINK,
} from '../flagshipFlowchartProblems.ts';
import { MP_M8_FREERTOS_ARCH_DESIGN } from '../flagshipCrossCourseLabs.ts';
import { MP_M5_PULSE_ARCH_FLOWCHART } from './mpFlagshipLabs.ts';

export const MP_MODULES_5_TO_8: readonly MathModuleSpec[] = [
  {
    id: 'mp-m5',
    number: 5,
    weekLabel: 'Ch. 07',
    title: 'Hardware Timers, Prescalers, Interrupts & Quadrature Encoders',
    shortTitle: 'Timers & Interrupts',
    summary:
      'Configure ESP32 80 MHz hardware timer prescalers and alarm counts, compute non-blocking PWM ON/OFF intervals, compare polling vs interrupts, and decode 4× quadrature encoders.',
    textbookRef: 'EL3012 Ch. 07 (Timer ESP32, UTS 2024 Q3 & UTS 2025 Q5–Q6)',
    bilingualTerms: [
      { en: 'Timer Prescaler (P)', id: 'Prescaler Timer (P)' },
      { en: 'Interrupt Service Routine (ISR)', id: 'Rutinitas Layanan Interupsi (ISR)' },
      { en: 'Polling vs Interrupt', id: 'Polling vs Interupsi' },
      { en: 'Quadrature Decoding (4× CPR)', id: 'Dekode Kuadratur (4× CPR)' },
    ],
    visualizerKind: 'mp-adc-timer',
    formulas: [
      {
        id: 'mp-m5-f1',
        label: 'Timer Tick Frequency & Alarm Count',
        expression: 'f_tick = f_APB / P,   N_alarm = f_tick · T_target',
        condition: 'ESP32 f_APB = 80 MHz; setting P = 80 yields 1 MHz (1 µs per tick)',
        note: 'Classic ESP32 recipe: divider = 80 → alarm value directly equals microseconds!',
      },
      {
        id: 'mp-m5-f2',
        label: 'PWM Period & Duty Cycle Timing',
        expression: 'T = 1 / f,   T_ON = D · T,   T_OFF = (1 − D) · T',
        condition: '0 ≤ D ≤ 1',
        note: 'At 100 Hz and 20% duty cycle: T = 10 ms, T_ON = 2 ms, T_OFF = 8 ms.',
      },
      {
        id: 'mp-m5-f3',
        label: 'Quadrature Encoder Counts Per Revolution',
        expression: 'CPR = 4 · PPR',
        condition: 'Counting both rising and falling edges on channels A and B',
        note: 'A 400 PPR encoder yields 1600 counts per revolution (0.225° resolution).',
      },
    ],
    problems: [
      {
        id: 'mp-m5-p1',
        moduleId: 'mp-m5',
        stepNumber: 1,
        category: 'guided',
        title: 'ESP32 Timer Alarm Count for 25 ms Interrupt',
        prompt:
          'An ESP32 hardware timer runs from the 80 MHz APB clock with prescaler P = 80. What alarm tick count N_alarm triggers an interrupt every T = 25 ms?',
        formulaHint: 'First find the timer tick frequency: f_tick = 80 MHz / 80 = 1 MHz (1 tick = 1 µs). Convert 25 ms to microseconds: 25 × 1000.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 25000,
          tolerance: 1,
          canonicalDisplay: '25,000 ticks',
          scale: 'plain',
          commonMistakes: [
            {
              value: 2000000,
              tolerance: 100,
              diagnosis: '2,000,000 forgets to divide the 80 MHz clock by prescaler P = 80 first.',
            },
          ],
        },
        derivationSteps: [
          'f_tick = 80,000,000 / 80 = 1,000,000 Hz (1 µs per tick).',
          'N_alarm = f_tick × T = 10^6 × 0.025 s = 25,000 ticks.',
        ],
        checkpoints: [
          {
            id: 'mp-m5-p1-s1',
            label: 'Prescaled tick frequency f_tick = 80 MHz / P (in MHz)',
            placeholder: 'e.g. 80/80',
            expected: 1,
            tolerance: 0.01,
            unit: 'MHz',
            hint: 'Divide 80 MHz by prescaler P = 80 to get 1 MHz (1 tick per µs).',
          },
          {
            id: 'mp-m5-p1-s2',
            label: 'Alarm tick count N_alarm = f_tick × 25 ms',
            placeholder: 'e.g. 25 * 1000',
            expected: 25000,
            tolerance: 1,
            unit: 'ticks',
            hint: 'At 1 tick/µs, 25 ms = 25 × 1000 = 25,000 ticks.',
          },
        ],
        takeaway: 'N_alarm = f_tick × T = 10^6 × 0.025 s = 25,000 ticks.',
      },
      {
        id: 'mp-m5-p2',
        moduleId: 'mp-m5',
        stepNumber: 2,
        category: 'guided',
        title: '100 Hz, 20% Duty Cycle OFF Time (UTS 2024 Q3)',
        prompt:
          'A microcontroller generates a 100 Hz digital signal with 20% duty cycle (20% ON, 80% OFF). What is the OFF duration T_OFF in milliseconds (ms)?',
        formulaHint: 'Total period T = 1 / 100 Hz = 0.01 s = 10 ms. T_OFF = (1 − 0.20) × 10 ms.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 8,
          tolerance: 0.01,
          canonicalDisplay: '8 ms',
          scale: 'plain',
          commonMistakes: [
            {
              value: 2,
              tolerance: 0.05,
              diagnosis: '2 ms is T_ON (20% of 10 ms); the question asks for T_OFF (80% of 10 ms = 8 ms).',
            },
          ],
        },
        derivationSteps: [
          'T = 1 / 100 Hz = 10 ms.',
          'T_ON = 0.20 × 10 = 2 ms; T_OFF = 0.80 × 10 = 8 ms.',
        ],
        takeaway: 'T_ON = 0.20 × 10 = 2 ms; T_OFF = 0.80 × 10 = 8 ms.',
      },
      {
        id: 'mp-m5-p3',
        moduleId: 'mp-m5',
        stepNumber: 3,
        category: 'case-study',
        title: '4× Quadrature Encoder Resolution',
        prompt:
          'A motor shaft carries a 400 PPR optical rotary encoder read with full 4× quadrature decoding (rising & falling edges on both A and B). How many counts per revolution (CPR) does the MCU measure?',
        formulaHint: 'Full quadrature decoding triggers on 4 edges per optical pulse cycle. CPR = 4 × PPR.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 1600,
          tolerance: 1,
          canonicalDisplay: '1,600 CPR',
          scale: 'plain',
        },
        derivationSteps: [
          'Channels A and B are 90° out of phase, giving 4 distinct state transitions per pulse.',
          'CPR = 4 × 400 = 1,600 counts per revolution.',
        ],
        takeaway: 'CPR = 4 × 400 = 1,600 counts per revolution.',
      },
      MP_M5_TIMER_PRESCALER_DESIGN,
      MP_M5_PULSE_ARCH_FLOWCHART,
    ],
    traps: [
      {
        id: 'mp-m5-t1',
        moduleId: 'mp-m5',
        title: 'Trap: Putting `delay()` or `Serial.print()` Inside an ISR',
        statement:
          'Why should an Interrupt Service Routine (ISR) only set a `volatile` flag or increment a counter instead of calling `delay()` or slow `Serial.print()`?',
        correctChoiceId: 'blocks-other-isrs',
        choices: [
          {
            id: 'blocks-other-isrs',
            label: 'Long/blocking ISRs starve other interrupts, cause missed events, and trigger Watchdog Timer (WDT) resets on ESP32.',
          },
          {
            id: 'isr-no-ram',
            label: 'ISRs cannot access global variables in RAM.',
          },
          {
            id: 'delay-faster',
            label: '`delay()` runs 10× faster inside an ISR.',
          },
        ],
        explanation:
          'Keep ISRs tiny (IRAM_ATTR on ESP32): record the event/flag quickly and defer heavy processing to the main loop or a FreeRTOS task.',
        examRule: 'Keep ISRs tiny (IRAM_ATTR on ESP32): record the event/flag quickly and defer heavy processing to the main loop or a FreeRTOS task.',
      },
      {
        id: 'mp-m5-t2',
        moduleId: 'mp-m5',
        title: 'Trap: Forgetting `volatile` on ISR-Shared Variables',
        statement:
          'An ISR increments `int pulseCount`, while `loop()` checks `if (pulseCount > 0)`. With compiler optimization (-O2), `loop()` never sees the update. Why?',
        correctChoiceId: 'missing-volatile',
        choices: [
          {
            id: 'missing-volatile',
            label: 'Without `volatile`, the compiler caches `pulseCount` in a CPU register and never re-reads RAM.',
          },
          {
            id: 'int-too-small',
            label: '32-bit `int` cannot be incremented inside an ISR.',
          },
          {
            id: 'loop-priority',
            label: '`loop()` runs at higher priority than hardware interrupts.',
          },
        ],
        explanation:
          'Declaring `volatile` forces the compiler to read/write the variable in memory on every access instead of caching it in a register.',
        examRule: 'Declaring `volatile` forces the compiler to read/write the variable in memory on every access instead of caching it in a register.',
      },
      {
        id: 'mp-m5-t3',
        moduleId: 'mp-m5',
        title: 'Trap: Hardware External Interrupt Execution Sequence',
        statement:
          'An external rising edge hits a GPIO pin armed with `RISING` external interrupt while `main()` and a periodic Timer run. What happens in hardware inside the CPU core?',
        correctChoiceId: 'latch-save-vector-reti',
        choices: [
          {
            id: 'latch-save-vector-reti',
            label: 'Edge detector latches the IRQ flag → CPU pauses main flow and saves PC/registers on stack → jumps via Interrupt Vector Table (IVT) to ISR → clears flag and restores main execution.',
          },
          {
            id: 'restores-setup',
            label: 'CPU resets the entire MCU and re-runs `setup()` from address 0x0000.',
          },
          {
            id: 'waits-loop-end',
            label: 'Hardware waits for the end of `loop()` before jumping to the ISR.',
          },
        ],
        explanation:
          'Hardware interrupts preempt asynchronously between instructions (even in Combined Timer + EXTI systems): save context, vector to ISR, clear the interrupt flag, and return cleanly to the exact interrupted instruction.',
        examRule: 'External interrupts save CPU context automatically, jump via the IVT to the ISR, and resume the interrupted loop seamlessly.',
      },
    ],
  },
  {
    id: 'mp-m6',
    number: 6,
    weekLabel: 'Ch. 08',
    title: 'Serial Communication: UART Framing, Throughput, SPI & I²C',
    shortTitle: 'Serial (UART/SPI/I²C)',
    summary:
      'Analyze asynchronous UART 8N1 framing (start/data/parity/stop bits), compute exact byte throughput and transmission times, and compare UART, SPI, and I²C bus trade-offs.',
    textbookRef: 'EL3012 Ch. 08 (Serial Communication, Framing & Rangkuman UAS Q2)',
    bilingualTerms: [
      { en: 'Baud Rate (bps)', id: 'Laju Baud (bps)' },
      { en: 'UART Framing (8N1)', id: 'Pembingkaian UART (8N1)' },
      { en: 'Full-Duplex vs Half-Duplex', id: 'Dupleks Penuh vs Setengah Dupleks' },
      { en: 'Open-Drain Pull-Up (I²C)', id: 'Pull-Up Open-Drain (I²C)' },
    ],
    visualizerKind: 'mp-rtos-fsm',
    formulas: [
      {
        id: 'mp-m6-f1',
        label: 'UART Frame Length & Byte Rate',
        expression: 'L_frame = 1 + N_data + N_parity + N_stop,   R_byte = Baud / L_frame',
        condition: 'Standard 8N1: 1 start + 8 data + 0 parity + 1 stop = 10 bits/byte',
        note: 'At 9600 bps 8N1, max payload rate is 960 bytes/sec (NOT 9600/8 = 1200!).',
      },
      {
        id: 'mp-m6-f2',
        label: 'Minimum Serial Transmission Time',
        expression: 'T_tx = (N_bytes · L_frame) / Baud',
        condition: 'Assumes back-to-back frames with zero inter-byte gap',
        note: 'ASCII number "100" takes 3 bytes ("1", "0", "0"), not 1 byte!',
      },
      {
        id: 'mp-m6-f3',
        label: 'Serial Bus Wire Count Comparison',
        expression: 'UART: 2 (TX/RX)  |  I²C: 2 (SDA/SCL)  |  SPI: 3 + N_slaves (MOSI/MISO/SCK + CS)',
        condition: 'All require a shared GND reference between devices',
        note: 'I²C uses 7-bit addresses on 2 wires; SPI is fastest & full-duplex but needs 1 CS pin per slave.',
      },
    ],
    problems: [
      {
        id: 'mp-m6-p1',
        moduleId: 'mp-m6',
        stepNumber: 1,
        category: 'guided',
        title: 'Minimum Time for 1000 ASCII Characters at 9600 bps (UAS Q2)',
        prompt:
          'Two microcontrollers communicate over UART at 9600 bps using 8N1 framing (1 start bit, 8 data bits, no parity, 1 stop bit). What is the minimum time (in seconds, rounded to 3 decimal places) to transmit 1000 ASCII characters?',
        formulaHint: 'Each 8N1 byte requires 1 + 8 + 1 = 10 bits on the wire. Total bits = 1000 × 10 = 10,000 bits. Divide by 9600 bps.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 1.042,
          tolerance: 0.005,
          canonicalDisplay: '1.042 s (10000 / 9600)',
          scale: 'plain',
          commonMistakes: [
            {
              value: 0.833,
              tolerance: 0.01,
              diagnosis: '0.833 s uses 8 bits/byte — you forgot the 1 start bit and 1 stop bit (10 bits/frame in 8N1)!',
            },
          ],
        },
        derivationSteps: [
          'Frame length L_frame = 1 start + 8 data + 1 stop = 10 bits/character.',
          'Total bits = 1000 × 10 = 10,000 bits.',
          'T_tx = 10,000 / 9600 ≈ 1.0417 s ≈ 1.042 s.',
        ],
        checkpoints: [
          {
            id: 'mp-m6-p1-s1',
            label: 'Bits per 8N1 UART frame (start + data + stop)',
            placeholder: 'e.g. 1 + 8 + 1',
            expected: 10,
            tolerance: 0.01,
            unit: 'bits',
            hint: '8N1 framing uses 1 start bit + 8 data bits + 0 parity + 1 stop bit = 10 bits/frame.',
          },
          {
            id: 'mp-m6-p1-s2',
            label: 'Total wire bits for 1000 ASCII characters',
            placeholder: 'e.g. 1000 * 10',
            expected: 10000,
            tolerance: 1,
            unit: 'bits',
            hint: 'Multiply 1000 characters by 10 bits/character = 10,000 bits.',
          },
          {
            id: 'mp-m6-p1-s3',
            label: 'Minimum transmission time T_tx = 10000 / 9600',
            placeholder: 'e.g. 10000/9600',
            expected: 1.042,
            tolerance: 0.005,
            unit: 's',
            hint: 'Divide 10,000 bits by 9600 bps ≈ 1.042 s.',
          },
        ],
        takeaway: 'T_tx = 10,000 / 9600 ≈ 1.0417 s ≈ 1.042 s.',
      },
      {
        id: 'mp-m6-p2',
        moduleId: 'mp-m6',
        stepNumber: 2,
        category: 'guided',
        title: 'UART Payload Throughput at 115200 bps (8E1)',
        prompt:
          'A UART link runs at 115,200 bps with 8E1 framing (1 start, 8 data, 1 even-parity, 1 stop bit). What is the maximum payload throughput in bytes per second (rounded to nearest integer)?',
        formulaHint: 'Count total bits per 8E1 frame: 1 + 8 + 1 + 1 = 11 bits. Divide 115200 by 11.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 10473,
          tolerance: 2,
          canonicalDisplay: '10,473 bytes/s',
          scale: 'plain',
          commonMistakes: [
            {
              value: 11520,
              tolerance: 5,
              diagnosis: '11,520 assumes 10 bits/frame (8N1); 8E1 adds 1 parity bit making 11 bits/frame.',
            },
          ],
        },
        derivationSteps: [
          '8E1 frame = 1 start + 8 data + 1 parity + 1 stop = 11 bits/byte.',
          'R_byte = 115,200 / 11 ≈ 10,472.7 → 10,473 bytes/s.',
        ],
        takeaway: 'R_byte = 115,200 / 11 ≈ 10,472.7 → 10,473 bytes/s.',
      },
      {
        id: 'mp-m6-p3',
        moduleId: 'mp-m6',
        stepNumber: 3,
        category: 'case-study',
        title: 'SPI Bus Pin Count for 4 Sensors',
        prompt:
          'An ESP32 connects to 4 independent SPI sensors on the same SPI bus (shared MOSI, MISO, SCK, plus individual active-low CS pins). Excluding power and ground, how many GPIO pins does the ESP32 need?',
        formulaHint: 'Shared SPI data/clock lines = 3 (MOSI, MISO, SCK). Add 1 Chip Select (CS) pin per slave device: 3 + 4.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 7,
          tolerance: 0.01,
          canonicalDisplay: '7 GPIO pins',
          scale: 'plain',
        },
        derivationSteps: [
          'Shared lines: MOSI, MISO, SCK (3 pins).',
          'Dedicated Chip Select lines: 4 pins (CS0..CS3). Total = 3 + 4 = 7 pins.',
        ],
        takeaway: 'Dedicated Chip Select lines: 4 pins (CS0..CS3). Total = 3 + 4 = 7 pins.',
      },
      {
        id: 'mp-m6-p4',
        moduleId: 'mp-m6',
        stepNumber: 4,
        category: 'case-study',
        title: 'RS-485 Differential Bus & I²C Bidirectional MOSFET Level-Shifter',
        prompt:
          'An ESP32 (3.3 V) must talk to both (1) a nearby 5 V I²C OLED over open-drain bidirectional SDA/SCL and (2) an industrial meter 120 m away in an electrically noisy factory. Which interface hardware solves both links?',
        formulaHint:
          'Bidirectional 3.3 V ↔ 5 V open-drain I²C needs a BSS138 MOSFET level shifter; 120 m noisy links use differential RS-485 (A/B + DE/RE).',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Select an option',
        answerSpec: {
          kind: 'choice',
          correctChoiceId: 'mosfet-and-rs485',
          choices: [
            {
              id: 'mosfet-and-rs485',
              label:
                'Use a BSS138 MOSFET bidirectional level shifter with pull-ups for 3.3 V ↔ 5 V I²C, and an RS-485 transceiver (differential A/B + DE/RE half-duplex) for the 120 m link.',
            },
            {
              id: 'resistor-div-and-spi',
              label:
                'Use plain 10 kΩ resistor dividers for bidirectional I²C and run raw 3.3 V SPI over 120 m cables.',
            },
            {
              id: 'diode-and-ttl-uart',
              label:
                'Run direct 5 V I²C into ESP32 pins and stretch single-ended 3.3 V UART TX/RX over 120 m.',
            },
            {
              id: 'i2c-120m',
              label:
                'Extend bare I²C SDA/SCL 120 m without transceivers and use SPI for 2-wire OLED control.',
            },
          ],
        },
        derivationSteps: [
          'Because I²C SDA is bidirectional open-drain, a simple voltage divider blocks low-to-high return or loads pull-ups; a BSS138 N-MOSFET stage conducts in both directions while keeping pull-ups isolated at 3.3 V and 5 V.',
          'RS-485 transmits inverted voltage pairs (`V_A − V_B`) over twisted pair using a half-duplex UART transceiver (`DE`/`RE` direction pins), canceling common-mode factory noise across hundreds of meters.',
        ],
        takeaway: 'Pair I²C 3.3 V ↔ 5 V with a bidirectional MOSFET level shifter, and long noisy links with differential half-duplex RS-485.',
      },
    ],
    traps: [
      {
        id: 'mp-m6-t1',
        moduleId: 'mp-m6',
        title: 'Trap: Connecting TX-to-TX Instead of Crossing TX-to-RX',
        statement:
          'Two ESP32 boards are wired directly over UART: TX1 → TX2 and RX1 → RX2 with common GND. Why is zero data received?',
        correctChoiceId: 'cross-tx-rx',
        choices: [
          {
            id: 'cross-tx-rx',
            label: 'UART requires crossing TX1 → RX2 and RX1 → TX2 so each transmitter feeds the other’s receiver.',
          },
          {
            id: 'need-clock',
            label: 'UART requires a third SCK clock wire to function.',
          },
          {
            id: 'baud-too-high',
            label: '9600 bps only works over I²C.',
          },
        ],
        explanation:
          'UART is asynchronous point-to-point: Transmitter (TX) must connect to Receiver (RX) on the peer, plus a shared GND.',
        examRule: 'UART is asynchronous point-to-point: Transmitter (TX) must connect to Receiver (RX) on the peer, plus a shared GND.',
      },
      {
        id: 'mp-m6-t2',
        moduleId: 'mp-m6',
        title: 'Trap: Sending "100" as ASCII vs Binary Byte',
        statement:
          'How many UART frames are transmitted when an MCU sends the integer 100 using `Serial.print(100)` (ASCII text) vs `Serial.write(100)` (raw binary)?',
        correctChoiceId: '3-vs-1',
        choices: [
          { id: '3-vs-1', label: '3 frames for ASCII ("1", "0", "0") vs 1 frame for raw binary (0x64).' },
          { id: 'both-1', label: 'Both send exactly 1 frame because 100 < 255.' },
          { id: '1-vs-3', label: '1 frame for ASCII vs 3 frames for binary.' },
        ],
        explanation:
          'ASCII encodes each decimal digit as its own 1-byte character (0x31, 0x30, 0x30 = 3 bytes), whereas raw binary sends 100 = 0x64 in a single byte.',
        examRule: 'ASCII encodes each decimal digit as its own 1-byte character (0x31, 0x30, 0x30 = 3 bytes), whereas raw binary sends 100 = 0x64 in a single byte.',
      },
      {
        id: 'mp-m6-t3',
        moduleId: 'mp-m6',
        title: 'Trap: Breaking Bidirectional I²C with a Resistive Voltage Divider',
        statement:
          'Why does a one-way resistive voltage divider between a 5 V I²C slave and a 3.3 V ESP32 break I²C communication, whereas UART RX can use one safely?',
        correctChoiceId: 'i2c-bidirectional',
        choices: [
          {
            id: 'i2c-bidirectional',
            label: 'UART RX is unidirectional, whereas I²C SDA (and clock-stretched SCL) is bidirectional open-drain — a divider prevents bidirectional pulled-LOW/HIGH transitions across both pull-up rails.',
          },
          {
            id: 'i2c-uses-ac',
            label: 'I²C runs on negative AC voltages that burn resistors.',
          },
          {
            id: 'spi-only-3v3',
            label: 'I²C cannot transmit below 1 MHz through resistors.',
          },
        ],
        explanation:
          'Because both master and slave pull SDA LOW and release it to pull-ups, a MOSFET bidirectional level shifter isolates the 3.3 V and 5 V pull-up domains cleanly.',
        examRule: 'Use a bidirectional MOSFET level shifter (never a one-way resistor divider) for mixed-voltage I²C buses.',
      },
    ],
  },
  {
    id: 'mp-m7',
    number: 7,
    weekLabel: 'Ch. 10 & 13',
    title: 'Digital Filters (Bilinear Transform) & Finite State Machines (FSM)',
    shortTitle: 'Bilinear DSP & FSM',
    summary:
      'Discretize analog Laplace filters into microcontroller C difference equations via the Bilinear Transform, enforce anti-aliasing bounds, and replace blocking delays with non-blocking FSMs.',
    textbookRef: 'EL3012 Ch. 10 (Bilinear Digital Filter) & Ch. 13 (FSM & Extended FSM)',
    bilingualTerms: [
      { en: 'Bilinear Transform', id: 'Transformasi Bilinear' },
      { en: 'Difference Equation', id: 'Persamaan Beda (Difference Equation)' },
      { en: 'Finite State Machine (FSM)', id: 'Mesin Keadaan Terbatas (FSM)' },
      { en: 'Switch Debouncing', id: 'Debouncing Sakelar' },
    ],
    visualizerKind: 'mp-adc-timer',
    formulas: [
      {
        id: 'mp-m7-f1',
        label: 'Bilinear Transform Substitution',
        expression: 's = (2 / T_s) · (1 − z^(−1)) / (1 + z^(−1))',
        condition: 'T_s = 1 / f_s is the sampling period; maps stable LHP s-plane inside |z| < 1',
        note: 'Substitute into H(s), rearrange for Y(z)/X(z), then replace z^(−k) with x[n−k], y[n−k].',
      },
      {
        id: 'mp-m7-f2',
        label: '1st-Order Bilinear LPF Coefficients',
        expression: 'H(s) = ω_c / (s + ω_c)  ⇒  y[n] = b_0(x[n] + x[n−1]) − a_1 y[n−1]',
        condition: 'α = ω_c T_s / 2,  b_0 = α / (1 + α),  a_1 = (α − 1) / (1 + α)',
        note: 'Verify DC gain: at x[n] = x[n−1] = 1, y_ss = 2·b_0 / (1 + a_1) = 1!',
      },
      {
        id: 'mp-m7-f3',
        label: 'Anti-Aliasing Sampling Requirement',
        expression: 'f_s > 2 · f_max',
        condition: 'Analog anti-aliasing LPF must attenuate signals above f_s / 2 before ADC',
        note: 'Practice rule: pick f_s ≥ 5× to 10× f_c for clean digital filter response.',
      },
    ],
    problems: [
      {
        id: 'mp-m7-p1',
        moduleId: 'mp-m7',
        stepNumber: 1,
        category: 'guided',
        title: '1st-Order Bilinear LPF Coefficient b₀',
        prompt:
          'An analog 1st-order low-pass filter H(s) = ω_c / (s + ω_c) with ω_c = 100 rad/s is discretized via the Bilinear Transform at sampling period T_s = 0.01 s (f_s = 100 Hz). Using α = ω_c T_s / 2, compute b_0 = α / (1 + α) (rounded to 3 decimal places).',
        formulaHint: 'First compute α = (100 × 0.01) / 2 = 0.5. Then b_0 = 0.5 / (1 + 0.5) = 1/3.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 0.333,
          tolerance: 0.005,
          canonicalDisplay: '1/3 ≈ 0.333',
          scale: 'plain',
          commonMistakes: [
            {
              value: 0.5,
              tolerance: 0.01,
              diagnosis: '0.5 is α = ω_c T_s / 2 — divide by (1 + α) = 1.5 to get b_0 = 1/3.',
            },
          ],
        },
        derivationSteps: [
          'α = ω_c T_s / 2 = (100 × 0.01) / 2 = 0.5.',
          'b_0 = α / (1 + α) = 0.5 / 1.5 = 1/3 ≈ 0.333.',
          'Feedback term a_1 = (0.5 − 1) / 1.5 = −1/3, so y[n] = (1/3)(x[n] + x[n−1] + y[n−1]).',
        ],
        takeaway: 'Feedback term a_1 = (0.5 − 1) / 1.5 = −1/3, so y[n] = (1/3)(x[n] + x[n−1] + y[n−1]).',
      },
      {
        id: 'mp-m7-p2',
        moduleId: 'mp-m7',
        stepNumber: 2,
        category: 'guided',
        title: 'Nyquist Anti-Aliasing Cutoff Bound (Hz)',
        prompt:
          'An ESP32 real-time DSP loop samples an audio/sensor channel at f_s = 8000 Hz. What is the maximum signal frequency (Nyquist frequency, in Hz) that can be represented without aliasing?',
        formulaHint: 'Nyquist frequency = f_s / 2. Divide 8000 Hz by 2.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 4000,
          tolerance: 1,
          canonicalDisplay: '4,000 Hz (4 kHz)',
          scale: 'plain',
        },
        derivationSteps: [
          'f_Nyquist = f_s / 2 = 8000 / 2 = 4,000 Hz.',
          'An analog anti-aliasing low-pass filter must cut off below 4 kHz before the ADC.',
        ],
        takeaway: 'An analog anti-aliasing low-pass filter must cut off below 4 kHz before the ADC.',
      },
      {
        id: 'mp-m7-p3',
        moduleId: 'mp-m7',
        stepNumber: 3,
        category: 'case-study',
        title: 'Extended FSM Tick Counter for 10% Duty Cycle',
        prompt:
          'An Extended FSM blinks an LED with 10% duty cycle (100 ms ON, 900 ms OFF) driven by a 50 ms hardware timer tick. How many timer ticks must the FSM stay in the OFF state before transitioning back to ON?',
        formulaHint: 'Each timer tick advances time by 50 ms. Ticks in OFF = 900 ms / 50 ms.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 18,
          tolerance: 0.01,
          canonicalDisplay: '18 ticks',
          scale: 'plain',
          commonMistakes: [
            {
              value: 2,
              tolerance: 0.1,
              diagnosis: '2 ticks (100 ms) is the ON duration; OFF lasts 900 ms / 50 ms = 18 ticks.',
            },
          ],
        },
        derivationSteps: [
          'ON state duration = 100 ms / 50 ms = 2 ticks.',
          'OFF state duration = 900 ms / 50 ms = 18 ticks (total period = 20 ticks = 1000 ms).',
        ],
        takeaway: 'OFF state duration = 900 ms / 50 ms = 18 ticks (total period = 20 ticks = 1000 ms).',
      },
      MP_M7_DEBOUNCE_FSM_FLOWCHART,
      MP_M7_EXTENDED_FSM_BLINK,
      {
        id: 'mp-m7-p6',
        moduleId: 'mp-m7',
        stepNumber: 6,
        category: 'case-study',
        title: 'Embedded C FSM Pattern & LTI Filter Real-Time Integration (Sismik vs. PSD)',
        prompt:
          'When implementing both a Bilinear LTI filter and a non-blocking blinking FSM in C on ESP32, what separates the Signal Processing (PSD) math from the Microprocessor Systems (Sismik) engineering requirements?',
        formulaHint:
          'PSD derives coefficients from H(z); Sismik enforces real-time T_s deadlines via timer ISR + ADC/DAC conditioning + enum/switch FSM state updates.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Select an option',
        answerSpec: {
          kind: 'choice',
          correctChoiceId: 'sismik-rt-enum-switch',
          choices: [
            {
              id: 'sismik-rt-enum-switch',
              label:
                'PSD derives the difference equation coefficients; Sismik guarantees exact T_s timer ticks, ADC anti-aliasing & DAC buffering, multi-task isolation, and an `enum State` + `switch(state)` C FSM.',
            },
            {
              id: 'use-delay-in-switch',
              label:
                'Sismik replaces timer interrupts with blocking `delay(T_ON)` inside each `switch` case and ignores analog front-ends.',
            },
            {
              id: 'sismik-only-laplace',
              label:
                'Sismik derives symbolic Laplace transforms on paper while FreeRTOS ignores sampling jitter T_s.',
            },
            {
              id: 'skip-xprev',
              label:
                'Embedded C LTI filters skip `x_prev`/`y_prev` static state variables and compute `H(s)` inside an ISR via `Serial.print`.',
            },
          ],
        },
        derivationSteps: [
          'In the LTI filter lab, PSD handles deriving H(z) → C difference equations (`x[n], x_prev, y_prev`), while Sismik handles deterministic `T_s` timer interrupts, ADC anti-aliasing + DAC reconstruction, and isolating DSP tasks from slow comms.',
          'In C firmware, FSMs map each state node to an `enum` value updated once per timer tick inside `switch(state)` with a counter variable (`ticks++`), keeping the CPU non-blocking.',
        ],
        takeaway: 'Sismik owns deterministic `T_s` timing, analog I/O conditioning, multi-process isolation, and non-blocking `enum`/`switch` C FSMs.',
      },
    ],
    traps: [
      {
        id: 'mp-m7-t1',
        moduleId: 'mp-m7',
        title: 'Trap: Why Extended FSM Beats Plain FSM for Asymmetric Duty Cycles',
        statement:
          'To blink an LED 10% ON / 90% OFF on a 100 ms tick, why use an Extended FSM (2 states + counter) instead of a pure FSM with no variables?',
        correctChoiceId: 'state-explosion',
        choices: [
          {
            id: 'state-explosion',
            label: 'A pure FSM would need 10 separate states (ON, OFF1..OFF9), whereas an Extended FSM keeps 2 states plus 1 integer counter.',
          },
          {
            id: 'pure-fsm-cant-blink',
            label: 'Pure FSMs cannot output digital HIGH/LOW signals.',
          },
          {
            id: 'extended-uses-delay',
            label: 'Extended FSMs call `delay(900)` inside the transition.',
          },
        ],
        explanation:
          'Adding a tick counter variable prevents state explosion while keeping the entire controller non-blocking and deterministic.',
        examRule: 'Adding a tick counter variable prevents state explosion while keeping the entire controller non-blocking and deterministic.',
      },
      {
        id: 'mp-m7-t2',
        moduleId: 'mp-m7',
        title: 'Trap: Mechanical Switch Bounce in a Toggle FSM',
        statement:
          'A mechanical pushbutton toggles an LED on every rising edge, but one press randomly toggles the LED 3–5 times. What is the cause?',
        correctChoiceId: 'contact-bounce',
        choices: [
          {
            id: 'contact-bounce',
            label: 'Mechanical contact bounce creates rapid transitions over 5–20 ms; debounce with an FSM wait state or RC filter.',
          },
          {
            id: 'pullup-broken',
            label: 'Internal pull-up resistors cause high-frequency oscillation.',
          },
          {
            id: 'clock-drift',
            label: 'The ESP32 crystal clock drifts by 50% on button press.',
          },
        ],
        explanation:
          'Metal contacts physically bounce for ~5–20 ms. A debounce FSM waits for the input to stay stable across consecutive timer ticks before accepting the press.',
        examRule: 'Metal contacts physically bounce for ~5–20 ms. A debounce FSM waits for the input to stay stable across consecutive timer ticks before accepting the press.',
      },
    ],
  },
  {
    id: 'mp-m8',
    number: 8,
    weekLabel: 'Ch. 11–12',
    title: 'FreeRTOS Real-Time Scheduling, Delays & Shared-Resource Synchronization',
    shortTitle: 'FreeRTOS & Sync',
    summary:
      'Compute hyperperiods and Rate-Monotonic CPU utilization bounds, contrast vTaskDelay vs vTaskDelayUntil, and prevent race conditions & priority inversion with Mutexes and Queues.',
    textbookRef: 'EL3012 Ch. 11 (RTOS Scheduling, FreeRTOS Delay & Shared Resources)',
    bilingualTerms: [
      { en: 'Hyperperiod (LCM)', id: 'Hiperperioda (KPK)' },
      { en: 'Rate-Monotonic Scheduling (RMS)', id: 'Penjadwalan Rate-Monotonic' },
      { en: 'Mutual Exclusion (Mutex)', id: 'Eksklusi Mutual (Mutex)' },
      { en: 'Priority Inversion', id: 'Inversi Prioritas' },
    ],
    visualizerKind: 'mp-rtos-fsm',
    formulas: [
      {
        id: 'mp-m8-f1',
        label: 'Periodic Task CPU Utilization & RM Bound',
        expression: 'U = Σ_{i=1}^{n} (C_i / T_i)  ≤  n · (2^(1/n) − 1)',
        condition: 'C_i = WCET, T_i = period; RM bound: n=1→1.00, n=2→0.828, n=3→0.780, n→∞→0.693',
        note: 'EDF (Earliest Deadline First) is schedulable up to U ≤ 1.00.',
      },
      {
        id: 'mp-m8-f2',
        label: 'Hyperperiod of Periodic Tasks',
        expression: 'H = LCM(T_1, T_2, ..., T_n)',
        condition: 'If a schedule meets all deadlines over 1 hyperperiod, it repeats safely forever',
        note: 'Example: periods 4 ms, 6 ms, 10 ms → H = LCM(4, 6, 10) = 60 ms.',
      },
      {
        id: 'mp-m8-f3',
        label: 'FreeRTOS Tick Conversion',
        expression: 'Ticks = pdMS_TO_TICKS(ms) = ms / portTICK_PERIOD_MS',
        condition: 'Default ESP32 Arduino FreeRTOS tick = 1 ms (configTICK_RATE_HZ = 1000)',
        note: 'Use vTaskDelayUntil() for drift-free periodic sampling; vTaskDelay() delays relative to call time.',
      },
    ],
    problems: [
      {
        id: 'mp-m8-p1',
        moduleId: 'mp-m8',
        stepNumber: 1,
        category: 'guided',
        title: 'Periodic Task System CPU Utilization',
        prompt:
          'A FreeRTOS system runs two periodic tasks on one core: Task A has WCET C_1 = 2 ms and period T_1 = 10 ms; Task B has WCET C_2 = 6 ms and period T_2 = 20 ms. Compute the total CPU utilization U (as a decimal, e.g. 0.50).',
        formulaHint: 'U = C_1/T_1 + C_2/T_2. 2/10 + 6/20 = 0.2 + 0.3.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 0.5,
          tolerance: 0.005,
          canonicalDisplay: '0.50 (50% ≤ 82.8% RM bound → schedulable)',
          scale: 'probability',
          commonMistakes: [
            {
              value: 0.8,
              tolerance: 0.01,
              diagnosis: 'Check 6/20 = 0.30, not 0.60; total U = 0.20 + 0.30 = 0.50.',
            },
          ],
        },
        derivationSteps: [
          'U_1 = 2 / 10 = 0.20; U_2 = 6 / 20 = 0.30.',
          'Total U = 0.20 + 0.30 = 0.50 (50%). Since 0.50 ≤ 2(√2 − 1) ≈ 0.828, RMS guarantees schedulability.',
        ],
        takeaway: 'Total U = 0.20 + 0.30 = 0.50 (50%). Since 0.50 ≤ 2(√2 − 1) ≈ 0.828, RMS guarantees schedulability.',
      },
      {
        id: 'mp-m8-p2',
        moduleId: 'mp-m8',
        stepNumber: 2,
        category: 'guided',
        title: 'Hyperperiod of Three Periodic Tasks (ms)',
        prompt:
          'Three periodic sensor/control tasks have periods T_1 = 4 ms, T_2 = 6 ms, and T_3 = 10 ms. What is the hyperperiod H (in ms) of this task system?',
        formulaHint: 'Hyperperiod H = LCM(T_1, T_2, T_3). LCM(4, 6) = 12; now find LCM(12, 10).',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 60,
          tolerance: 0.01,
          canonicalDisplay: '60 ms',
          scale: 'plain',
          commonMistakes: [
            {
              value: 240,
              tolerance: 1,
              diagnosis: '240 = 4 × 6 × 10 is the product, not the Least Common Multiple (LCM = 60 ms).',
            },
          ],
        },
        derivationSteps: [
          'Prime factors: 4 = 2², 6 = 2·3, 10 = 2·5.',
          'H = LCM(4, 6, 10) = 2² × 3 × 5 = 60 ms.',
        ],
        takeaway: 'H = LCM(4, 6, 10) = 2² × 3 × 5 = 60 ms.',
      },
      {
        id: 'mp-m8-p3',
        moduleId: 'mp-m8',
        stepNumber: 3,
        category: 'case-study',
        title: 'Preventing Garbled Serial Output Between Two Tasks',
        prompt:
          'Task A prints "Hello World" and Task B prints "Abort Retry Fail" to the same UART port, producing garbled output "Hello WAbort Retry Failorld". Which FreeRTOS primitive protects the shared UART and also mitigates priority inversion?',
        formulaHint: 'We need mutual exclusion with priority inheritance. Compare Mutex vs plain Binary Semaphore vs `vTaskDelay`.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'choice',
          correctChoiceId: 'mutex',
          choices: [
            { id: 'mutex', label: 'Mutex (`xSemaphoreCreateMutex`) — enforces ownership & priority inheritance.' },
            { id: 'vtaskdelay', label: '`vTaskDelay(10)` before `Serial.print()` — guarantees no preemption.' },
            { id: 'higher-baud', label: 'Raise UART baud rate to 115200 bps so tasks never overlap.' },
            { id: 'nop-loop', label: 'Add a `for()` busy-wait loop inside Task A.' },
          ],
        },
        derivationSteps: [
          'Preemption mid-print causes race-condition interleaving on the shared UART peripheral.',
          'Wrapping the critical section with a FreeRTOS Mutex ensures only one task owns the UART at a time and automatically boosts the holder’s priority if a higher-priority task blocks on it.',
        ],
        takeaway: 'Wrapping the critical section with a FreeRTOS Mutex ensures only one task owns the UART at a time and automatically boosts the holder’s priority if a higher-priority task blocks on it.',
      },
      MP_M8_FREERTOS_ARCH_DESIGN,
    ],
    traps: [
      {
        id: 'mp-m8-t1',
        moduleId: 'mp-m8',
        title: 'Trap: `vTaskDelay()` Drift vs `vTaskDelayUntil()`',
        statement:
          'A control task takes 3 ms to compute and calls `vTaskDelay(pdMS_TO_TICKS(10))`. What is its actual execution period?',
        correctChoiceId: '13ms-drift',
        choices: [
          {
            id: '13ms-drift',
            label: '13 ms (3 ms work + 10 ms relative sleep) — use `vTaskDelayUntil()` for an exact 10 ms period.',
          },
          {
            id: 'exact-10ms',
            label: 'Exactly 10 ms because FreeRTOS subtracts execution time automatically.',
          },
          {
            id: '7ms',
            label: '7 ms (10 ms minus 3 ms work).',
          },
        ],
        explanation:
          '`vTaskDelay(10)` sleeps for 10 ms AFTER the work finishes (total 13 ms). `vTaskDelayUntil(&lastWakeTime, 10)` wakes at fixed absolute intervals of 10 ms.',
        examRule: '`vTaskDelay(10)` sleeps for 10 ms AFTER the work finishes (total 13 ms). `vTaskDelayUntil(&lastWakeTime, 10)` wakes at fixed absolute intervals of 10 ms.',
      },
      {
        id: 'mp-m8-t2',
        moduleId: 'mp-m8',
        title: 'Trap: Calling Blocking `xSemaphoreTake` Inside an ISR',
        statement:
          'You want a GPIO interrupt to wake a FreeRTOS task waiting on a binary semaphore. Which API must the ISR call?',
        correctChoiceId: 'from-isr',
        choices: [
          {
            id: 'from-isr',
            label: '`xSemaphoreGiveFromISR()` (non-blocking ISR-safe variant) and yield if a higher-priority task woke.',
          },
          {
            id: 'normal-give',
            label: 'Standard `xSemaphoreGive()` with `portMAX_DELAY`.',
          },
          {
            id: 'vtaskdelay-isr',
            label: '`vTaskDelay(1)` inside the ISR to let the scheduler switch tasks.',
          },
        ],
        explanation:
          'ISRs can never block! FreeRTOS requires `...FromISR()` variants inside interrupts to avoid corrupting kernel state or crashing.',
        examRule: 'ISRs can never block! FreeRTOS requires `...FromISR()` variants inside interrupts to avoid corrupting kernel state or crashing.',
      },
    ],
  },
];
