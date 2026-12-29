const SLOTS = ['Pages', 'Features', 'Content Owner', 'Deadline', 'Budget', 'Definition of Done'];

// "Ready" means nothing is left to ask: high score, every slot confirmed, no blockers
function isFullyReady(analysis) {
  const items = analysis?.items || [];
  return (
    Number(analysis?.clarity_score) >= 85 &&
    SLOTS.every((slot) => items.some((i) => i.slot === slot && i.status === 'Confirmed')) &&
    !(analysis?.client_questions || []).some((q) => q.priority === 'Blocker')
  );
}

export function getReadinessGate(analysis) {
  if (isFullyReady(analysis)) {
    return { label: 'Ready to start', badge: 'READY', tone: 'score-good', bg: [220, 252, 231], fg: [21, 128, 61] };
  }
  if (Number(analysis?.clarity_score) >= 60) {
    return {
      label: 'Conditional — Assumptions Listed',
      badge: 'CONDITIONAL',
      tone: 'score-mid',
      bg: [254, 243, 199],
      fg: [180, 83, 9],
    };
  }
  return { label: 'Do not quote yet', badge: 'DRAFT', tone: 'score-low', bg: [254, 226, 226], fg: [185, 28, 28] };
}
