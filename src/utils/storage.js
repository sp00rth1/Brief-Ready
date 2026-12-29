const HISTORY_KEY = 'briefready_history_v1';
const BYOK_KEY = 'briefready_byok_keys_v1';
const PRICING_KEY = 'briefready_pricing_v1';

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadByokKeys() {
  try {
    const raw = localStorage.getItem(BYOK_KEY);
    return raw ? JSON.parse(raw) : { gemini: '', chatgpt: '', claude: '' };
  } catch {
    return { gemini: '', chatgpt: '', claude: '' };
  }
}

export function saveByokKeys(keys) {
  try {
    localStorage.setItem(BYOK_KEY, JSON.stringify(keys));
  } catch {
    // Ignore
  }
}

export function loadPricingPrefs() {
  try {
    const raw = localStorage.getItem(PRICING_KEY);
    return raw
      ? JSON.parse(raw)
      : { currency: 'INR', hourlyRateInr: 1200, customBufferPct: null };
  } catch {
    return { currency: 'INR', hourlyRateInr: 1200, customBufferPct: null };
  }
}

export function savePricingPrefs(prefs) {
  try {
    localStorage.setItem(PRICING_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

const SLOTS = [
  'Pages',
  'Features',
  'Content Owner',
  'Deadline',
  'Budget',
  'Definition of Done',
];

function slotBestStatus(items, slot) {
  const matching = (items || []).filter((i) => i.slot === slot);
  if (matching.some((i) => i.status === 'Confirmed')) return 'Confirmed';
  if (matching.some((i) => i.status === 'Unclear')) return 'Unclear';
  return 'Missing';
}

const RANK = { Missing: 0, Unclear: 1, Confirmed: 2 };

export function computeRevisionDiff(beforeEntry, afterEntry) {
  if (!beforeEntry || !afterEntry) return null;

  const scoreBefore = beforeEntry.analysis?.clarity_score ?? 0;
  const scoreAfter = afterEntry.analysis?.clarity_score ?? 0;
  const scoreDelta = scoreAfter - scoreBefore;

  const slotTransitions = SLOTS.map((slot) => {
    const from = slotBestStatus(beforeEntry.analysis?.items, slot);
    const to = slotBestStatus(afterEntry.analysis?.items, slot);
    const direction =
      RANK[to] > RANK[from] ? 'improved' : RANK[to] < RANK[from] ? 'regressed' : 'unchanged';
    return { slot, from, to, direction };
  });

  const blockersBefore = (beforeEntry.analysis?.client_questions || []).filter(
    (q) => q.priority === 'Blocker'
  ).length;
  const blockersAfter = (afterEntry.analysis?.client_questions || []).filter(
    (q) => q.priority === 'Blocker'
  ).length;

  const vagueBefore = (beforeEntry.analysis?.vague_phrases || []).length;
  const vagueAfter = (afterEntry.analysis?.vague_phrases || []).length;

  const hoursBefore = (beforeEntry.analysis?.deliverables_checklist || []).reduce(
    (sum, d) => sum + (Number(d.estimated_hours) || 0),
    0
  );
  const hoursAfter = (afterEntry.analysis?.deliverables_checklist || []).reduce(
    (sum, d) => sum + (Number(d.estimated_hours) || 0),
    0
  );

  const beforeDeliverables = new Set(
    (beforeEntry.analysis?.deliverables_checklist || []).map((d) => d.text.toLowerCase())
  );
  const afterDeliverables = new Set(
    (afterEntry.analysis?.deliverables_checklist || []).map((d) => d.text.toLowerCase())
  );

  const addedDeliverables = (afterEntry.analysis?.deliverables_checklist || [])
    .filter((d) => !beforeDeliverables.has(d.text.toLowerCase()))
    .map((d) => d.text);

  const removedDeliverables = (beforeEntry.analysis?.deliverables_checklist || [])
    .filter((d) => !afterDeliverables.has(d.text.toLowerCase()))
    .map((d) => d.text);

  return {
    scoreBefore,
    scoreAfter,
    scoreDelta,
    slotTransitions,
    blockersBefore,
    blockersAfter,
    blockersResolved: blockersBefore - blockersAfter,
    vagueBefore,
    vagueAfter,
    hoursBefore,
    hoursAfter,
    hoursDelta: hoursAfter - hoursBefore,
    addedDeliverables,
    removedDeliverables,
  };
}
