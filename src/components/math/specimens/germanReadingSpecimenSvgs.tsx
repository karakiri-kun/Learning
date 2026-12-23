export function resolveGermanSpecimenKey(moduleId?: string): string {
  switch (moduleId) {
    case 'ger-m1':
      return 'ger-compounds';
    case 'ger-m2':
      return 'ger-v2';
    case 'ger-m3':
      return 'ger-cases';
    case 'ger-m4':
      return 'ger-adjectives';
    case 'ger-m5':
      return 'ger-prepositions';
    case 'ger-m6':
      return 'ger-prefixes';
    case 'ger-m7':
      return 'ger-past';
    case 'ger-m8':
      return 'ger-clauses';
    case 'ger-m9':
      return 'ger-reflexives';
    case 'ger-m10':
      return 'ger-overloaded';
    case 'ger-m11':
      return 'ger-passive';
    case 'ger-m12':
      return 'ger-konjunktiv';
    default:
      return 'ger-compounds';
  }
}

function renderBracketSpecimen(
  left: { text: string; tag: string; fill: string; stroke: string; label: string },
  mid: { text: string; tag: string; fill: string; stroke: string; label: string },
  right: { text: string; tag: string; fill: string; stroke: string; label: string },
  caption: string
) {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <rect x="16" y="32" width="90" height="38" rx="7" fill={left.fill} fillOpacity="0.16" stroke={left.stroke} strokeOpacity="0.6" />
      <text x="61" y="55" textAnchor="middle" fill={left.label} fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="700">{left.text}</text>
      <text x="61" y="23" textAnchor="middle" fill={left.stroke} fontSize="8.5" fontFamily="ui-monospace, monospace">{left.tag}</text>
      <rect x="114" y="32" width="92" height="38" rx="7" fill={mid.fill} fillOpacity="0.14" stroke={mid.stroke} strokeOpacity="0.55" />
      <text x="160" y="55" textAnchor="middle" fill={mid.label} fontSize="10" fontFamily="ui-monospace, monospace">{mid.text}</text>
      <text x="160" y="23" textAnchor="middle" fill={mid.stroke} fontSize="8.5" fontFamily="ui-monospace, monospace">{mid.tag}</text>
      <rect x="214" y="32" width="90" height="38" rx="7" fill={right.fill} fillOpacity="0.18" stroke={right.stroke} strokeOpacity="0.65" />
      <text x="259" y="55" textAnchor="middle" fill={right.label} fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="700">{right.text}</text>
      <text x="259" y="23" textAnchor="middle" fill={right.stroke} fontSize="8.5" fontFamily="ui-monospace, monospace">{right.tag}</text>
      <text x="160" y="96" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9" fontFamily="ui-monospace, monospace">{caption}</text>
    </svg>
  );
}

