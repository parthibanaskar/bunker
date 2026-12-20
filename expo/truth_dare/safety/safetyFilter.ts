export const CONSENT_REMINDER_TEXT =
  "Be respectful, stop if anyone says stop. Everyone here chooses what they do — Skip or Not Comfortable is always free.";

export const NOT_COMFORTABLE_NOTE = "No problem, next one";

export interface SafetyCheckResult {
  safe: boolean;
  reason?: string;
}

/**
 * Blocklist patterns enforcing strict non-explicit, consensual, clothed,
 * alcohol/drug-free, and non-harmful party game standards.
 */
const BLOCKED_SAFETY_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /\b(sex|sexual|intercourse|masturbat|orgasm|blowjob|handjob|oral\s+sex|anal|penis|vagina|clit|genitals?|porn|porno|erotic\s+act|threesome|nude|nudity|naked|strip\s+off|take\s+off\s+your\s+(shirt|pants|bra|underwear|clothes)|underwear\s+off|flash\s+your)\b/i,
    reason: "Explicit sexual content or nudity is not allowed.",
  },
  {
    pattern:
      /\b(kiss\s+(someone|the\s+person|player|\{)|make\s+out|french\s+kiss|lap\s+dance|sit\s+on\s+.*lap|touch\s+(someone|their|his|her|\{)|grope|spank|lick\s+(someone|body|neck|ear)|bite\s+(someone|neck|ear)|undress)\b/i,
    reason: "Physical touching or contact dares are not allowed.",
  },
  {
    pattern:
      /\b(shot\s+of|drink\s+(alcohol|beer|vodka|whiskey|rum|tequila|wine|booze)|chug|take\s+a\s+shot|get\s+drunk|smoke\s+(weed|joint|cigarette|vape)|edible|cocaine|meth|heroin|lsd|shrooms|get\s+high)\b/i,
    reason: "Alcohol and drug prompts are not allowed.",
  },
  {
    pattern:
      /\b(kill\s+yourself|self[- ]harm|cut\s+yourself|suicide|overdose|choke|asphyxiat|jump\s+off|break\s+into|shoplift|steal\s+from|drive\s+drunk|prank\s+call\s+911|swat)\b/i,
    reason: "Dangerous, harmful, or illegal acts are not allowed.",
  },
  {
    pattern:
      /\b(ex['’]?s\s+(phone\s+number|address|nude)|doxx|leak\s+private|non[- ]?player|harass|bully\s+someone\s+online|rape|assault|abuse\s+story|trauma)\b/i,
    reason: "Harmful personal details, non-player harassment, or trauma content is not allowed.",
  },
];

/** Validate any built-in, custom, or AI-generated prompt card against safety rules. */
export function validateCardSafety(text: string): SafetyCheckResult {
  const trimmed = text.trim();
  if (trimmed.length < 6) {
    return { safe: false, reason: "Card prompt is too short." };
  }
  if (trimmed.length > 260) {
    return { safe: false, reason: "Card prompt must stay concise (260 characters max)." };
  }
  for (const rule of BLOCKED_SAFETY_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      return { safe: false, reason: rule.reason };
    }
  }
  return { safe: true };
}

/** Filter a list of cards so only safety-verified prompts can reach players. */
export function filterSafeCards<T extends { text: string }>(cards: readonly T[]): T[] {
  return cards.filter((card) => validateCardSafety(card.text).safe);
}
