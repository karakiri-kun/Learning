export type RustSpecimenKey =
  | 'rust-l1'
  | 'rust-l2'
  | 'rust-l3'
  | 'rust-l4'
  | 'rust-l5'
  | 'rust-l6'
  | 'rust-l7'
  | 'rust-l8'
  | 'rust-l9'
  | 'rust-l10'
  | 'rust-l11'
  | 'rust-l12'
  | 'rust-l13'
  | 'rust-l14';

export const RUST_LESSON_CARD_TITLE: Record<number, string> = {
  1: 'Bindings & Booleans',
  2: 'Numeric Types & Literals',
  3: 'Unicode Characters',
  4: 'Tuples & Unit Type',
  5: 'Fixed-Size Arrays',
  6: 'Type Casting (as)',
  7: 'Comparison Operators',
  8: 'Logical & Boolean Ops',
  9: 'Hex Nibbles & Fractions',
  10: 'Bit Shifts & .to_bits()',
  11: 'IEEE 754 Levels & Precision',
  12: 'Binary Interchange Layout',
  13: 'Subnormals & Signed Zeros',
  14: 'Infinities, NaNs & Cohorts',
};

export function resolveRustLessonSpecimenKey(lessonId: number): RustSpecimenKey {
  const clamped = Math.max(1, Math.min(14, Math.floor(lessonId)));
  return `rust-l${clamped}` as RustSpecimenKey;
}

