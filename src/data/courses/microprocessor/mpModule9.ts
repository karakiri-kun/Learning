import type { MathModuleSpec } from '../../../types/course.ts';
import { MP_M9_IOT_WIRELESS_DESIGN } from './mpFlagshipLabs.ts';

export const MP_MODULE_9: MathModuleSpec = {
  id: 'mp-m9',
  number: 9,
  weekLabel: 'Ch. 09 & IoT',
  title: 'ESP32 Wireless (BLE, Wi-Fi STA/AP, HTTP), ULP & Software Architectures',
  shortTitle: 'Wireless, ULP & Arch',
  summary:
    'Combine Bluetooth/BLE, Wi-Fi Station vs. Access Point modes, HTTP Client-Server flows, NVS persistent configuration, ULP deep-sleep current budgeting, and interrupt-to-wireless FreeRTOS integration.',
  textbookRef: 'EL3012 Ch. 09 & System Blueprint (Wireless, Power, NVS & IoT Integration)',
  bilingualTerms: [
    { en: 'Station (STA) vs. Access Point (AP)', id: 'Mode Station (STA) vs. Access Point (AP)' },
    { en: 'ULP Deep-Sleep Duty Cycle', id: 'Siklus Kerja Deep-Sleep ULP' },
    { en: 'HTTP Client–Server Telemetry', id: 'Telemetri Klien–Server HTTP' },
    { en: 'ISR-to-Queue Decoupling', id: 'Pemisahan ISR-ke-Antrean' },
  ],
  visualizerKind: 'mp-soc-wireless',
  formulas: [
    {
      id: 'mp-m9-f1',
      label: 'Deep-Sleep Duty-Cycle Average Current',
      expression: 'I_avg = (I_active · t_active + I_sleep · t_sleep) / (t_active + t_sleep)',
      condition: 'ULP active sleep typically 0.10–0.20 mA vs. Wi-Fi active ~100–160 mA',
      note: 'Waking 1 s per minute cuts ~120 mA continuous draw down to ~2 mA average!',
    },
    {
      id: 'mp-m9-f2',
      label: 'Estimated Battery Runtime',
      expression: 'L_hours = C_batt / I_avg',
      condition: 'C_batt in mAh, I_avg in mA (e.g. 2000 mAh / 2 mA ≈ 1000 h ≈ 41 days)',
      note: 'Derate 15–20% in real hardware for self-discharge and regulator losses.',
    },
    {
      id: 'mp-m9-f3',
      label: 'Embedded Software Architecture Escalation',
      expression: 'Superloop (single slow task) → EXTI/Timer ISR (hard events) → RTOS (concurrent I/O + net)',
      condition: 'Always defer slow Wi-Fi/HTTP work out of ISRs via FreeRTOS Queues',
      note: 'Pin Wi-Fi/BT protocol stacks on Core 0 and real-time deterministic loops on Core 1.',
    },
  ],
  problems: [
    {
      id: 'mp-m9-p1',
      moduleId: 'mp-m9',
      stepNumber: 1,
      category: 'guided',
      title: 'Wi-Fi Station (STA) vs. Access Point (AP) & NVS Configuration',
      prompt:
        'An ESP32 environmental node is installed in an unfamiliar building where a user connects their phone directly to the ESP32 to enter home Wi-Fi credentials, saves them permanently across reboots, and then lets the ESP32 push telemetry to a cloud router. Which Wi-Fi mode sequence + storage design works?',
      formulaHint:
        'ESP32 hosts a local captive page in AP mode (or AP+STA), stores SSID/password in non-volatile Flash NVS, then joins the router as a Station (STA).',
      inputLabel: 'Your answer',
      inputPlaceholder: 'Select an option',
      answerSpec: {
        kind: 'choice',
        correctChoiceId: 'ap-nvs-sta',
        choices: [
          {
            id: 'ap-nvs-sta',
            label:
              'Start in AP (or AP+STA) portal for setup → store credentials in NVS Flash → connect to router in STA mode for cloud telemetry.',
          },
          {
            id: 'sta-sram-only',
            label:
              'Run AP-only forever (never switch to STA) and save user passwords only in volatile SRAM.',
          },
          {
            id: 'mask-rom-wifi',
            label:
              'Burn the user’s building SSID into factory Mask ROM and rely on Bluetooth Classic audio profiles.',
          },
          {
            id: 'sta-without-ap',
            label:
              'Connect in STA mode to no router at all so phones discover cloud endpoints via RS-485.',
          },
        ],
      },
      derivationSteps: [
        'In AP (Access Point) mode, ESP32 broadcasts its own SSID so a smartphone can browse its local config HTTP form.',
        'Saving user-supplied SSID/password in ESP32 NVS (Flash-backed key-value storage) ensures survival across power cycles; STA (Station) mode then connects through the local router.',
      ],
      takeaway: 'Use AP mode for local smartphone setup, NVS Flash for power-loss persistence, and STA mode for upstream router connectivity.',
    },
    {
      id: 'mp-m9-p2',
      moduleId: 'mp-m9',
      stepNumber: 2,
      category: 'guided',
      title: 'ESP32 ULP + Deep-Sleep Duty-Cycle Average Current (mA)',
      prompt:
        'A battery-powered ESP32 wakes once every 60 s to send an HTTP report (active Wi-Fi TX takes I_active = 120 mA for t_active = 1 s) and spends the remaining t_sleep = 59 s in ULP deep sleep drawing I_sleep = 0.15 mA. Compute the time-averaged current I_avg in mA (rounded to 2 decimal places).',
      formulaHint:
        'Use weighted average I_avg = (120 × 1 + 0.15 × 59) / (1 + 59) = (120 + 8.85) / 60.',
      inputLabel: 'Your answer',
      inputPlaceholder: 'Enter decimal value',
      answerSpec: {
        kind: 'numeric',
        expected: 2.15,
        tolerance: 0.03,
        canonicalDisplay: '2.15 mA (128.85 / 60)',
        scale: 'plain',
        commonMistakes: [
          {
            value: 60.08,
            tolerance: 0.2,
            diagnosis: '60.08 mA averages (120 + 0.15)/2 without weighting by active vs. sleep duration!',
          },
          {
            value: 2.0,
            tolerance: 0.02,
            diagnosis: '2.00 mA forgets the 0.15 mA × 59 s deep-sleep ULP contribution (+0.1475 mA).',
          },
        ],
      },
      derivationSteps: [
        'Total charge per 60 s cycle = (120 mA × 1 s) + (0.15 mA × 59 s) = 120 + 8.85 = 128.85 mA·s.',
        'Time-averaged current I_avg = 128.85 / 60 = 2.1475 ≈ 2.15 mA.',
      ],
      checkpoints: [
        {
          id: 'mp-m9-p2-s1',
          label: 'Deep-sleep charge per cycle: I_sleep × t_sleep',
          placeholder: 'e.g. 0.15 * 59',
          expected: 8.85,
          tolerance: 0.01,
          unit: 'mA·s',
          hint: 'Multiply 0.15 mA by 59 s to get 8.85 mA·s.',
        },
        {
          id: 'mp-m9-p2-s2',
          label: 'Total charge per 60 s cycle (active + sleep)',
          placeholder: 'e.g. 120 + 8.85',
          expected: 128.85,
          tolerance: 0.05,
          unit: 'mA·s',
          hint: 'Add active charge (120 × 1 = 120 mA·s) and sleep charge (8.85 mA·s) = 128.85 mA·s.',
        },
        {
          id: 'mp-m9-p2-s3',
          label: 'Time-averaged current I_avg = Q_total / 60',
          placeholder: 'e.g. 128.85/60',
          expected: 2.15,
          tolerance: 0.03,
          unit: 'mA',
          hint: 'Divide 128.85 mA·s by the 60 s cycle duration ≈ 2.15 mA.',
        },
      ],
      takeaway: 'Weighted duty-cycle averaging turns a 120 mA Wi-Fi radio burst into just 2.15 mA continuous equivalent.',
    },
    {
      id: 'mp-m9-p3',
      moduleId: 'mp-m9',
      stepNumber: 3,
      category: 'case-study',
      title: 'Bluetooth (BLE) vs. Wi-Fi HTTP Client–Server Selection',
      prompt:
        'Compare Bluetooth Low Energy (BLE) with Wi-Fi HTTP Client–Server when designing (A) a short-range phone-paired wearable alerting nearby users vs. (B) a smart-farm ESP32 pushing JSON rows every minute to a remote web API.',
      formulaHint:
        'BLE excels at short-range ultra-low-power phone pairing; Wi-Fi STA + HTTP Client POST connects directly through IP routers to web servers.',
      inputLabel: 'Your answer',
      inputPlaceholder: 'Select an option',
      answerSpec: {
        kind: 'choice',
        correctChoiceId: 'ble-wearable-wifi-http',
        choices: [
          {
            id: 'ble-wearable-wifi-http',
            label:
              'Pair (A) with BLE (short-range ultra-low-power GATT link to phone) and (B) with Wi-Fi STA acting as an HTTP Client POSTing JSON to the remote web server.',
          },
          {
            id: 'wifi-http-server-only',
            label:
              'Make the wearable run a continuous Wi-Fi HTTP Server and require the smart-farm ESP32 to stream raw BLE audio.',
          },
          {
            id: 'bluetooth-10km',
            label:
              'Use Bluetooth Classic directly to reach remote cloud HTTP URLs without any router.',
          },
          {
            id: 'http-in-spi',
            label:
              'Replace both BLE and Wi-Fi with synchronous SPI lines.',
          },
        ],
      },
      derivationSteps: [
        'BLE targets ~10 m smartphone peripherals (GATT characteristics) with milliwatt average draw.',
        'HTTP telemetry to a remote backend uses Wi-Fi STA where ESP32 is the HTTP Client issuing GET/POST requests; local browser dashboards make ESP32 act as an HTTP Server.',
      ],
      takeaway: 'Match BLE to local phone peripherals, Wi-Fi HTTP Client to remote server uploads, and Wi-Fi HTTP Server to local dashboards.',
    },
    MP_M9_IOT_WIRELESS_DESIGN,
  ],
  traps: [
    {
      id: 'mp-m9-t1',
      moduleId: 'mp-m9',
      title: 'Trap: Calling Wi-Fi / HTTP Requests Directly Inside an ISR',
      statement:
        'An external button interrupt must trigger an immediate HTTP cloud alert over Wi-Fi. A student puts `http.POST(...)` inside the `IRAM_ATTR` GPIO ISR. What happens when the button is pressed?',
      correctChoiceId: 'isr-wdt-panic',
      choices: [
        {
          id: 'isr-wdt-panic',
          label: 'The Interrupt Watchdog / FreeRTOS asserts and crashes — ISRs can only enqueue a message (`xQueueSendFromISR`) for a separate Wi-Fi task.',
        },
        {
          id: 'http-faster-in-isr',
          label: 'TCP packets transmit 10× faster inside an ISR because other tasks are paused.',
        },
        {
          id: 'no-effect-if-sta',
          label: 'It works cleanly as long as ESP32 runs in Station mode.',
        },
      ],
      explanation:
        'HTTP/TCP calls block on LWIP locks and network timeouts (tens to hundreds of milliseconds). Keep ISRs microsecond-short: post an event via `xQueueSendFromISR` or `vTaskNotifyGiveFromISR` to a wireless task.',
      examRule: 'Never run blocking Wi-Fi, BLE, or HTTP calls inside an ISR — always decouple through a FreeRTOS Queue or Task Notification.',
    },
    {
      id: 'mp-m9-t2',
      moduleId: 'mp-m9',
      title: 'Trap: ESP32 HTTP Server vs. Client & AP vs. STA Confusion',
      statement:
        'You connect ESP32 to your home router to fetch weather JSON from `api.open-meteo.com`. Which role pair describes the ESP32?',
      correctChoiceId: 'sta-http-client',
      choices: [
        {
          id: 'sta-http-client',
          label: 'Wi-Fi Station (STA) joining the router + HTTP Client sending a GET request.',
        },
        {
          id: 'ap-http-server',
          label: 'Wi-Fi Access Point (AP) + HTTP Server hosting `api.open-meteo.com`.',
        },
        {
          id: 'ble-http-router',
          label: 'Bluetooth GATT Server acting as a cellular router.',
        },
      ],
      explanation:
        'Joining an existing Wi-Fi router makes ESP32 a Station (STA); initiating an HTTP request to fetch or push data makes it the HTTP Client.',
      examRule: 'Joining a router = STA (Station); broadcasting your own SSID = AP. Requesting a remote API = HTTP Client; serving pages = HTTP Server.',
    },
  ],
};
