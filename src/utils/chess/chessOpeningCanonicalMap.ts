/**
 * Canonical ECO opening token normalizer derived from the 3,865-opening
 * CC0 `lichess-org/chess-openings` corpus and Chess.com URL slug quirks.
 *
 * Restores stripped apostrophes, possessives, hyphens, and dot abbreviations
 * while guarding plural piece nouns (e.g. "Four Knights Game", "Two Bishops").
 */

const APOSTROPHE_SINGLE_WORD_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  // Non-possessive apostrophes (Chess.com strips `'` without inserting a space)
  ['okelly', "O'Kelly"],
  ['osullivan', "O'Sullivan"],
  ['lhermet', "l'Hermet"],
  ['vant', "Van 't"],

  // Possessives from the 3,865 ECO corpus + Chess.com
  ['alapins', "Alapin's"],
  ['alekhines', "Alekhine's"],
  ['anderssens', "Anderssen's"],
  ['beginners', "Beginner's"],
  ['birds', "Bird's"],
  ['blackmars', "Blackmar's"],
  ['briggs', "Brigg's"],
  ['chigorins', "Chigorin's"],
  ['christiansens', "Christiansen's"],
  ['costas', "Costa's"],
  ['davids', "David's"],
  ['fools', "Fool's"],
  ['froms', "From's"],
  ['gellers', "Geller's"],
  ['grecos', "Greco's"],
  ['grobs', "Grob's"],
  ['keenes', "Keene's"],
  ['kings', "King's"],
  ['kramniks', "Kramnik's"],
  ['larsens', "Larsen's"],
  ['lions', "Lion's"],
  ['mengarinis', "Mengarini's"],
  ['monkeys', "Monkey's"],
  ['noahs', "Noah's"],
  ['owens', "Owen's"],
  ['patricks', "Patrick's"],
  ['peresypkins', "Peresypkin's"],
  ['petrovs', "Petrov's"],
  ['philidors', "Philidor's"],
  ['queens', "Queen's"],
  ['santasieres', "Santasiere's"],
  ['schillers', "Schiller's"],
  ['schwarzs', "Schwarz's"],
  ['simagins', "Simagin's"],
  ['sokolovs', "Sokolov's"],
  ['stauntons', "Staunton's"],
  ['timmans', "Timman's"],
  ['yepishins', "Yepishin's"],
];

const APOSTROPHE_SINGLE_WORD_MAP = new Map<string, string>(
  APOSTROPHE_SINGLE_WORD_ENTRIES
);

const SINGLE_WORD_APOSTROPHE_RE = new RegExp(
  `\\b(${APOSTROPHE_SINGLE_WORD_ENTRIES.map(([key]) => key).join('|')})\\b`,
  'gi'
);

const SPACED_APOSTROPHE_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bVan\s+t\b/gi, "Van 't"],
  [/\bO\s+Kelly\b/gi, "O'Kelly"],
  [/\bO\s+Sullivan\b/gi, "O'Sullivan"],
];

const HYPHENATED_PREFIX_RE =
  /\b(Anti|Semi|Neo|Pseudo|Anglo|Nimzo|Franco|Ultra)\s+([A-Za-z]+)/g;

const HYPHENATED_INDIAN_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bBogo\s+Indian\b/gi, 'Bogo-Indian'],
  [/\bCzech\s+Indian\b/gi, 'Czech-Indian'],
  [/\bBenoni\s+Indian\b/gi, 'Benoni-Indian'],
  [/\bDzindzi\s+Indian\b/gi, 'Dzindzi-Indian'],
  [/\bSpielmann\s+Indian\b/gi, 'Spielmann-Indian'],
  [/\bTartakower\s+Indian\b/gi, 'Tartakower-Indian'],
];