export function renderGermanSpecimenSvg(moduleId?: string) {
  if (moduleId === 'ger-m2') {
    return renderBracketSpecimen(
      { text: 'Heute', tag: 'SLOT 1', fill: '#FBBF24', stroke: '#FBBF24', label: '#FDE68A' },
      { text: 'fliegt', tag: 'V2 LOCK', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      { text: 'sie', tag: 'SUBJ', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      'Main V2 · Inverted V2 · Verb-Final'
    );
  }
  if (moduleId === 'ger-m3') {
    return renderBracketSpecimen(
      { text: 'Den Mann', tag: 'AKK OBJ', fill: '#FB7185', stroke: '#FB7185', label: '#FDA4AF' },
      { text: 'tötet', tag: 'V2 LOCK', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      { text: 'der Wolf', tag: 'NOM SUBJ', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      'Case endings override word order'
    );
  }
  if (moduleId === 'ger-m4') {
    return (
      <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
        <rect x="24" y="24" width="272" height="30" rx="6" fill="#FBBF24" fillOpacity="0.12" stroke="#FBBF24" strokeOpacity="0.45" />
        <text x="160" y="43" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontFamily="ui-monospace, monospace">ein schönes, gemaltes Bild</text>
        <rect x="24" y="66" width="272" height="30" rx="6" fill="#10B981" fillOpacity="0.14" stroke="#10B981" strokeOpacity="0.55" />
        <text x="160" y="85" textAnchor="middle" fill="#6EE7B7" fontSize="10.5" fontFamily="ui-monospace, monospace">ein schön gemaltes Bild</text>
        <text x="160" y="110" textAnchor="middle" fill="currentColor" fillOpacity="0.62" fontSize="8.5" fontFamily="ui-monospace, monospace">Adjective (-es) vs. Adverb (∅) · also = thus</text>
      </svg>
    );
  }
  if (moduleId === 'ger-m5') {
    return (
      <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
        <rect x="24" y="34" width="76" height="36" rx="7" fill="#F59E0B" fillOpacity="0.18" stroke="#F59E0B" strokeOpacity="0.65" />
        <text x="62" y="56" textAnchor="middle" fill="#FDE68A" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="700">beim</text>
        <path d="M108 52H134" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" />
        <rect x="142" y="34" width="154" height="36" rx="7" fill="#38BDF8" fillOpacity="0.14" stroke="#38BDF8" strokeOpacity="0.55" />
        <text x="219" y="56" textAnchor="middle" fill="#7DD3FC" fontSize="11" fontFamily="ui-monospace, monospace">Kaffeetrinken</text>
        <text x="160" y="96" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9.5" fontFamily="ui-monospace, monospace">prep+der (95% Dat) · vor=ago · seit=has been</text>
      </svg>
    );
  }
  if (moduleId === 'ger-m6') {
    return renderBracketSpecimen(
      { text: 'stellt', tag: 'STEM (V2)', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      { text: 'Theorie', tag: 'MIDDLE', fill: '#FBBF24', stroke: '#FBBF24', label: '#FDE68A' },
      { text: 'vor.', tag: 'PREFIX', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      'sollen = is said to · sein+zu = passive'
    );
  }
  if (moduleId === 'ger-m7') {
    return renderBracketSpecimen(
      { text: 'hat', tag: 'AUX (V2)', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      { text: 'gesehen', tag: 'GE- PP', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      { text: 'verstanden', tag: 'NO GE-', fill: '#FB7185', stroke: '#FB7185', label: '#FDA4AF' },
      'Perfekt → simple past · sprach → sprechen'
    );
  }
  if (moduleId === 'ger-m8') {
    return renderBracketSpecimen(
      { text: 'Der Traum,', tag: 'MAIN', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      { text: 'in dem …', tag: 'REL. V-END', fill: '#FBBF24', stroke: '#FBBF24', label: '#FDE68A' },
      { text: 'ist klar.', tag: 'MAIN END', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      'Commas = strict breaks · dessen/deren = whose'
    );
  }
  if (moduleId === 'ger-m9') {
    return renderBracketSpecimen(
      { text: 'Versteht', tag: 'V1 = IF', fill: '#FB7185', stroke: '#FB7185', label: '#FDA4AF' },
      { text: 'man …,', tag: 'COND.', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      { text: 'so erkennt', tag: 'THEN', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      'sich lassen = can be · erst = not until'
    );
  }
  if (moduleId === 'ger-m10') {
    return (
      <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
        <rect x="12" y="34" width="44" height="36" rx="7" fill="#38BDF8" fillOpacity="0.18" stroke="#38BDF8" strokeOpacity="0.65" />
        <text x="34" y="56" textAnchor="middle" fill="#7DD3FC" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="700">Die</text>
        <text x="34" y="24" textAnchor="middle" fill="#38BDF8" fontSize="8.5" fontFamily="ui-monospace, monospace">1</text>
        <rect x="62" y="34" width="84" height="36" rx="7" fill="#FBBF24" fillOpacity="0.14" stroke="#FBBF24" strokeOpacity="0.5" />
        <text x="104" y="56" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace">von Freud</text>
        <text x="104" y="24" textAnchor="middle" fill="#FBBF24" fontSize="8.5" fontFamily="ui-monospace, monospace">4 (LAST)</text>
        <rect x="152" y="34" width="80" height="36" rx="7" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeOpacity="0.6" />
        <text x="192" y="56" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontFamily="ui-monospace, monospace">veröffentl.</text>
        <text x="192" y="24" textAnchor="middle" fill="#10B981" fontSize="8.5" fontFamily="ui-monospace, monospace">3</text>
        <rect x="238" y="34" width="70" height="36" rx="7" fill="#38BDF8" fillOpacity="0.18" stroke="#38BDF8" strokeOpacity="0.65" />
        <text x="273" y="56" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="700">Deutung</text>
        <text x="273" y="24" textAnchor="middle" fill="#38BDF8" fontSize="8.5" fontFamily="ui-monospace, monospace">2 (JUMP)</text>
        <path d="M34 74 C90 94, 215 94, 273 74" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="160" y="106" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="8.5" fontFamily="ui-monospace, monospace">Wilson §27.4–8: 1 → 2 → 3 → 4</text>
      </svg>
    );
  }
  if (moduleId === 'ger-m11') {
    return renderBracketSpecimen(
      { text: 'ist', tag: 'AUX', fill: '#10B981', stroke: '#10B981', label: '#6EE7B7' },
      { text: 'erkannt', tag: 'PAST PART.', fill: '#FBBF24', stroke: '#FBBF24', label: '#FDE68A' },
      { text: 'worden', tag: '= BEEN', fill: '#FB7185', stroke: '#FB7185', label: '#FDA4AF' },
      'werden: become · will · passive · would'
    );
  }
  if (moduleId === 'ger-m12') {
    return renderBracketSpecimen(
      { text: 'sei / habe', tag: 'KONJ. I', fill: '#38BDF8', stroke: '#38BDF8', label: '#7DD3FC' },
      { text: 'erfülle', tag: 'REPORTED', fill: '#FBBF24', stroke: '#FBBF24', label: '#FDE68A' },
      { text: 'wäre / hätte', tag: 'KONJ. II', fill: '#FB7185', stroke: '#FB7185', label: '#FDA4AF' },
      'Indirect discourse vs. hypotheticals (Freud)'
    );
  }
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <rect x="26" y="34" width="128" height="38" rx="7" fill="#F59E0B" fillOpacity="0.14" stroke="#F59E0B" strokeOpacity="0.55" />
      <text x="90" y="57" textAnchor="middle" fill="#FDE68A" fontSize="11.5" fontFamily="ui-monospace, monospace">Kranken-</text>
      <rect x="164" y="34" width="128" height="38" rx="7" fill="#38BDF8" fillOpacity="0.18" stroke="#38BDF8" strokeOpacity="0.65" />
      <text x="228" y="57" textAnchor="middle" fill="#7DD3FC" fontSize="11.5" fontFamily="ui-monospace, monospace" fontWeight="700">-haus (das)</text>
      <text x="90" y="90" textAnchor="middle" fill="#FBBF24" fontSize="8.5" fontFamily="ui-monospace, monospace">MODIFIER</text>
      <text x="228" y="90" textAnchor="middle" fill="#38BDF8" fontSize="8.5" fontFamily="ui-monospace, monospace">HEAD GENDER</text>
    </svg>
  );
}
