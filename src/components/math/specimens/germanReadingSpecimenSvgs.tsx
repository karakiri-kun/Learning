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
    default:
      return 'ger-compounds';
  }
}

export function renderGermanSpecimenSvg(moduleId?: string) {
  if (moduleId === 'ger-m2') {
    return (
      <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
        <rect x="18" y="34" width="76" height="36" rx="7" fill="#FBBF24" fillOpacity="0.14" stroke="#FBBF24" strokeOpacity="0.55" />
        <text x="56" y="56" textAnchor="middle" fill="#FDE68A" fontSize="11" fontFamily="ui-monospace, monospace">Heute</text>
        <rect x="104" y="34" width="76" height="36" rx="7" fill="#10B981" fillOpacity="0.18" stroke="#10B981" strokeOpacity="0.65" />
        <text x="142" y="56" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="700">fliegt</text>
        <rect x="190" y="34" width="54" height="36" rx="7" fill="#38BDF8" fillOpacity="0.14" stroke="#38BDF8" strokeOpacity="0.55" />
        <text x="217" y="56" textAnchor="middle" fill="#7DD3FC" fontSize="11" fontFamily="ui-monospace, monospace">sie</text>
        <text x="56" y="24" textAnchor="middle" fill="#FBBF24" fontSize="8.5" fontFamily="ui-monospace, monospace">SLOT 1</text>
        <text x="142" y="24" textAnchor="middle" fill="#10B981" fontSize="8.5" fontFamily="ui-monospace, monospace">V2 LOCK</text>
        <text x="217" y="24" textAnchor="middle" fill="#38BDF8" fontSize="8.5" fontFamily="ui-monospace, monospace">SUBJ</text>
        <text x="160" y="96" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9.5" fontFamily="ui-monospace, monospace">Main V2 · Inverted V2 · Verb-Final</text>
      </svg>
    );
  }
  if (moduleId === 'ger-m3') {
    return (
      <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
        <rect x="20" y="34" width="90" height="38" rx="7" fill="#FB7185" fillOpacity="0.14" stroke="#FB7185" strokeOpacity="0.55" />
        <text x="65" y="57" textAnchor="middle" fill="#FDA4AF" fontSize="11" fontFamily="ui-monospace, monospace">Den Mann</text>
        <rect x="122" y="34" width="76" height="38" rx="7" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeOpacity="0.55" />
        <text x="160" y="57" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontFamily="ui-monospace, monospace">tötet</text>
        <rect x="210" y="34" width="90" height="38" rx="7" fill="#38BDF8" fillOpacity="0.16" stroke="#38BDF8" strokeOpacity="0.65" />
        <text x="255" y="57" textAnchor="middle" fill="#7DD3FC" fontSize="11" fontFamily="ui-monospace, monospace">der Wolf</text>
        <text x="65" y="90" textAnchor="middle" fill="#FB7185" fontSize="9" fontFamily="ui-monospace, monospace">AKK OBJ</text>
        <text x="255" y="90" textAnchor="middle" fill="#38BDF8" fontSize="9" fontFamily="ui-monospace, monospace">NOM SUBJ</text>
      </svg>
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