const HYPHENATED_NAMED_PAIRS: ReadonlyArray<readonly [string, string]> = [
  // Multi-word (apply before shorter pairs)
  ['Flohr Mikenas Carls', 'Flohr-Mikenas-Carls'],
  ['Bobotsov Korchnoi Petrosian', 'Bobotsov-Korchnoi-Petrosian'],
  ['Smyslov Breyer Zaitsev', 'Smyslov-Breyer-Zaitsev'],
  ['O O O', 'O-O-O'],

  // Two-word canonical ECO pairs
  ['Caro Kann', 'Caro-Kann'],
  ['Smith Morra', 'Smith-Morra'],
  ['Blackmar Diemer', 'Blackmar-Diemer'],
  ['Richter Rauzer', 'Richter-Rauzer'],
  ['Richter Veresov', 'Richter-Veresov'],
  ['Richter Grob', 'Richter-Grob'],
  ['Panov Botvinnik', 'Panov-Botvinnik'],
  ['Milner Barry', 'Milner-Barry'],
  ['Bronstein Larsen', 'Bronstein-Larsen'],
  ['Boden Kieseritzky', 'Boden-Kieseritzky'],
  ['Frankenstein Dracula', 'Frankenstein-Dracula'],
  ['Hamppe Allgaier', 'Hamppe-Allgaier'],
  ['Hamppe Meitner', 'Hamppe-Meitner'],
  ['Hamppe Muzio', 'Hamppe-Muzio'],
  ['Lasker Pelikan', 'Lasker-Pelikan'],
  ['Lasker Dunne', 'Lasker-Dunne'],
  ['Rapport Jobava', 'Rapport-Jobava'],
  ['Yusupov Rubinstein', 'Yusupov-Rubinstein'],
  ['Shirov Anand', 'Shirov-Anand'],
  ['Kramnik Shirov', 'Kramnik-Shirov'],
  ['Kasparov Petrosian', 'Kasparov-Petrosian'],
  ['Kasparov Vaganian', 'Kasparov-Vaganian'],
  ['Gligoric Taimanov', 'Gligoric-Taimanov'],
  ['Aronin Taimanov', 'Aronin-Taimanov'],
  ['Euwe Keres', 'Euwe-Keres'],
  ['Botvinnik Carls', 'Botvinnik-Carls'],
  ['Alapin Steinitz', 'Alapin-Steinitz'],
  ['Albin Chatard', 'Albin-Chatard'],
  ['Alekhine Chatard', 'Alekhine-Chatard'],
  ['Diemer Duhm', 'Diemer-Duhm'],
  ['Duz Khotimirsky', 'Duz-Khotimirsky'],
  ['Icelandic Palme', 'Icelandic-Palme'],
  ['Ilyin Zhenevsky', 'Ilyin-Zhenevsky'],
  ['Coca Cola', 'Coca-Cola'],
  ['Double Dutch', 'Double-Dutch'],
  ['Sveshnikov Jansa', 'Sveshnikov-Jansa'],
  ['Wade Smyslov', 'Wade-Smyslov'],
  ['Wade Tartakower', 'Wade-Tartakower'],
  ['Winckelmann Reimer', 'Winckelmann-Reimer'],
  ['Ponziani Steinitz', 'Ponziani-Steinitz'],
  ['Pirc Diemer', 'Pirc-Diemer'],
  ['Paulsen Basman', 'Paulsen-Basman'],
  ['Mikenas Carls', 'Mikenas-Carls'],
  ['Carls Bremen', 'Carls-Bremen'],
  ['Bremen Hort', 'Bremen-Hort'],
  ['Cochrane Anderssen', 'Cochrane-Anderssen'],
  ['Cochrane Shumov', 'Cochrane-Shumov'],
  ['Gibbins Weidenhagen', 'Gibbins-Weidenhagen'],
  ['Hartlaub Charlick', 'Hartlaub-Charlick'],
  ['Keres Parma', 'Keres-Parma'],
  ['Mason Keres', 'Mason-Keres'],
  ['Meitner Mieses', 'Meitner-Mieses'],
  ['Mortimer Evans', 'Mortimer-Evans'],
  ['Polerio Svedenborg', 'Polerio-Svedenborg'],
  ['Romanishin Psakhis', 'Romanishin-Psakhis'],
  ['Schulze Muller', 'Schulze-Muller'],
  ['Staunton Cochrane', 'Staunton-Cochrane'],
  ['Steinitz Rosenthal', 'Steinitz-Rosenthal'],
  ['Uhlmann Szabo', 'Uhlmann-Szabo'],
  ['Vitolins Adorjan', 'Vitolins-Adorjan'],
  ['Zvjaginsev Krasenkow', 'Zvjaginsev-Krasenkow'],
  ['O O', 'O-O'],
];

const HYPHENATED_PAIR_RULES: ReadonlyArray<readonly [RegExp, string]> =
  HYPHENATED_NAMED_PAIRS.map(([from, to]) => [
    new RegExp(`\\b${from.replace(/\s+/g, '\\s+')}\\b`, 'gi'),
    to,
  ]);

/**
 * Guarded possessive replacements for words that are also valid plurals
 * in standard opening names (e.g. "Four Knights Game", "Two Bishops").
 */
const GUARDED_KNIGHTS_RE = /\bKnights\b/g;
const KNIGHTS_PLURAL_PREFIX_RE = /\b(?:Two|Three|Four)\s+$/i;

const GUARDED_BISHOPS_RE = /\bBishops\b/g;
const BISHOPS_PLURAL_PREFIX_RE = /\bTwo\s+$/i;

export function applyCanonicalOpeningTokens(text: string): string {
  if (!text) return '';

  let result = text;

  for (const [pattern, replacement] of SPACED_APOSTROPHE_RULES) {
    result = result.replace(pattern, replacement);
  }

  result = result.replace(SINGLE_WORD_APOSTROPHE_RE, (match) => {
    return APOSTROPHE_SINGLE_WORD_MAP.get(match.toLowerCase()) ?? match;
  });

  result = result.replace(GUARDED_KNIGHTS_RE, (match, offset: number, full: string) => {
    const before = full.slice(0, offset);
    if (KNIGHTS_PLURAL_PREFIX_RE.test(before)) return match;
    return "Knight's";
  });

  result = result.replace(GUARDED_BISHOPS_RE, (match, offset: number, full: string) => {
    const before = full.slice(0, offset);
    if (BISHOPS_PLURAL_PREFIX_RE.test(before)) return match;
    return "Bishop's";
  });

  result = result.replace(HYPHENATED_PREFIX_RE, '$1-$2');

  for (const [pattern, replacement] of HYPHENATED_INDIAN_RULES) {
    result = result.replace(pattern, replacement);
  }

  for (const [pattern, replacement] of HYPHENATED_PAIR_RULES) {
    result = result.replace(pattern, replacement);
  }

  result = result.replace(/\bSt\s+George\b/gi, 'St. George');
  result = result.replace(/\bDr\s+/g, 'Dr. ');

  return result;
}