export function renderRustLessonSpecimenSvg(lessonId: number) {
  const key = resolveRustLessonSpecimenKey(lessonId);
  switch (key) {
    case 'rust-l1':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="26" y="24" width="122" height="50" rx="6" fill="var(--course-accent)" fillOpacity="0.1" stroke="var(--course-accent)" strokeOpacity="0.55" />
          <text x="38" y="42" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">let ready: bool</text>
          <text x="38" y="61" fill="#34D399" fontSize="12" fontFamily="ui-monospace, monospace" fontWeight="600">= true;</text>
          <path d="M154 49H186" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
          <path d="M180 45L187 49L180 53" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="192" y="24" width="102" height="50" rx="6" fill="#34D399" fillOpacity="0.1" stroke="#34D399" strokeOpacity="0.5" />
          <text x="204" y="42" fill="#34D399" fontSize="8.5" fontFamily="ui-monospace, monospace">1 byte · stack</text>
          <text x="204" y="61" fill="currentColor" fillOpacity="0.88" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">0x01</text>
          <text x="160" y="102" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">Immutable Bindings · Shadowing · bool</text>
        </svg>
      );

    case 'rust-l2': {
      const bars = [
        { label: 'i8', w: 54, range: '-128..127', accent: false },
        { label: 'u16', w: 94, range: '0..65535', accent: false },
        { label: 'i32', w: 146, range: '32-bit signed', accent: true },
        { label: 'f64', w: 206, range: '64-bit IEEE float', accent: true },
      ];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          {bars.map((b, i) => (
            <g key={b.label} transform={`translate(22, ${14 + i * 24})`}>
              <text x="0" y="13" fill={b.accent ? 'var(--course-accent)' : 'currentColor'} fillOpacity={b.accent ? '1' : '0.7'} fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">{b.label}</text>
              <rect x="34" y="2" width={b.w} height="15" rx="3" fill={b.accent ? 'var(--course-accent)' : 'currentColor'} fillOpacity={b.accent ? '0.22' : '0.09'} stroke={b.accent ? 'var(--course-accent)' : 'currentColor'} strokeOpacity={b.accent ? '0.7' : '0.25'} />
              <text x={42 + b.w} y="13" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">{b.range}</text>
            </g>
          ))}
        </svg>
      );
    }

    case 'rust-l3': {
      const bytes = ['00', '00', '03', 'B1'];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="24" y="24" width="66" height="52" rx="7" fill="var(--course-accent)" fillOpacity="0.14" stroke="var(--course-accent)" strokeOpacity="0.65" />
          <text x="57" y="47" textAnchor="middle" fill="var(--course-accent)" fontSize="15" fontFamily="ui-monospace, monospace" fontWeight="700">'α'</text>
          <text x="57" y="66" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="8.5" fontFamily="ui-monospace, monospace">char</text>
          <path d="M98 50H126" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
          <path d="M120 46L127 50L120 54" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          {bytes.map((hex, i) => (
            <g key={i} transform={`translate(${134 + i * 42}, 32)`}>
              <rect width="36" height="36" rx="5" fill={i >= 2 ? 'var(--course-accent)' : 'currentColor'} fillOpacity={i >= 2 ? '0.18' : '0.05'} stroke={i >= 2 ? 'var(--course-accent)' : 'currentColor'} strokeOpacity={i >= 2 ? '0.65' : '0.22'} />
              <text x="18" y="22" textAnchor="middle" fill={i >= 2 ? 'var(--course-accent)' : 'currentColor'} fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">{hex}</text>
            </g>
          ))}
          <text x="160" y="102" textAnchor="middle" fill="currentColor" fillOpacity="0.58" fontSize="9" fontFamily="ui-monospace, monospace">4-Byte Unicode Scalar · U+03B1 ('α')</text>
        </svg>
      );
    }

    case 'rust-l4':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="26" y="28" width="268" height="46" rx="8" fill="currentColor" fillOpacity="0.03" stroke="var(--course-accent)" strokeOpacity="0.45" />
          <rect x="34" y="36" width="76" height="30" rx="5" fill="var(--course-accent)" fillOpacity="0.16" stroke="var(--course-accent)" strokeOpacity="0.6" />
          <rect x="122" y="36" width="76" height="30" rx="5" fill="#34D399" fillOpacity="0.14" stroke="#34D399" strokeOpacity="0.55" />
          <rect x="210" y="36" width="76" height="30" rx="5" fill="#FBBF24" fillOpacity="0.14" stroke="#FBBF24" strokeOpacity="0.55" />
          <text x="72" y="55" textAnchor="middle" fill="var(--course-accent)" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">42_i32</text>
          <text x="160" y="55" textAnchor="middle" fill="#34D399" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">3.14_f64</text>
          <text x="248" y="55" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">true</text>
          <text x="72" y="21" textAnchor="middle" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">tup.0</text>
          <text x="160" y="21" textAnchor="middle" fill="#34D399" fontSize="8.5" fontFamily="ui-monospace, monospace">tup.1</text>
          <text x="248" y="21" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="ui-monospace, monospace">tup.2</text>
          <text x="160" y="100" textAnchor="middle" fill="currentColor" fillOpacity="0.58" fontSize="9" fontFamily="ui-monospace, monospace">let (a, b, c) = tup; · unit () = 0 bytes</text>
        </svg>
      );

    case 'rust-l5': {
      const vals = ['10', '20', '30', '40'];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          {vals.map((v, i) => (
            <g key={v} transform={`translate(${40 + i * 60}, 32)`}>
              <text x="28" y="-8" textAnchor="middle" fill="currentColor" fillOpacity="0.52" fontSize="8.5" fontFamily="ui-monospace, monospace">[{i}]</text>
              <rect width="56" height="40" rx="5" fill={i === 2 ? 'var(--course-accent)' : 'currentColor'} fillOpacity={i === 2 ? '0.2' : '0.05'} stroke={i === 2 ? 'var(--course-accent)' : 'currentColor'} strokeOpacity={i === 2 ? '0.8' : '0.24'} />
              <text x="28" y="24" textAnchor="middle" fill={i === 2 ? 'var(--course-accent)' : 'currentColor'} fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">{v}</text>
            </g>
          ))}
          <text x="160" y="100" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">[i32; 4] · Contiguous Stack Layout</text>
        </svg>
      );
    }

    case 'rust-l6':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="22" y="30" width="52" height="36" rx="5" fill="#FB7185" fillOpacity="0.14" stroke="#FB7185" strokeOpacity="0.5" strokeDasharray="3 2" />
          <rect x="78" y="30" width="52" height="36" rx="5" fill="var(--course-accent)" fillOpacity="0.2" stroke="var(--course-accent)" strokeOpacity="0.7" />
          <text x="48" y="52" textAnchor="middle" fill="#FDA4AF" fontSize="10.5" fontFamily="ui-monospace, monospace">0x01</text>
          <text x="104" y="52" textAnchor="middle" fill="var(--course-accent)" fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">0x2C</text>
          <text x="76" y="22" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="8.5" fontFamily="ui-monospace, monospace">300_u16</text>
          <path d="M142 48H206" stroke="var(--course-accent)" strokeWidth="1.8" />
          <path d="M200 44L207 48L200 52" stroke="var(--course-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <text x="174" y="40" textAnchor="middle" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">as u8</text>
          <rect x="218" y="30" width="76" height="36" rx="5" fill="#34D399" fillOpacity="0.16" stroke="#34D399" strokeOpacity="0.65" />
          <text x="256" y="52" textAnchor="middle" fill="#34D399" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">44_u8</text>
          <text x="160" y="96" textAnchor="middle" fill="currentColor" fillOpacity="0.58" fontSize="9" fontFamily="ui-monospace, monospace">Explicit Cast · High Byte Truncated</text>
        </svg>
      );

    case 'rust-l7':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M30 58H290" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" />
          <line x1="112" y1="58" x2="224" y2="58" stroke="var(--course-accent)" strokeWidth="3" />
          <circle cx="112" cy="58" r="5" fill="var(--course-accent)" />
          <circle cx="224" cy="58" r="5" fill="#0B0D11" stroke="#34D399" strokeWidth="2" />
          <text x="112" y="38" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">a = 10</text>
          <text x="224" y="38" textAnchor="middle" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">b = 25</text>
          <text x="168" y="84" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace">a &lt;= x &amp;&amp; x &lt; b</text>
          <text x="160" y="105" textAnchor="middle" fill="currentColor" fillOpacity="0.52" fontSize="8.5" fontFamily="ui-monospace, monospace">==  !=  &lt;  &lt;=  &gt;  &gt;=  (same-type operands)</text>
        </svg>
      );

    case 'rust-l8':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="24" y="32" width="70" height="36" rx="6" fill="#FB7185" fillOpacity="0.15" stroke="#FB7185" strokeOpacity="0.6" />
          <text x="59" y="54" textAnchor="middle" fill="#FDA4AF" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">false</text>
          <path d="M94 50H136" stroke="var(--course-accent)" strokeWidth="1.6" />
          <rect x="136" y="32" width="48" height="36" rx="18" fill="var(--course-accent)" fillOpacity="0.16" stroke="var(--course-accent)" strokeWidth="1.7" />
          <text x="160" y="54" textAnchor="middle" fill="var(--course-accent)" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="700">&amp;&amp;</text>
          <rect x="224" y="32" width="72" height="36" rx="6" fill="currentColor" fillOpacity="0.04" stroke="currentColor" strokeOpacity="0.22" strokeDasharray="3 2" />
          <text x="260" y="54" textAnchor="middle" fill="currentColor" fillOpacity="0.4" fontSize="9.5" fontFamily="ui-monospace, monospace">skipped</text>
          <path d="M184 50H224" stroke="currentColor" strokeOpacity="0.22" strokeDasharray="3 2" />
          <path d="M59 68V90H254" stroke="#34D399" strokeWidth="1.6" />
          <text x="256" y="93" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">→ false</text>
          <text x="160" y="21" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">Short-Circuit Evaluation · ! · &amp;&amp; · ||</text>
        </svg>
      );

    case 'rust-l9':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <g transform="translate(36, 22)">
            <rect width="104" height="30" rx="5" fill="var(--course-accent)" fillOpacity="0.14" stroke="var(--course-accent)" strokeOpacity="0.6" />
            <text x="52" y="19" textAnchor="middle" fill="var(--course-accent)" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">1 0 1 0</text>
            <path d="M52 34V50" stroke="var(--course-accent)" strokeOpacity="0.6" />
            <text x="52" y="68" textAnchor="middle" fill="var(--course-accent)" fontSize="13" fontFamily="ui-monospace, monospace" fontWeight="700">0xA</text>
          </g>
          <g transform="translate(180, 22)">
            <rect width="104" height="30" rx="5" fill="#34D399" fillOpacity="0.14" stroke="#34D399" strokeOpacity="0.6" />
            <text x="52" y="19" textAnchor="middle" fill="#34D399" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">1 1 1 1</text>
            <path d="M52 34V50" stroke="#34D399" strokeOpacity="0.6" />
            <text x="52" y="68" textAnchor="middle" fill="#34D399" fontSize="13" fontFamily="ui-monospace, monospace" fontWeight="700">F</text>
          </g>
          <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.58" fontSize="9" fontFamily="ui-monospace, monospace">0b1010_1111 == 0xAF · 1.1₂ × 2⁻²</text>
        </svg>
      );

    case 'rust-l10': {
      const bits = ['0', '0', '1', '0', '1', '1', '0', '0'];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M232 22H94" stroke="var(--course-accent)" strokeWidth="1.6" />
          <path d="M101 18L93 22L101 26" stroke="var(--course-accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="164" y="16" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">&lt;&lt; 2  (×4)</text>
          {bits.map((b, i) => (
            <g key={i} transform={`translate(${44 + i * 30}, 36)`}>
              <rect width="24" height="32" rx="4" fill={b === '1' ? 'var(--course-accent)' : 'currentColor'} fillOpacity={b === '1' ? '0.2' : '0.05'} stroke={b === '1' ? 'var(--course-accent)' : 'currentColor'} strokeOpacity={b === '1' ? '0.7' : '0.2'} />
              <text x="12" y="20" textAnchor="middle" fill={b === '1' ? 'var(--course-accent)' : 'currentColor'} fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">{b}</text>
            </g>
          ))}
          <text x="160" y="96" textAnchor="middle" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace">(x.to_bits() &gt;&gt; 23) &amp; 0xFF</text>
        </svg>
      );
    }

    case 'rust-l11':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <text x="26" y="28" fill="currentColor" fillOpacity="0.6" fontSize="9" fontFamily="ui-monospace, monospace">ℝ (exact)</text>
          <path d="M92 25H290" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.6" />
          <circle cx="182" cy="25" r="3.5" fill="#FBBF24" />
          <path d="M182 32V62" stroke="#FBBF24" strokeDasharray="3 2" strokeWidth="1.4" />
          <text x="26" y="72" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">𝔽(2,p)</text>
          <path d="M92 69H290" stroke="var(--course-accent)" strokeOpacity="0.4" strokeWidth="1.4" />
          {[102, 134, 166, 198, 230, 262].map((x) => (
            <circle key={x} cx={x} cy="69" r={x === 166 ? '4.5' : '3'} fill={x === 166 ? 'var(--course-accent)' : '#38BDF8'} fillOpacity={x === 166 ? '1' : '0.55'} />
          ))}
          <text x="160" y="102" textAnchor="middle" fill="currentColor" fillOpacity="0.58" fontSize="9" fontFamily="ui-monospace, monospace">Radix β=2 · Precision p · [e_min, e_max]</text>
        </svg>
      );

    case 'rust-l12':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <text x="24" y="26" fill="#FB7185" fontSize="8.5" fontFamily="ui-monospace, monospace">S(1)</text>
          <text x="58" y="26" fill="#FBBF24" fontSize="8.5" fontFamily="ui-monospace, monospace">E (8b biased)</text>
          <text x="166" y="26" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">T (23b trailing)</text>
          <rect x="24" y="34" width="24" height="30" rx="4" fill="#FB7185" fillOpacity="0.2" stroke="#FB7185" strokeOpacity="0.65" />
          <rect x="54" y="34" width="102" height="30" rx="4" fill="#FBBF24" fillOpacity="0.18" stroke="#FBBF24" strokeOpacity="0.6" />
          <rect x="162" y="34" width="134" height="30" rx="4" fill="var(--course-accent)" fillOpacity="0.2" stroke="var(--course-accent)" strokeOpacity="0.7" />
          <text x="36" y="53" textAnchor="middle" fill="#FDA4AF" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">0</text>
          <text x="105" y="53" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">01111111</text>
          <text x="229" y="53" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">1.T · implicit 1</text>
          <text x="160" y="94" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9.5" fontFamily="ui-monospace, monospace">1.0_f32.to_bits() == 0x3F80_0000</text>
        </svg>
      );

    case 'rust-l13': {
      const subTicks = [28, 46, 64, 82, 100, 118, 136];
      const normTicks = [154, 178, 204, 240, 286];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="24" y="34" width="126" height="44" rx="6" fill="#FBBF24" fillOpacity="0.08" stroke="#FBBF24" strokeOpacity="0.28" strokeDasharray="3 3" />
          <path d="M22 64H298" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
          {subTicks.map((x) => (
            <g key={x}>
              <line x1={x} y1="53" x2={x} y2="75" stroke="#FBBF24" strokeWidth="1.5" />
              <circle cx={x} cy="64" r="2.2" fill="#FBBF24" />
            </g>
          ))}
          {normTicks.map((x) => (
            <g key={x}>
              <line x1={x} y1="46" x2={x} y2="82" stroke="var(--course-accent)" strokeWidth="1.8" />
              <circle cx={x} cy="64" r="3" fill="var(--course-accent)" />
            </g>
          ))}
          <text x="26" y="25" fill="#FDE68A" fontSize="8.5" fontFamily="ui-monospace, monospace">SUBNORMAL (E = 0)</text>
          <text x="294" y="25" textAnchor="end" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">NORMAL (2× step)</text>
          <text x="28" y="97" fill="currentColor" fillOpacity="0.6" fontSize="8.5" fontFamily="ui-monospace, monospace">±0.0</text>
          <text x="154" y="97" textAnchor="middle" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">f32::MIN_POSITIVE</text>
        </svg>
      );
    }

    case 'rust-l14': {
      const rows = [
        { label: 'E = 255, T = 0', val: 'f32::INFINITY', color: '#38BDF8' },
        { label: 'E = 255, T ≠ 0', val: 'f32::NAN (q/s)', color: '#FB7185' },
        { label: 'NaN == NaN', val: 'false (is_nan)', color: 'var(--course-accent)' },
      ];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          {rows.map((r, i) => (
            <g key={r.label} transform={`translate(22, ${18 + i * 30})`}>
              <rect width="276" height="23" rx="5" fill="currentColor" fillOpacity="0.035" stroke="currentColor" strokeOpacity="0.1" />
              <text x="12" y="15" fill="currentColor" fillOpacity="0.72" fontSize="9.5" fontFamily="ui-monospace, monospace">{r.label}</text>
              <text x="264" y="15" textAnchor="end" fill={r.color} fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">{r.val}</text>
            </g>
          ))}
        </svg>
      );
    }
  }
}
