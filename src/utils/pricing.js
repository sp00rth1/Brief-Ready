// Starting points only: adjust to your market
export const MARKET_TIERS = [
  { id: 'india-freelance', label: 'India Freelance', rateInr: 800 },
  { id: 'india-agency', label: 'India Agency', rateInr: 2000 },
  { id: 'global', label: 'Global', rateInr: 4000 },
];

// The less clear the brief, the bigger the ambiguity buffer
export function bufferForScore(score) {
  const s = Number(score) || 0;
  if (s >= 85) return 10;
  if (s >= 60) return 15;
  return 25;
}

export function effectiveBuffer(pricing, score) {
  return pricing?.customBufferPct ?? bufferForScore(score);
}
