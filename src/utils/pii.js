// Keep these patterns in step with briefready/pii.py
const PATTERNS = [
  ['EMAIL', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
  ['API_KEY', /\b(?:sk-|AIza|AQ\.|ghp_|xox[baprs]-)[A-Za-z0-9_-]{12,}/g],
  ['PAN', /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g],
  ['PHONE', /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/g],
];

export function redactSensitive(text) {
  let count = 0;
  let out = text || '';
  for (const [type, pattern] of PATTERNS) {
    out = out.replace(pattern, (match) => {
      if (type === 'PHONE' && match.replace(/\D/g, '').length < 10) return match;
      count += 1;
      const lead = match.match(/^\s*/)[0];
      return `${lead}[REDACTED_${type}]`;
    });
  }
  return { text: out, count };
}
