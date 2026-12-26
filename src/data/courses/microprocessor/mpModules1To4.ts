import type { MathModuleSpec } from '../../../types/course.ts';
import { MP_M3_RELAY_DRIVER_DESIGN } from '../flagshipDesignProblems.ts';
import { MP_M3_INPUT_LED_INTERFACE_DESIGN } from './mpFlagshipLabs.ts';

export const MP_MODULES_1_TO_4: readonly MathModuleSpec[] = [
  {
    id: 'mp-m1',
    number: 1,
    weekLabel: 'Ch. 01–02',
    title: 'Embedded Architecture, Real-Time Classes & Memory Taxonomy',
    shortTitle: 'Architecture & Memory',
    summary:
      'Distinguish microprocessors from microcontrollers (ATmega328 vs ESP32), classify Hard/Firm/Soft real-time deadlines, and size volatile vs non-volatile memory address spaces.',
    textbookRef: 'EL3012 Ch. 01–02 (Embedded Systems, Memory & ESP32 Overview)',
    bilingualTerms: [
      { en: 'Microcontroller (MCU)', id: 'Mikrokontroler' },
      { en: 'Embedded System', id: 'Sistem Tertanam' },
      { en: 'Volatile vs Non-Volatile Memory', id: 'Memori Volatil vs Non-Volatil' },
      { en: 'Hard Real-Time Deadline', id: 'Tenggat Waktu Real-Time Keras' },
    ],
    visualizerKind: 'mp-gpio-register',
    formulas: [
      {
        id: 'mp-m1-f1',
        label: 'Addressable Memory Space',
        expression: 'N_addr = 2^k  bytes',
        condition: 'k = address bus width (bits), byte-addressable',
        note: '16-bit address bus reaches 2^16 = 65,536 bytes = 64 KiB.',
      },
      {
        id: 'mp-m1-f2',
        label: 'Total Memory Capacity',
        expression: 'Capacity = 2^k · w  bits',
        condition: 'w = word width in bits (8 for byte-addressable)',
        note: 'Divide by 8 to convert bits to bytes; 1 KiB = 1024 bytes.',
      },
      {
        id: 'mp-m1-f3',
        label: 'CPU Clock Cycle Period',
        expression: 'T_clk = 1 / f_clk',
        condition: 'ESP32 CPU up to 240 MHz; APB peripheral bus = 80 MHz',
        note: 'At 80 MHz, 1 clock cycle = 12.5 ns; at 16 MHz ATmega328, 1 cycle = 62.5 ns.',
      },
    ],
    problems: [
      {
        id: 'mp-m1-p1',
        moduleId: 'mp-m1',
        stepNumber: 1,
        category: 'guided',
        title: 'Byte-Addressable Memory Space (KiB)',
        prompt:
          'A microcontroller uses a 14-bit address bus (k = 14) with byte-addressable memory (1 byte per address). How many kibibytes (KiB, where 1 KiB = 1024 bytes) can it directly address?',
        formulaHint: 'Total unique addresses = 2^k = 2^14. Divide 2^14 by 2^10 (1024) to get KiB: 2^(14 − 10) = 2^4.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 16,
          tolerance: 0.01,
          canonicalDisplay: '16 KiB',
          scale: 'plain',
          commonMistakes: [
            {
              value: 16384,
              tolerance: 1,
              diagnosis: '16,384 is the count in bytes — divide by 1024 (2^10) to convert to KiB.',
            },
            {
              value: 14,
              tolerance: 0.1,
              diagnosis: 'Address space grows exponentially (2^14), not linearly with k.',
            },
          ],
        },
        derivationSteps: [
          'Count unique addresses: 2^14 = 16,384 bytes.',
          'Convert to KiB: 16,384 / 1024 = 2^(14 − 10) = 2^4 = 16 KiB.',
        ],
        checkpoints: [
          {
            id: 'mp-m1-p1-s1',
            label: 'Total byte-addressable locations 2^14',
            placeholder: 'e.g. 2^14',
            expected: 16384,
            tolerance: 1,
            unit: 'bytes',
            hint: 'A 14-bit address bus addresses 2^14 = 16,384 unique byte locations.',
          },
          {
            id: 'mp-m1-p1-s2',
            label: 'Memory space in KiB (divide by 1024)',
            placeholder: 'e.g. 16384/1024',
            expected: 16,
            tolerance: 0.01,
            unit: 'KiB',
            hint: 'Divide 16,384 bytes by 1024 bytes/KiB (= 2^10) to get 16 KiB.',
          },
        ],
        takeaway: 'Convert to KiB: 16,384 / 1024 = 2^(14 − 10) = 2^4 = 16 KiB.',
      },
      {
        id: 'mp-m1-p2',
        moduleId: 'mp-m1',
        stepNumber: 2,
        category: 'guided',
        title: 'ESP32 APB Clock Cycle Period (ns)',
        prompt:
          'The ESP32 APB peripheral clock runs at f_APB = 80 MHz. What is the duration of a single APB clock cycle in nanoseconds (ns)?',
        formulaHint: 'Use T = 1 / f with f = 80 × 10^6 Hz. 1 / (80 × 10^6) s = 1000 / 80 ns.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 12.5,
          tolerance: 0.05,
          canonicalDisplay: '12.5 ns',
          scale: 'plain',
          commonMistakes: [
            {
              value: 0.0125,
              tolerance: 0.001,
              diagnosis: '0.0125 is in microseconds (µs); multiply by 1000 to convert to nanoseconds (ns).',
            },
          ],
        },
        derivationSteps: [
          'f_APB = 80 MHz = 80 × 10^6 cycles/second.',
          'T_clk = 1 / (80 × 10^6) = 1.25 × 10^(−8) s = 12.5 ns.',
        ],
        checkpoints: [
          {
            id: 'mp-m1-p2-s1',
            label: 'Clock period in microseconds: 1 / 80 MHz',
            placeholder: 'e.g. 1/80',
            expected: 0.0125,
            tolerance: 0.0005,
            unit: 'µs',
            hint: '1 / (80 MHz) = 1/80 µs = 0.0125 µs.',
          },
          {
            id: 'mp-m1-p2-s2',
            label: 'Convert period to nanoseconds (× 1000)',
            placeholder: 'e.g. 1000/80',
            expected: 12.5,
            tolerance: 0.05,
            unit: 'ns',
            hint: 'Multiply 0.0125 µs by 1000 ns/µs to get 12.5 ns.',
          },
        ],
        takeaway: 'T_clk = 1 / (80 × 10^6) = 1.25 × 10^(−8) s = 12.5 ns.',
      },
      {
        id: 'mp-m1-p3',
        moduleId: 'mp-m1',
        stepNumber: 3,
        category: 'case-study',
        title: 'Memory Taxonomy: Retaining Calibration Across Power Loss',
        prompt:
          'An ESP32 weather node must save user Wi-Fi credentials and sensor calibration constants in software so they survive power loss, while keeping runtime buffers fast during execution. Which memory pair matches (1) fast runtime variables and (2) software-updatable non-volatile storage?',
        formulaHint: 'Runtime variables need fast volatile read/write memory (SRAM). Software-updatable non-volatile storage on ESP32 uses Flash (NVS) / EEPROM.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'choice',
          correctChoiceId: 'sram-flash',
          choices: [
            { id: 'sram-flash', label: 'SRAM (volatile runtime) + Flash / EEPROM (non-volatile NVS)' },
            { id: 'rom-dram', label: 'Mask ROM (runtime) + DRAM (permanent storage)' },
            { id: 'dram-sram', label: 'DRAM (permanent config) + SRAM (non-volatile)' },
            { id: 'eprom-rom', label: 'UV-EPROM (runtime stack) + Mask ROM (software-writable)' },
          ],
        },
        derivationSteps: [
          'SRAM is volatile and fast (no refresh needed), ideal for stack/heap/variables.',
          'Flash (ESP32 NVS partition) and EEPROM are non-volatile AND electrically rewritable by software.',
        ],
        takeaway: 'Flash (ESP32 NVS partition) and EEPROM are non-volatile AND electrically rewritable by software.',
      },
      {
        id: 'mp-m1-p4',
        moduleId: 'mp-m1',
        stepNumber: 4,
        category: 'case-study',
        title: 'ESP32 SoC Subsystems: Dual-Core LX6, ULP & 3-Tier Compute Class',
        prompt:
          'Compare an Intel laptop, Raspberry Pi SBC, and ESP32 MCU. Why does the ESP32 combine two Xtensa LX6 cores PLUS an Ultra-Low-Power (ULP) coprocessor inside its RTC domain?',
        formulaHint:
          'Core 0 isolates Wi-Fi/Bluetooth protocol timing from Core 1 real-time loops, while ULP monitors GPIOs/ADC in µA during deep sleep.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Select an option',
        answerSpec: {
          kind: 'choice',
          correctChoiceId: 'split-and-ulp',
          choices: [
            {
              id: 'split-and-ulp',
              label:
                'Dual LX6 cores isolate Core 0 wireless stacks (Wi-Fi/BT + AES/SHA crypto) from Core 1 real-time control, while the ULP polls sensors in deep sleep.',
            },
            {
              id: 'run-windows-os',
              label:
                'Dual LX6 cores run desktop Windows/Linux with virtual memory paging across gigabytes of DRAM.',
            },
            {
              id: 'ulp-faster-240',
              label:
                'The ULP coprocessor runs at 2.4 GHz so it handles heavy Wi-Fi RF modulation instead of Xtensa LX6.',
            },
            {
              id: 'single-core-no-rtc',
              label:
                'Xtensa LX6 lacks SRAM and must offload all integer math to external Raspberry Pi clusters.',
            },
          ],
        },
        derivationSteps: [
          'Intel desktop CPUs and Raspberry Pi SBCs run general-purpose OSes (Linux/Windows) with external DRAM; ESP32 MCUs run deterministic firmware directly on SRAM/Flash.',
          'Pinning Wi-Fi/BT protocol stacks onto Core 0 leaves Core 1 predictable for real-time loops, while the RTC ULP coprocessor wakes the main CPUs only on sensor thresholds.',
        ],
        takeaway: 'ESP32 pairs dual Xtensa LX6 cores (protocol vs. real-time isolation) with a microamp ULP coprocessor for deep sleep.',
      },
    ],
    traps: [
      {
        id: 'mp-m1-t1',
        moduleId: 'mp-m1',
        title: 'Trap: Microprocessor vs Microcontroller',
        statement:
          'A classmate says an ESP32 is a bare microprocessor because it has a dual-core CPU. Why is it classified as a microcontroller (MCU) instead?',
        correctChoiceId: 'integrated-peripherals',
        choices: [
          {
            id: 'integrated-peripherals',
            label: 'It integrates CPU, RAM, Flash/ROM, GPIO, timers, ADC, and serial peripherals on a single chip.',
          },
          {
            id: 'no-ram',
            label: 'Microcontrollers have no RAM and only run from external hard drives.',
          },
          {
            id: 'always-8bit',
            label: 'Only 8-bit chips can be microcontrollers; 32-bit chips are always microprocessors.',
          },
        ],
        explanation:
          'A microprocessor is primarily a CPU (ALU + CU + registers) needing external RAM/peripherals; a microcontroller integrates CPU + memory + I/O peripherals on one IC.',
        examRule: 'A microprocessor is primarily a CPU (ALU + CU + registers) needing external RAM/peripherals; a microcontroller integrates CPU + memory + I/O peripherals on one IC.',
      },
      {
        id: 'mp-m1-t2',
        moduleId: 'mp-m1',
        title: 'Trap: Hard vs Soft Real-Time Systems',
        statement:
          'An automotive ABS braking controller misses its 2 ms control deadline occasionally. Which real-time class does ABS belong to?',
        correctChoiceId: 'hard-rt',
        choices: [
          { id: 'hard-rt', label: 'Hard Real-Time — missing a deadline causes catastrophic system failure.' },
          { id: 'soft-rt', label: 'Soft Real-Time — late results degrade quality slightly but remain usable.' },
          { id: 'firm-rt', label: 'Non-Real-Time — only average throughput matters.' },
        ],
        explanation:
          'Safety-critical controllers (ABS brakes, airbags, flight controls) are Hard Real-Time: a missed deadline is a total failure, regardless of average speed.',
        examRule: 'Safety-critical controllers (ABS brakes, airbags, flight controls) are Hard Real-Time: a missed deadline is a total failure, regardless of average speed.',
      },
      {
        id: 'mp-m1-t3',
        moduleId: 'mp-m1',
        title: 'Trap: Embedded C Endless Loop vs. Desktop Program Exit',
        statement:
          'In desktop C, `main()` runs and returns 0 to exit to the OS. Why does a bare-metal microcontroller flowchart connect its bottom processing block back into an infinite `while(1)` / `loop()` instead of ending?',
        correctChoiceId: 'no-os-forever',
        choices: [
          {
            id: 'no-os-forever',
            label: 'Embedded firmware owns bare-metal hardware via memory-mapped registers (volatile) and must continuously service I/O with no OS to return to.',
          },
          {
            id: 'c-compiler-forbids-return',
            label: 'Embedded C compilers prohibit functions with return statements anywhere.',
          },
          {
            id: 'uses-virtual-memory',
            label: 'Desktop C uses registers directly whereas ESP32 C relies on OS virtual memory paging.',
          },
        ],
        explanation:
          'On bare-metal MCUs there is no terminal/OS to return to; initialization (`setup()`) runs once, then `loop()` repeats forever with bounded stack/no dynamic leaks.',
        examRule: 'Microcontroller flowcharts always initialize peripherals once and loop indefinitely (`init → while(1)`).',
      },
    ],
  },
  {
    id: 'mp-m2',
    number: 2,
    weekLabel: 'Ch. 04A',
    title: 'GPIO Port Registers & Bitmask Manipulation',
    shortTitle: 'GPIO Registers',
    summary:
      'Configure ATmega328 DDRx/PORTx/PINx and ESP32 GPIO_ENABLE_REG/GPIO_OUT_W1TS_REG directly with bitwise masks without corrupting neighboring pins.',
    textbookRef: 'EL3012 Ch. 04 (ESP32 GPIO Register & UTS 2024 Q1 ATmega328 Port C)',
    bilingualTerms: [
      { en: 'Data Direction Register (DDRx)', id: 'Register Arah Data (DDRx)' },
      { en: 'Internal Pull-Up Resistor', id: 'Resistor Pull-Up Internal' },
      { en: 'Bitmask Set / Clear', id: 'Masking Bit Set / Clear' },
      { en: 'Active-Low Input', id: 'Input Aktif-Rendah' },
    ],
    visualizerKind: 'mp-gpio-register',
    formulas: [
      {
        id: 'mp-m2-f1',
        label: 'ATmega328 Port Direction & Pull-Up',
        expression: 'DDRx[i] = 1 → Output,  DDRx[i] = 0 & PORTx[i] = 1 → Input + Pull-Up',
        condition: 'PINx[i] always reads the actual external pin logic level (0 or 1)',
        note: 'Classic UTS trap: setting PORTx=1 on an INPUT pin enables the internal pull-up!',
      },
      {
        id: 'mp-m2-f2',
        label: 'Set & Clear Single Bit (Read-Modify-Write)',
        expression: 'REG |= (1 << k)   |   REG &= ~(1 << k)',
        condition: 'k = 0..31 pin bit index',
        note: 'OR with (1 << k) sets bit k to 1; AND with ~(1 << k) clears bit k to 0 without touching other bits.',
      },
      {
        id: 'mp-m2-f3',
        label: 'ESP32 Atomic Output Set / Clear Registers',
        expression: 'GPIO_OUT_W1TS_REG = (1 << k)   |   GPIO_OUT_W1TC_REG = (1 << k)',
        condition: 'k = 0..31 on ESP32 GPIO bank 0',
        note: 'Write-1-To-Set (W1TS) and Write-1-To-Clear (W1TC) are atomic and interrupt-safe!',
      },
    ],
    problems: [
      {
        id: 'mp-m2-p1',
        moduleId: 'mp-m2',
        stepNumber: 1,
        category: 'guided',
        title: 'ATmega328 DDRC Register Value (UTS 2024 Q1)',
        prompt:
          'On an ATmega328 (8-bit Port C: PC7..PC0), pins PC1, PC2, PC3 are configured as INPUTS with internal pull-up, and pins PC4, PC5, PC6 are configured as OUTPUTS (PC0 and PC7 are unused inputs = 0). What is the decimal value of the DDRC register?',
        formulaHint: 'In DDRC, output pins are 1 and input pins are 0. Output pins are PC4 (2^4 = 16), PC5 (2^5 = 32), and PC6 (2^6 = 64). Sum them!',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 112,
          tolerance: 0.01,
          canonicalDisplay: '112 (0b01110000 = 0x70)',
          scale: 'plain',
          commonMistakes: [
            {
              value: 14,
              tolerance: 0.1,
              diagnosis: '14 (0b00001110) has 1s on the input pins PC1–PC3 — in DDRx, 1 means OUTPUT and 0 means INPUT.',
            },
            {
              value: 126,
              tolerance: 0.1,
              diagnosis: '126 sets all of PC1–PC6 to 1; only output pins (PC4, PC5, PC6) should be 1 in DDRC.',
            },
          ],
        },
        derivationSteps: [
          'Output pins get 1 in DDRC: PC6 (64), PC5 (32), PC4 (16).',
          'Input pins (PC3, PC2, PC1, plus unused PC7, PC0) get 0 in DDRC.',
          'DDRC = 0b0111_0000 = 64 + 32 + 16 = 112 (0x70).',
        ],
        takeaway: 'DDRC = 0b0111_0000 = 64 + 32 + 16 = 112 (0x70).',
      },
      {
        id: 'mp-m2-p2',
        moduleId: 'mp-m2',
        stepNumber: 2,
        category: 'guided',
        title: 'ATmega328 PORTC Register with Pull-Ups + Outputs (UTS 2024 Q1)',
        prompt:
          'Continuing UTS 2024 Q1: PC1, PC2, PC3 are INPUTS with internal pull-ups enabled; outputs PC4 and PC5 are driven HIGH (5 V), while output PC6 is driven LOW (0 V); PC0 and PC7 are 0. What is the decimal value of PORTC?',
        formulaHint: 'On INPUT pins (DDRC=0), enabling internal pull-up requires PORTC bit = 1 (so PC1, PC2, PC3 are 1). On OUTPUT pins, PC4=1, PC5=1, PC6=0. Sum 2^1 + 2^2 + 2^3 + 2^4 + 2^5.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 62,
          tolerance: 0.01,
          canonicalDisplay: '62 (0b00111110 = 0x3E)',
          scale: 'plain',
          commonMistakes: [
            {
              value: 48,
              tolerance: 0.1,
              diagnosis: '48 (0b00110000) only sets output pins PC4 & PC5 — you forgot to set PC1, PC2, PC3 = 1 in PORTC to turn on their internal pull-up resistors!',
            },
          ],
        },
        derivationSteps: [
          'Input pull-ups ON → PORTC bits 1, 2, 3 = 1 (weights 2 + 4 + 8 = 14).',
          'Outputs HIGH → PORTC bits 4, 5 = 1 (weights 16 + 32 = 48); output PC6 LOW → bit 6 = 0.',
          'PORTC = 0b0011_1110 = 14 + 48 = 62 (0x3E).',
        ],
        checkpoints: [
          {
            id: 'mp-m2-p2-s1',
            label: 'Input pull-up bitmask for PC1, PC2, PC3 (2^1 + 2^2 + 2^3)',
            placeholder: 'e.g. 2 + 4 + 8',
            expected: 14,
            tolerance: 0.01,
            hint: 'Enabling internal pull-ups on inputs PC1..PC3 sets PORTC bits 1, 2, 3: 2 + 4 + 8 = 14.',
          },
          {
            id: 'mp-m2-p2-s2',
            label: 'Output HIGH bitmask for PC4, PC5 (2^4 + 2^5)',
            placeholder: 'e.g. 16 + 32',
            expected: 48,
            tolerance: 0.01,
            hint: 'PC4 and PC5 are HIGH while PC6 is LOW: 16 + 32 = 48.',
          },
          {
            id: 'mp-m2-p2-s3',
            label: 'Combined PORTC decimal value',
            placeholder: 'e.g. 14 + 48',
            expected: 62,
            tolerance: 0.01,
            hint: 'Combine non-overlapping bitmasks: 14 + 48 = 62 (0x3E).',
          },
        ],
        takeaway: 'PORTC = 0b0011_1110 = 14 + 48 = 62 (0x3E).',
      },
      {
        id: 'mp-m2-p3',
        moduleId: 'mp-m2',
        stepNumber: 3,
        category: 'case-study',
        title: 'ESP32 GPIO Output Enable Bitmask',
        prompt:
          'You want to configure ESP32 pins GPIO2 and GPIO5 simultaneously as outputs by writing a bitmask `(1 << 2) | (1 << 5)` into `GPIO_ENABLE_REG`. What is the decimal value of that bitmask?',
        formulaHint: '(1 << 2) = 2^2 = 4, and (1 << 5) = 2^5 = 32. Bitwise OR combines non-overlapping bits by addition: 4 + 32.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 36,
          tolerance: 0.01,
          canonicalDisplay: '36 (0x24)',
          scale: 'plain',
          commonMistakes: [
            {
              value: 7,
              tolerance: 0.1,
              diagnosis: 'Do not add pin numbers 2 + 5; each pin k maps to bit weight 2^k.',
            },
          ],
        },
        derivationSteps: [
          '1 << 2 = 4 (0b0000_0100).',
          '1 << 5 = 32 (0b0010_0000).',
          '(1 << 2) | (1 << 5) = 36 (0x24).',
        ],
        takeaway: '(1 << 2) | (1 << 5) = 36 (0x24).',
      },
    ],
    traps: [
      {
        id: 'mp-m2-t1',
        moduleId: 'mp-m2',
        title: 'Trap: Overwriting Neighboring Pins with `=` Instead of `|=`',
        statement:
          'On ESP32, `GPIO_ENABLE_REG` currently has GPIO4 enabled. Your code runs `REG_WRITE(GPIO_ENABLE_REG, (1 << 2))` without OR-ing the previous value. What happens to GPIO4?',
        correctChoiceId: 'gpio4-disabled',
        choices: [
          { id: 'gpio4-disabled', label: 'GPIO4 is overwritten to 0 and loses output mode.' },
          { id: 'gpio4-stays', label: 'GPIO4 stays enabled because GPIO_ENABLE_REG ignores 0 bits.' },
          { id: 'compile-error', label: 'The C compiler rejects direct assignment to hardware registers.' },
        ],
        explanation:
          'Plain `GPIO_ENABLE_REG` overwrites all 32 bits! Either use read-modify-write (`REG_READ | (1 << 2)`) or write to the atomic set register `GPIO_ENABLE_W1TS_REG`.',
        examRule: 'Plain `GPIO_ENABLE_REG` overwrites all 32 bits! Either use read-modify-write (`REG_READ | (1 << 2)`) or write to the atomic set register `GPIO_ENABLE_W1TS_REG`.',
      },
      {
        id: 'mp-m2-t2',
        moduleId: 'mp-m2',
        title: 'Trap: Reading `PORTx` Instead of `PINx` for External Inputs',
        statement:
          'Pin PC2 on ATmega328 is an input with internal pull-up (PORTC2 = 1) and an external button shorts PC2 to GND (0 V). What do `PORTC` bit 2 and `PINC` bit 2 read?',
        correctChoiceId: 'port1-pin0',
        choices: [
          { id: 'port1-pin0', label: 'PORTC2 = 1 (pull-up latch), PINC2 = 0 (actual grounded pin voltage).' },
          { id: 'both-0', label: 'Both PORTC2 and PINC2 automatically drop to 0.' },
          { id: 'both-1', label: 'Both PORTC2 and PINC2 read 1 because pull-up is enabled.' },
        ],
        explanation:
          '`PORTx` holds the pull-up/output latch (1), whereas `PINx` reflects the real physical voltage on the pin (0 when shorted to GND).',
        examRule: '`PORTx` holds the pull-up/output latch (1), whereas `PINx` reflects the real physical voltage on the pin (0 when shorted to GND).',
      },
      {
        id: 'mp-m2-t3',
        moduleId: 'mp-m2',
        title: 'Trap: Enabling Internal Pull-Up / Pull-Down on ESP32 GPIO 34–39',
        statement:
          'A student enables `pinMode(34, INPUT_PULLUP)` or `INPUT_PULLDOWN` in software on ESP32 GPIO34, yet the input still floats randomly when a button opens. Why is an EXTERNAL resistor mandatory here?',
        correctChoiceId: 'input-only-no-pull',
        choices: [
          {
            id: 'input-only-no-pull',
            label: 'ESP32 pins GPIO34–GPIO39 are input-only in silicon and physically lack internal pull-up/pull-down resistors (external resistors are also needed for strong I²C pull-ups).',
          },
          {
            id: 'esp32-has-no-pullups',
            label: 'ESP32 lacks internal pull-ups on all 40 GPIO pins.',
          },
          {
            id: 'pullup-only-output',
            label: 'Internal pull-up resistors only activate when the pin is configured as `OUTPUT`.',
          },
        ],
        explanation:
          'GPIOs 34–39 on ESP32 cannot drive outputs and contain no internal pull-up/pull-down FETs. External resistors are also mandatory for I²C buses (~2.2–4.7 kΩ) and noisy long runs.',
        examRule: 'Always attach an external pull-up or pull-down resistor on ESP32 GPIO 34–39 and high-speed open-drain lines.',
      },
    ],
  },
  {
    id: 'mp-m3',
    number: 3,
    weekLabel: 'Ch. 04B',
    title: 'Digital I/O Interfacing: LEDs, BJT Relay Drivers & H-Bridge Motors',
    shortTitle: 'I/O, Relay & Motor',
    summary:
      'Size LED current-limiting resistors, calculate relay coil current vs GPIO limits, bias NPN BJT switches into saturation with flyback protection, and control DC motors with H-Bridge PWM.',
    textbookRef: 'EL3012 Ch. 04 (Digital Output, Relay, Motor & UTS 2025 Q2–Q3)',
    bilingualTerms: [
      { en: 'Current-Limiting Resistor', id: 'Resistor Pembatas Arus' },
      { en: 'Flyback / Freewheeling Diode', id: 'Dioda Flyback / Pengaman Induktif' },
      { en: 'BJT Saturation Overdrive', id: 'Saturasi Transistor BJT' },
      { en: 'H-Bridge PWM Duty Cycle', id: 'Jembatan-H & Siklus Tugas PWM' },
    ],
    visualizerKind: 'mp-gpio-register',
    formulas: [
      {
        id: 'mp-m3-f1',
        label: 'LED Series Resistor',
        expression: 'R_LED = (V_GPIO − V_F) / I_LED',
        condition: 'ESP32 V_GPIO ≈ 3.3 V (or 3.0 V per exam); V_F ≈ 1.8–2.2 V',
        note: 'Always check total port current stays below the MCU pin limit (e.g. 40 mA max).',
      },
      {
        id: 'mp-m3-f2',
        label: 'Relay Coil Current & BJT Base Bias',
        expression: 'I_C = V_coil / R_coil,   I_B ≥ I_C / h_FE,   R_B = (V_GPIO − V_BE) / I_B',
        condition: 'V_BE ≈ 0.7 V for silicon NPN; use overdrive factor 2×–5× for firm saturation',
        note: 'Always place a reverse-biased flyback diode across the inductive relay coil!',
      },
      {
        id: 'mp-m3-f3',
        label: 'PWM Average Motor Voltage',
        expression: 'V_avg = D · V_supply',
        condition: 'D = T_ON / T ∈ [0, 1] is the PWM duty cycle',
        note: '12 V supply at 75% duty cycle delivers V_avg = 0.75 × 12 = 9 V.',
      },
    ],
    problems: [
      {
        id: 'mp-m3-p1',
        moduleId: 'mp-m3',
        stepNumber: 1,
        category: 'guided',
        title: '7-Segment LED Resistor Sizing (UTS 2025 Q3)',
        prompt:
          'An ESP32 GPIO drives a single LED segment with V_GPIO = 3.0 V, LED forward voltage V_F = 2.0 V, and target LED current I_LED = 10 mA. What series resistor value R (in ohms, Ω) is required?',
        formulaHint: 'Voltage dropped across the resistor is V_R = V_GPIO − V_F = 3.0 − 2.0 = 1.0 V. Apply Ohm’s Law: R = V_R / I_LED with I_LED = 0.01 A.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 100,
          tolerance: 0.5,
          canonicalDisplay: '100 Ω',
          scale: 'plain',
          commonMistakes: [
            {
              value: 300,
              tolerance: 1,
              diagnosis: '300 Ω forgets to subtract the LED forward drop V_F = 2.0 V before dividing by 10 mA.',
            },
            {
              value: 0.1,
              tolerance: 0.01,
              diagnosis: '0.1 is in kΩ — convert 10 mA to 0.01 A to get ohms (100 Ω).',
            },
          ],
        },
        derivationSteps: [
          'Voltage across resistor: V_R = V_GPIO − V_F = 3.0 − 2.0 = 1.0 V.',
          'R = V_R / I_LED = 1.0 V / 0.010 A = 100 Ω.',
        ],
        takeaway: 'R = V_R / I_LED = 1.0 V / 0.010 A = 100 Ω.',
      },
      {
        id: 'mp-m3-p2',
        moduleId: 'mp-m3',
        stepNumber: 2,
        category: 'guided',
        title: 'Relay Coil Current vs ESP32 Pin Limit (UTS 2025 Q2)',
        prompt:
          'A 5 V electromagnetic relay has coil resistance R_coil = 70 Ω. Calculate the coil current I_coil in milliamperes (mA). (Recall ESP32 max GPIO current is 40 mA, which is why a BJT driver is mandatory.)',
        formulaHint: 'Use Ohm’s Law: I_coil = V_coil / R_coil = 5 / 70 A. Multiply by 1000 to express in mA.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 71.43,
          tolerance: 0.5,
          canonicalDisplay: '71.43 mA',
          scale: 'plain',
          commonMistakes: [
            {
              value: 0.0714,
              tolerance: 0.005,
              diagnosis: '0.0714 is in Amperes (A) — multiply by 1000 to report milliamperes (71.43 mA).',
            },
          ],
        },
        derivationSteps: [
          'I_coil = 5 V / 70 Ω = 0.07143 A = 71.43 mA.',
          'Since 71.43 mA > 40 mA GPIO limit (and 5 V > 3.3 V), an NPN BJT driver + flyback diode is required.',
        ],
        takeaway: 'Since 71.43 mA > 40 mA GPIO limit (and 5 V > 3.3 V), an NPN BJT driver + flyback diode is required.',
      },
      {
        id: 'mp-m3-p3',
        moduleId: 'mp-m3',
        stepNumber: 3,
        category: 'case-study',
        title: 'H-Bridge PWM Average Motor Voltage',
        prompt:
          'A 12 V DC motor is driven by an H-Bridge with a PWM signal at 75% duty cycle in Forward mode. Neglecting transistor saturation drop, what is the average voltage (in V) applied across the motor?',
        formulaHint: 'Average PWM voltage scales linearly with duty cycle: V_avg = D × V_supply. Compute 0.75 × 12 V.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 9,
          tolerance: 0.05,
          canonicalDisplay: '9 V',
          scale: 'plain',
        },
        derivationSteps: [
          'Duty cycle D = 75% = 0.75.',
          'V_avg = 0.75 × 12 V = 9 V.',
        ],
        takeaway: 'V_avg = 0.75 × 12 V = 9 V.',
      },
      MP_M3_RELAY_DRIVER_DESIGN,
      MP_M3_INPUT_LED_INTERFACE_DESIGN,
    ],
    traps: [
      {
        id: 'mp-m3-t1',
        moduleId: 'mp-m3',
        title: 'Trap: Omitting the Flyback Diode on a Relay or Motor',
        statement:
          'You build a BJT relay driver without a diode across the relay coil. What happens the instant the MCU turns the BJT OFF?',
        correctChoiceId: 'inductive-spike',
        choices: [
          {
            id: 'inductive-spike',
            label: 'Inductive kickback (v = L·di/dt) generates a huge voltage spike that can destroy the BJT.',
          },
          {
            id: 'relay-wont-turn-on',
            label: 'The relay can never turn ON because the diode supplies coil current.',
          },
          {
            id: 'nothing-happens',
            label: 'Nothing happens at 5 V because 5 V is below transistor breakdown.',
          },
        ],
        explanation:
          'Cutting coil current abruptly makes di/dt huge, creating a large inductive voltage spike. A reverse-biased flyback diode gives the coil current a safe recirculation path.',
        examRule: 'Cutting coil current abruptly makes di/dt huge, creating a large inductive voltage spike. A reverse-biased flyback diode gives the coil current a safe recirculation path.',
      },
      {
        id: 'mp-m3-t2',
        moduleId: 'mp-m3',
        title: 'Trap: Driving a 3.3 V ESP32 Input Directly from a 5 V or 10 V Signal',
        statement:
          'A 10 V digital sensor output is connected straight to an ESP32 GPIO input pin (3.3 V logic). What is the safest textbook fix?',
        correctChoiceId: 'divider-or-shifter',
        choices: [
          {
            id: 'divider-or-shifter',
            label: 'Use a resistive voltage divider (or optocoupler / level shifter) to scale HIGH down to ≤ 3.3 V.',
          },
          {
            id: 'enable-pullup',
            label: 'Enable the internal pull-up resistor to block excess voltage.',
          },
          {
            id: 'direct-ok',
            label: 'Connect directly — ESP32 digital inputs clamp 10 V safely without resistors.',
          },
        ],
        explanation:
          'ESP32 GPIOs are NOT 5 V or 10 V tolerant; exceeding ~3.6 V damages the ESD diodes/silicon. Scale down with a voltage divider, level shifter, or optocoupler.',
        examRule: 'ESP32 GPIOs are NOT 5 V or 10 V tolerant; exceeding ~3.6 V damages the ESD diodes/silicon. Scale down with a voltage divider, level shifter, or optocoupler.',
      },
    ],
  },
  {
    id: 'mp-m4',
    number: 4,
    weekLabel: 'Ch. 05',
    title: 'ADC Quantization, Flash/SAR Architectures, DAC & Signal Conditioning',
    shortTitle: 'ADC, DAC & Conditioning',
    summary:
      'Compute ADC quantization step Q = E_FSR / 2^M, count Flash ADC comparators (2^M − 1), convert R-2R DAC codes to voltages, and design op-amp/divider conditioning stages.',
    textbookRef: 'EL3012 Ch. 05 (ADC, DAC, Signal Conditioning & UTS 2025 Q4)',
    bilingualTerms: [
      { en: 'Quantization Step (Q / LSB)', id: 'Langkah Kuantisasi (Q / LSB)' },
      { en: 'Full-Scale Range (E_FSR)', id: 'Rentang Skala Penuh (E_FSR)' },
      { en: 'Flash ADC Comparators', id: 'Komparator ADC Flash' },
      { en: 'R-2R Ladder DAC', id: 'DAC Tangga R-2R' },
    ],
    visualizerKind: 'mp-adc-timer',
    formulas: [
      {
        id: 'mp-m4-f1',
        label: 'ADC Resolution (Quantization Step Q)',
        expression: 'Q = E_FSR / 2^M,   E_FSR = V_REFHI − V_REFLO',
        condition: 'M = ADC bit resolution (ESP32 = 12 bits → 4096 levels, codes 0..4095)',
        note: 'Max quantization error for ideal rounding is ±Q/2.',
      },
      {
        id: 'mp-m4-f2',
        label: 'Flash ADC Comparator Count',
        expression: 'N_comp = 2^M − 1',
        condition: 'Fastest (1 clock cycle), but hardware doubles every extra bit',
        note: '3-bit Flash ADC needs 7 comparators; 8-bit needs 255; 12-bit needs 4095 (impractical!).',
      },
      {
        id: 'mp-m4-f3',
        label: 'Ideal N-Bit DAC Output Voltage',
        expression: 'V_out = V_ref · (D / 2^N)',
        condition: 'D ∈ {0, 1, ..., 2^N − 1} is the digital input code',
        note: 'Maximum output is V_ref · (2^N − 1) / 2^N = V_ref − 1 LSB.',
      },
    ],
    problems: [
      {
        id: 'mp-m4-p1',
        moduleId: 'mp-m4',
        stepNumber: 1,
        category: 'guided',
        title: 'ESP32 12-Bit ADC Quantization Step (mV)',
        prompt:
          'An ESP32 12-bit ADC (M = 12) operates over a full-scale range E_FSR = 3.3 V (0 V to 3.3 V). Compute the quantization resolution Q = E_FSR / 2^12 in millivolts (mV), rounded to 3 decimal places.',
        formulaHint: '2^12 = 4096 discrete levels. Q = 3300 mV / 4096.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 0.806,
          tolerance: 0.01,
          canonicalDisplay: '0.806 mV (≈ 0.000806 V)',
          scale: 'plain',
          commonMistakes: [
            {
              value: 0.000806,
              tolerance: 0.0001,
              diagnosis: '0.000806 is in Volts — multiply by 1000 to report millivolts (0.806 mV).',
            },
          ],
        },
        derivationSteps: [
          '2^12 = 4096 quantization levels.',
          'Q = 3.3 V / 4096 = 0.00080566 V ≈ 0.806 mV per LSB.',
        ],
        takeaway: 'Q = 3.3 V / 4096 = 0.00080566 V ≈ 0.806 mV per LSB.',
      },
      {
        id: 'mp-m4-p2',
        moduleId: 'mp-m4',
        stepNumber: 2,
        category: 'guided',
        title: 'Flash ADC Comparator Count (UTS 2025 Q4)',
        prompt:
          'How many analog comparators are required to build a 5-bit Flash ADC?',
        formulaHint: 'A Flash ADC compares V_in against every threshold simultaneously. Count = 2^M − 1 for M = 5.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 31,
          tolerance: 0.01,
          canonicalDisplay: '31 comparators',
          scale: 'plain',
          commonMistakes: [
            {
              value: 32,
              tolerance: 0.1,
              diagnosis: '32 is the number of output codes (2^5), which are separated by 2^5 − 1 = 31 thresholds/comparators.',
            },
          ],
        },
        derivationSteps: [
          'M = 5 bits → 2^5 = 32 voltage intervals.',
          'Number of comparators = 2^5 − 1 = 31.',
        ],
        takeaway: 'Number of comparators = 2^5 − 1 = 31.',
      },
      {
        id: 'mp-m4-p3',
        moduleId: 'mp-m4',
        stepNumber: 3,
        category: 'case-study',
        title: '4-Bit R-2R Ladder DAC Output Voltage (UTS 2025 Q4)',
        prompt:
          'A 4-bit R-2R DAC uses V_ref = 5.0 V. What is the analog output voltage V_out (in V) when the digital input code is binary 1010₂ (decimal D = 10)?',
        formulaHint: 'Use V_out = V_ref × (D / 2^4) with D = 10 and 2^4 = 16. 5.0 × (10 / 16) = 50 / 16.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Enter numeric value or select choice',
        answerSpec: {
          kind: 'numeric',
          expected: 3.125,
          tolerance: 0.01,
          canonicalDisplay: '3.125 V',
          scale: 'plain',
          commonMistakes: [
            {
              value: 3.333,
              tolerance: 0.02,
              diagnosis: 'Dividing by 2^N − 1 = 15 gives 3.333 V; standard R-2R ladder weight for MSB is V_ref/2, giving denominator 2^N = 16.',
            },
          ],
        },
        derivationSteps: [
          '1010₂ = 8 + 2 = 10.',
          'V_out = 5.0 × (10 / 16) = 3.125 V.',
        ],
        takeaway: 'V_out = 5.0 × (10 / 16) = 3.125 V.',
      },
      {
        id: 'mp-m4-p4',
        moduleId: 'mp-m4',
        stepNumber: 4,
        category: 'case-study',
        title: 'ESP32 Software-Configurable ADC Attenuation & DAC Output Conditioning',
        prompt:
          'Before reading a 2.8 V sensor on ESP32 ADC1 and driving a smooth audio tone from ESP32 8-bit DAC (GPIO25), which software setting and external analog stage pair correctly?',
        formulaHint:
          'ESP32 ADC defaults to ~1.1 V V_ref unless `ADC_ATTEN_DB_11` widens full-scale; stepped DAC outputs need a reconstruction low-pass filter + op-amp buffer.',
        inputLabel: 'Your answer',
        inputPlaceholder: 'Select an option',
        answerSpec: {
          kind: 'choice',
          correctChoiceId: 'atten-11db-lpf',
          choices: [
            {
              id: 'atten-11db-lpf',
              label:
                'Configure 12-bit width + 11 dB attenuation (`analogSetAttenuation`) for ADC (~3.1 V span), and add a reconstruction LPF + op-amp buffer after the 8-bit DAC.',
            },
            {
              id: 'atten-0db-raw',
              label:
                'Keep 0 dB ADC attenuation (max 1.1 V) for 2.8 V inputs and connect heavy speakers directly to raw unbuffered DAC GPIO25.',
            },
            {
              id: 'dac-no-filter-sar',
              label:
                'Set ADC bit width to 24 bits in software and wire a Flash comparator array externally onto DAC GPIO25.',
            },
            {
              id: 'gpio34-dac',
              label:
                'Configure 8-bit DAC hardware output on input-only GPIO34 with 11 dB output attenuation.',
            },
          ],
        },
        derivationSteps: [
          'On ESP32, software selects ADC resolution width (9–12 bits) and input attenuation (0, 2.5, 6, 11 dB) plus calibration; 2.8 V saturates at 0 dB (1.1 V limit), so 11 dB is required.',
          'On the 8-bit DAC (GPIO25/26, 0–3.3 V, 256 levels, programmable via register write, cosine generator, or I2S DMA), a reconstruction low-pass filter removes staircase harmonics and an op-amp buffers load current.',
        ],
        takeaway: 'Use software ADC attenuation (up to 11 dB) to prevent clipping, and condition DAC staircases with an LPF + op-amp buffer.',
      },
    ],
    traps: [
      {
        id: 'mp-m4-t1',
        moduleId: 'mp-m4',
        title: 'Trap: Why MCUs Use SAR ADCs Instead of 12-Bit Flash ADCs',
        statement:
          'Flash ADCs convert in 1 clock cycle, yet ESP32 and ATmega328 use SAR (Successive Approximation) ADCs. Why?',
        correctChoiceId: 'exponential-comparators',
        choices: [
          {
            id: 'exponential-comparators',
            label: 'A 12-bit Flash ADC needs 2^12 − 1 = 4,095 comparators (huge area & power), whereas SAR uses 1 comparator in M clock cycles.',
          },
          {
            id: 'flash-cant-sample',
            label: 'Flash ADCs cannot sample DC voltages.',
          },
          {
            id: 'sar-is-faster',
            label: 'SAR ADCs are always faster than Flash ADCs.',
          },
        ],
        explanation:
          'Flash ADCs scale exponentially (2^M − 1 comparators); SAR trades M clock cycles for a single comparator + internal DAC, making 10–12 bit on-chip ADCs tiny and low-power.',
        examRule: 'Flash ADCs scale exponentially (2^M − 1 comparators); SAR trades M clock cycles for a single comparator + internal DAC, making 10–12 bit on-chip ADCs tiny and low-power.',
      },
      {
        id: 'mp-m4-t2',
        moduleId: 'mp-m4',
        title: 'Trap: Sensor Signal Conditioning Before ADC',
        statement:
          'A temperature sensor outputs 0 to 100 mV and you feed it straight into a 0–3.3 V 12-bit ADC without an amplifier. What is the main penalty?',
        correctChoiceId: 'wasted-resolution',
        choices: [
          {
            id: 'wasted-resolution',
            label: 'Over 96% of the ADC’s 4096 codes are wasted, severely degrading effective resolution and SNR.',
          },
          {
            id: 'adc-burns',
            label: '100 mV will overheat and burn the ADC input pin.',
          },
          {
            id: 'zero-readings',
            label: 'The ADC always reads 0 below 1 V.',
          },
        ],
        explanation:
          'Conditioning (op-amp gain ≈ 33× + anti-aliasing LPF) maps the sensor’s 0–100 mV span across the full 0–3.3 V ADC range so all 12 bits are utilized.',
        examRule: 'Conditioning (op-amp gain ≈ 33× + anti-aliasing LPF) maps the sensor’s 0–100 mV span across the full 0–3.3 V ADC range so all 12 bits are utilized.',
      },
      {
        id: 'mp-m4-t3',
        moduleId: 'mp-m4',
        title: 'Trap: What Limits ADC vs. DAC Conversion Speed?',
        statement:
          'You increase ADC bit width or add high sensor source impedance before the ADC pin. Which factor limits SAR ADC conversion speed vs. DAC update speed?',
        correctChoiceId: 'sar-sh-vs-slew',
        choices: [
          {
            id: 'sar-sh-vs-slew',
            label: 'SAR ADC speed is limited by sample-and-hold RC settling + M clock cycles (higher M = more cycles), while DAC speed is limited by internal settling time, op-amp slew rate, and bus/DMA update rate.',
          },
          {
            id: 'baud-rate-limits',
            label: 'Both internal ADC and DAC speeds depend strictly on UART baud rate.',
          },
          {
            id: 'bits-zero-effect',
            label: 'Resolution M never affects SAR conversion cycles because SAR always completes in 1 cycle.',
          },
        ],
        explanation:
          'Higher source resistance slows charging the ADC sample-and-hold capacitor (`RC`), while SAR needs 1 bit-test cycle per bit `M`. DAC transitions are bounded by settling time, slew rate, and DMA/CPU write rate.',
        examRule: 'SAR ADC speed depends on ADC clock, bit count M, and S/H acquisition RC time; DAC speed depends on write/DMA rate and analog settling time.',
      },
    ],
  },
];
