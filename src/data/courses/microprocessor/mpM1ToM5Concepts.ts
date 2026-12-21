import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const MP_M1_TO_M5_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'mp-m1',
    shortLabel: 'Inside the Chip',
    headline: 'How Memory, Cores, and Deadlines Fit on One Chip',
    subtitle: 'See why a microcontroller bundles fast memory, saved memory, and peripherals together, then match tasks to deadline rules.',
    stages: [
      {
        id: 'mp-m1-chip-parts',
        shortLabel: '1. Chip Parts',
        headline: 'Four Key Blocks Inside an Embedded Controller',
        subtitle: 'Tap each block to learn its everyday job before matching it with chip specs.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a block inside the ESP32 chip',
          items: [
            { id: 'sram', visualChip: 'Fast desk (RAM)', tone: 'sky', plainMeaning: 'Holds live variables and buffers at top speed, but wipes completely clean the instant power cuts out.', formalSymbol: 'SRAM (volatile runtime)', example: 'Loop counters and message buffers live here.' },
            { id: 'flash', visualChip: 'Notebook (Flash)', tone: 'emerald', plainMeaning: 'Keeps firmware, Wi-Fi passwords, and calibration values safe even after unplugging the battery.', formalSymbol: 'Flash / NVS / EEPROM (non-volatile)', example: 'Rewritable by software across power cycles.' },
            { id: 'cores', visualChip: 'Two main brains', tone: 'amber', plainMeaning: 'One core handles noisy wireless stacks while the second core keeps real-time control loops steady.', formalSymbol: 'Dual Xtensa LX6 (Core 0 / Core 1)', example: 'Separates Wi-Fi timing from motor loops.' },
            { id: 'ulp', visualChip: 'Night-watch helper', tone: 'rose', plainMeaning: 'A tiny low-power assistant watches pins while the main cores sleep to stretch battery life.', formalSymbol: 'RTC ULP coprocessor (µA)', example: 'Wakes the main cores only on threshold events.' },
          ],
        },
        prompt: 'Compare Fast desk (RAM) with Notebook (Flash), then inspect the Night-watch helper.',
        ahaText: 'A microcontroller packs processor, fast working memory, saved memory, and I/O pins onto one chip — unlike a bare desktop CPU.',
      },
      {
        id: 'mp-m1-deadlines-flow',
        shortLabel: '2. Deadlines & Loops',
        headline: 'Timing Rules That Separate Embedded Firmware From Desktop Apps',
        subtitle: 'Pick a real scenario to check whether a missed deadline is fatal or whether code ever exits.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Select an embedded scenario',
          cases: [
            { id: 'hard-rt', inputLabel: 'Car ABS brake', ruleHeadline: 'Missing a 2 ms window risks a crash', outputValue: 'Hard real-time', tone: 'rose', plainWhy: 'Average speed does not matter when one late pulse causes catastrophic failure.', formalRule: 'Hard RT: zero tolerance for missed deadlines' },
            { id: 'soft-rt', inputLabel: 'Audio frame dip', ruleHeadline: 'Late frame lowers quality, stays safe', outputValue: 'Soft real-time', tone: 'amber', plainWhy: 'A tiny hiccup degrades user experience briefly without destroying hardware or safety.', formalRule: 'Soft RT: graceful quality degradation' },
            { id: 'addr-bus', inputLabel: 'Address wires', ruleHeadline: 'Each extra wire doubles reachable bytes', outputValue: 'Doubling space', tone: 'sky', plainWhy: 'Adding just one address wire opens twice as many unique byte slots, growing exponentially.', formalRule: 'N = 2^k bytes (1 KiB = 1024 bytes)' },
            { id: 'while-loop', inputLabel: 'Power-on firmware', ruleHeadline: 'No OS exists to return to when done', outputValue: 'Loop forever', tone: 'emerald', plainWhy: 'Initialization runs once, then firmware repeats indefinitely checking sensors and driving pins.', formalRule: 'setup() once → infinite loop() / while(1)' },
          ],
        },
        prompt: 'Contrast Car ABS brake against Audio frame dip, then check Power-on firmware.',
        ahaText: 'Embedded code owns bare metal forever: double memory with each address wire and treat safety deadlines as hard limits.',
      },
    ],
  },
  {
    moduleId: 'mp-m2',
    shortLabel: 'Pin Registers',
    headline: 'How One Row of Switches Controls Eight Hardware Pins',
    subtitle: 'See how direction bits and pull-up bits share the same port, then learn safe single-pin bitmask updates.',
    stages: [
      {
        id: 'mp-m2-port-bits',
        shortLabel: '1. Port Layout',
        headline: 'Grouping Pins Into Direction and Output Chambers',
        subtitle: 'Tap each chamber to see why the same pin number maps to a doubling weight inside the byte.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'atmega-c',
          presets: [
            {
              id: 'atmega-c',
              label: 'ATmega Port C (8 bits)',
              totalBits: 8,
              chambers: [
                { id: 'unused-hi', label: 'PC7', bitCount: 1, tone: 'sky', plainRole: 'Top pin (unused input here): direction bit stays 0.', symbolReveal: 'Bit 7 weight = 128.' },
                { id: 'outputs', label: 'PC6–PC4 (Out)', bitCount: 3, tone: 'emerald', plainRole: 'These three pins drive voltage out, so their direction bits are all 1.', symbolReveal: 'Weights 64 + 32 + 16 = 112 (0x70).' },
                { id: 'pullups', label: 'PC3–PC1 (In+PU)', bitCount: 3, tone: 'amber', plainRole: 'Inputs keep direction 0, yet set the matching PORT bit to 1 to turn on internal pull-ups.', symbolReveal: 'Weights 8 + 4 + 2 = 14 in PORTC.' },
                { id: 'unused-lo', label: 'PC0', bitCount: 1, tone: 'sky', plainRole: 'Lowest pin (unused input): both direction and pull-up stay 0.', symbolReveal: 'Bit 0 weight = 1.' },
              ],
            },
            {
              id: 'esp-mask',
              label: 'ESP32 Pin Masks',
              totalBits: 8,
              chambers: [
                { id: 'hi-pins', label: 'GPIO7–6', bitCount: 2, tone: 'sky', plainRole: 'Leave untouched by putting 0 in a safe OR mask or W1TS register.', symbolReveal: 'Mask bits 7..6 = 0.' },
                { id: 'gpio5', label: 'GPIO5', bitCount: 1, tone: 'emerald', plainRole: 'Shifting 1 left five slots selects weight 32 directly.', symbolReveal: '(1 << 5) = 32.' },
                { id: 'mid-pins', label: 'GPIO4–3', bitCount: 2, tone: 'sky', plainRole: 'Zero bits stay untouched only when using OR or W1TS, never plain assignment.', symbolReveal: 'Mask bits 4..3 = 0.' },
                { id: 'gpio2', label: 'GPIO2', bitCount: 1, tone: 'amber', plainRole: 'Shifting 1 left two slots selects weight 4 cleanly.', symbolReveal: '(1 << 2) = 4 ⇒ total 36 (0x24).' },
                { id: 'lo-pins', label: 'GPIO1–0', bitCount: 2, tone: 'sky', plainRole: 'Zero bits stay untouched on atomic set/clear registers.', symbolReveal: 'Mask bits 1..0 = 0.' },
              ],
            },
          ],
        },
        prompt: 'Switch between ATmega Port C and ESP32 Pin Masks to count which bits belong to outputs vs pull-ups.',
        ahaText: 'In direction registers, 1 means Output and 0 means Input — and on inputs, PORT = 1 turns on the internal pull-up resistor.',
      },
      {
        id: 'mp-m2-bitmask-safety',
        shortLabel: '2. Safe Bitmasks',
        headline: 'Flipping One Pin Without Wiping Out Its Neighbors',
        subtitle: 'Select each register write to see whether neighboring pins survive intact.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a register operation',
          cases: [
            { id: 'overwrite', inputLabel: 'Plain = mask', ruleHeadline: 'Writes zeros across all other pins', outputValue: 'Breaks neighbors', tone: 'rose', plainWhy: 'Direct assignment wipes out every previously enabled pin in the entire 32-bit bank.', formalRule: 'Avoid REG = (1 << k) when sharing ports' },
            { id: 'set-or', inputLabel: 'OR / W1TS', ruleHeadline: 'Only flips target pin to 1', outputValue: 'Safe set', tone: 'emerald', plainWhy: 'OR leaves every existing 0 and 1 alone, and ESP32 W1TS makes the change atomic against interrupts.', formalRule: 'REG |= (1<<k) or GPIO_OUT_W1TS_REG' },
            { id: 'read-pin', inputLabel: 'Read PORT vs PIN', ruleHeadline: 'Latch holds pull-up; PIN reads wire', outputValue: 'Use PINx for buttons', tone: 'sky', plainWhy: 'When a button pulls an input to ground, PORT stays 1 (pull-up on) while PIN drops to 0 (real voltage).', formalRule: 'PINx = live voltage, PORTx = latch' },
            { id: 'gpio34', inputLabel: 'ESP32 GPIO 34–39', ruleHeadline: 'Input-only silicon lacks pull resistors', outputValue: 'Add external resistor', tone: 'amber', plainWhy: 'Software pull-up calls silently do nothing on GPIO 34–39, leaving buttons floating randomly.', formalRule: 'External pull-up required on 34–39' },
          ],
        },
        prompt: 'Check Plain = mask and Read PORT vs PIN to catch the two classic exam traps.',
        ahaText: 'Use W1TS/W1TC or bitwise OR/AND-NOT to protect neighbors, read PINx for external voltages, and add real resistors on GPIO 34–39.',
      },
    ],
  },
  {
    moduleId: 'mp-m3',
    shortLabel: 'Pin Drivers',
    headline: 'Why a Tiny Logic Pin Needs Help to Drive Real Loads',
    subtitle: 'GPIO pins carry delicate signals, not heavy power. Match each external load to the resistor, transistor, or diode that keeps the chip alive.',
    stages: [
      {
        id: 'mp-m3-load-flow',
        shortLabel: '1. Match the Load',
        headline: 'Picking the Right Interface for LEDs, Relays, and Motors',
        subtitle: 'Tap each hardware load to see why it connects straight through a resistor or through a power switch.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Select an external device',
          cases: [
            { id: 'led', inputLabel: 'Small LED', ruleHeadline: 'Subtract LED drop, limit safe current', outputValue: 'Series resistor', tone: 'emerald', plainWhy: 'Without a resistor, an LED pulls excess current immediately. Drop the leftover voltage across one simple resistor.', formalRule: 'R = (V_GPIO − V_F) / I_LED' },
            { id: 'relay', inputLabel: '5 V relay coil', ruleHeadline: 'Coil pulls more current than a pin allows', outputValue: 'Transistor + diode', tone: 'rose', plainWhy: 'A 71 mA relay exceeds the 40 mA ESP32 limit, so a tiny pin switches a BJT while a diode catches turn-off spikes.', formalRule: 'I_B ≥ I_C / h_FE (overdrive 2×–5×)' },
            { id: 'motor', inputLabel: '12 V DC motor', ruleHeadline: 'Pulse fast to dial average speed', outputValue: 'H-Bridge + PWM', tone: 'sky', plainWhy: 'Switching full voltage ON 75% of the time gives smooth 9 V average drive and lets four switches reverse spin direction.', formalRule: 'V_avg = D · V_supply' },
            { id: 'hv-in', inputLabel: '10 V sensor in', ruleHeadline: 'ESP32 pins break above 3.6 V', outputValue: 'Divider or shifter', tone: 'amber', plainWhy: 'Scale high-voltage signals down safely before touching an ESP32 input pin to avoid frying internal clamps.', formalRule: 'Voltage divider / level shifter / optocoupler' },
          ],
        },
        prompt: 'Compare Small LED against 5 V relay coil to see where a resistor stops being enough.',
        ahaText: 'GPIO pins send control signals: use resistors for LEDs, transistor drivers + diodes for coils, and dividers for higher input voltages.',
      },
      {
        id: 'mp-m3-protect-parts',
        shortLabel: '2. Safety Parts',
        headline: 'Four Small Parts That Prevent Smoked Boards',
        subtitle: 'Tap each protection chip to link the physical hazard to its standard engineering name.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a protection part',
          items: [
            { id: 'r-led', visualChip: 'Current limiter', tone: 'emerald', plainMeaning: 'Turns leftover voltage into gentle heat so tiny LEDs glow steadily instead of burning out.', formalSymbol: 'R_LED = (V_GPIO − V_F) / I_LED', example: '1 V leftover ÷ 10 mA = 100 Ω.' },
            { id: 'bjt', visualChip: 'Electronic lever', tone: 'sky', plainMeaning: 'Lets a tiny pin current switch a much larger relay coil current fully on into saturation.', formalSymbol: 'NPN BJT / MOSFET driver', example: 'Overdriving base current cuts switch heat.' },
            { id: 'flyback', visualChip: 'Spike catcher', tone: 'rose', plainMeaning: 'Gives stored coil current a harmless loop the instant you shut the switch off.', formalSymbol: 'Reverse-biased flyback diode', example: 'Stops L·di/dt kickback spikes.' },
            { id: 'pwm', visualChip: 'Fast on/off dimming', tone: 'amber', plainMeaning: 'Toggles power rapidly so motors and LEDs feel the smooth average fraction of ON time.', formalSymbol: 'Duty cycle D = T_ON / T', example: '75% of 12 V equals 9 V average.' },
          ],
        },
        prompt: 'Tap Spike catcher to see why every relay or motor coil requires a reverse-biased diode.',
        ahaText: 'Never omit the flyback diode across an inductive coil — sudden shutoff turns magnetic energy into a destructive voltage spike.',
      },
    ],
  },
  {
    moduleId: 'mp-m4',
    shortLabel: 'Steps & Analog',
    headline: 'Chopping Smooth Voltages Into Digital Numbers and Back',
    subtitle: 'Slide along discrete measurement steps first, then compare Flash, SAR, and ladder converters.',
    stages: [
      {
        id: 'mp-m4-quant-steps',
        shortLabel: '1. Voltage Steps',
        headline: 'More Bits Slice the Same Voltage Range Into Finer Steps',
        subtitle: 'Drag the slider across codes to see how every discrete number corresponds to one equal voltage step.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'adc4',
          showBiasShift: false,
          presets: [
            { id: 'adc4', label: '4-bit (16 codes)', bitWidth: 4, maxCode: 15, bias: 0, defaultCode: 10, normalRangeLabel: '0 to 15 (step = V_ref / 16)', formulaReveal: 'Q = E_FSR / 2^M' },
            { id: 'adc8', label: '8-bit (256 codes)', bitWidth: 8, maxCode: 255, bias: 0, defaultCode: 128, normalRangeLabel: '0 to 255 (step = V_ref / 256)', formulaReveal: 'Max rounding error = ±Q/2' },
          ],
        },
        prompt: 'Toggle between 4-bit and 8-bit presets and slide the code marker across the full span.',
        ahaText: 'Every extra ADC bit doubles the number of discrete voltage rungs, cutting step size Q and rounding error in half.',
      },
      {
        id: 'mp-m4-converters-flow',
        shortLabel: '2. Converter Choices',
        headline: 'How Flash, Ladder DAC, and Conditioning Fit Together',
        subtitle: 'Pick a converter or front-end setting to see why its part count or filter matters.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Select an analog-digital stage',
          cases: [
            { id: 'flash', inputLabel: 'Flash ADC comparators', ruleHeadline: 'One threshold between each pair of codes', outputValue: 'One less than codes', tone: 'rose', plainWhy: 'A 5-bit Flash ADC has 32 bins separated by 31 divider thresholds — super fast, yet hardware doubles every bit.', formalRule: 'N_comp = 2^M − 1 (5-bit → 31)' },
            { id: 'dac', inputLabel: 'R-2R Ladder DAC', ruleHeadline: 'Each code adds weighted fractions of V_ref', outputValue: 'Code ÷ total steps', tone: 'sky', plainWhy: 'The highest bit contributes half of V_ref, so output stops one tiny step short of full V_ref.', formalRule: 'V_out = V_ref · (D / 2^N)' },
            { id: 'atten', inputLabel: 'Read 2.8 V on ESP32', ruleHeadline: 'Default range clips near 1.1 V', outputValue: 'Widen attenuation', tone: 'amber', plainWhy: 'Turning on 11 dB attenuation stretches the readable sensor ceiling near 3.1 V without clipping.', formalRule: 'ADC_ATTEN_DB_11 for wide span' },
            { id: 'lpf', inputLabel: 'Smooth audio DAC', ruleHeadline: 'Remove sharp staircase edges', outputValue: 'LPF + op-amp buffer', tone: 'emerald', plainWhy: 'A gentle low-pass filter rounds off steps while an op-amp buffer handles speaker current safely.', formalRule: 'Reconstruction LPF + buffer stage' },
          ],
        },
        prompt: 'Check Flash ADC comparators and R-2R Ladder DAC to lock in the off-by-one rules.',
        ahaText: 'Flash comparators subtract 1 (thresholds between bins), while R-2R DACs divide by the full power of two.',
      },
    ],
  },
  {
    moduleId: 'mp-m5',
    shortLabel: 'Timers & Events',
    headline: 'Counting Hardware Ticks Without Blocking the CPU',
    subtitle: 'Slow an 80 MHz clock down to human microseconds, then keep interrupt routines tiny and compiler-safe.',
    stages: [
      {
        id: 'mp-m5-timing-flow',
        shortLabel: '1. Timer Math',
        headline: 'Dividing Fast Clocks and Reading Wheel Edges',
        subtitle: 'Select each timing job to watch the hardware counter step down to the answer.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a timer or encoder job',
          cases: [
            { id: 'prescale', inputLabel: '80 MHz ÷ 80', ruleHeadline: 'Slow bus clock down to 1 tick per µs', outputValue: '25 ms = 25,000 ticks', tone: 'sky', plainWhy: 'Picking prescaler 80 makes alarm counts read directly in microseconds — effortless for firmware timing.', formalRule: 'f_tick = f_APB / P, N = f_tick · T' },
            { id: 'pwm-off', inputLabel: '100 Hz at 20% ON', ruleHeadline: '10 ms total splits 2 ms ON, 8 ms OFF', outputValue: 'T_OFF = 8 ms', tone: 'emerald', plainWhy: 'Always convert frequency to full period first, then take the remaining fraction for OFF time.', formalRule: 'T_OFF = (1 − D) · (1 / f)' },
            { id: 'isr-tiny', inputLabel: 'Inside an interrupt', ruleHeadline: 'Set a flag and leave immediately', outputValue: 'Never call delay()', tone: 'rose', plainWhy: 'Long prints or delays freeze other interrupts and trip the Watchdog reset timer.', formalRule: 'IRAM_ATTR: flag/counter only' },
            { id: 'quad4x', inputLabel: '4× wheel encoder', ruleHeadline: 'Count both rising and falling edges', outputValue: '4× resolution', tone: 'amber', plainWhy: 'Two offset square waves give four clean edge transitions per optical pulse cycle.', formalRule: 'CPR = 4 · PPR' },
          ],
        },
        prompt: 'Check 80 MHz ÷ 80 and Inside an interrupt to combine exact math with safe firmware.',
        ahaText: 'Scale fast clocks down to microsecond ticks first, and always keep interrupt handlers ultra-short.',
      },
      {
        id: 'mp-m5-isr-parts',
        shortLabel: '2. Safe Interrupts',
        headline: 'Four Keywords and Parts That Keep Events Reliable',
        subtitle: 'Tap each chip to match the hidden hardware trap to the exact fix.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap an interrupt building block',
          items: [
            { id: 'prescaler', visualChip: 'Clock gear-down', tone: 'sky', plainMeaning: 'A divider box sitting between the fast chip clock and the counter so counts stay manageable.', formalSymbol: 'Prescaler P', example: '80 MHz ÷ 80 = 1 MHz.' },
            { id: 'volatile', visualChip: 'Always re-read RAM', tone: 'rose', plainMeaning: 'Stops the compiler from caching a shared flag in a CPU register where main code would miss interrupt updates.', formalSymbol: 'volatile keyword', example: 'Required on every variable shared with an ISR.' },
            { id: 'ivt', visualChip: 'Emergency bookmark', tone: 'amber', plainMeaning: 'Pauses main code, saves place on the stack, runs the matching handler, then resumes the exact paused line.', formalSymbol: 'Interrupt Vector Table (IVT)', example: 'Handles edges instantly without polling.' },
            { id: 'quad', visualChip: 'Two offset tracks', tone: 'emerald', plainMeaning: 'Comparing edges on tracks A and B reveals both exact angle and spinning direction.', formalSymbol: 'Quadrature 4× CPR', example: '400 PPR becomes 1,600 counts per turn.' },
          ],
        },
        prompt: 'Tap Always re-read RAM to remember why optimization silently breaks missing volatile flags.',
        ahaText: 'Mark every ISR-shared variable volatile so the main loop always checks live memory instead of a stale register.',
      },
    ],
  },
];
