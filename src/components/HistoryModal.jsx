import React, { useEffect, useMemo, useState } from 'react';
import { GitCompare, ArrowRight, Trash2, X, History } from 'lucide-react';
import { usePresence } from '../hooks/usePresence';

const SLOTS = [
  'Pages',
  'Features',
  'Content Owner',
  'Deadline',
  'Budget',
  'Definition of Done',
];

function getSlotStatus(analysis, slot) {
  const items = (analysis?.items || []).filter((i) => i.slot === slot);
  if (items.length === 0) return 'Missing';
  if (items.some((i) => i.status === 'Confirmed')) return 'Confirmed';
  if (items.some((i) => i.status === 'Unclear')) return 'Unclear';
  return items[0].status || 'Missing';
}

export default function HistoryModal({
  open,
  onClose,
  history = [],
  comparePair = null,
  onLoadHistoryItem,
  onDeleteHistoryItem,
  onClearHistory,
}) {
  const [baselineId, setBaselineId] = useState('');
  const [revisionId, setRevisionId] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const { mounted, closing } = usePresence(open, 190);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    if (comparePair?.baselineId && comparePair?.revisionId) {
      setBaselineId(comparePair.baselineId);
      setRevisionId(comparePair.revisionId);
    }
  }, [open, comparePair]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const effectiveBaselineId =
    baselineId || (history.length >= 2 ? history[1].id : history[0]?.id || '');
  const effectiveRevisionId =
    revisionId || (history.length >= 1 ? history[0].id : '');

  const baselineItem = useMemo(
    () => history.find((h) => h.id === effectiveBaselineId),
    [history, effectiveBaselineId]
  );
  const revisionItem = useMemo(
    () => history.find((h) => h.id === effectiveRevisionId),
    [history, effectiveRevisionId]
  );

  const deltaStats = useMemo(() => {
    if (!baselineItem?.analysis || !revisionItem?.analysis) return null;
    const before = baselineItem.analysis;
    const after = revisionItem.analysis;
    const scoreBefore = Number(before.clarity_score) || 0;
    const scoreAfter = Number(after.clarity_score) || 0;

    const blockersBefore = (before.client_questions || []).filter(
      (q) => q.priority === 'Blocker'
    ).length;
    const blockersAfter = (after.client_questions || []).filter(
      (q) => q.priority === 'Blocker'
    ).length;

    const hoursBefore = (before.deliverables_checklist || []).reduce(
      (s, c) => s + (Number(c.estimated_hours) || 0),
      0
    );
    const hoursAfter = (after.deliverables_checklist || []).reduce(
      (s, c) => s + (Number(c.estimated_hours) || 0),
      0
    );

    const slotTransitions = SLOTS.map((slot) => ({
      slot,
      from: getSlotStatus(before, slot),
      to: getSlotStatus(after, slot),
    }));

    return {
      scoreBefore,
      scoreAfter,
      scoreDiff: scoreAfter - scoreBefore,
      blockersBefore,
      blockersAfter,
      blockersDiff: blockersAfter - blockersBefore,
      hoursBefore,
      hoursAfter,
      hoursDiff: hoursAfter - hoursBefore,
      slotTransitions,
    };
  }, [baselineItem, revisionItem]);

  if (!mounted) return null;

  const handleConfirmClear = () => {
    onClearHistory?.();
    setBaselineId('');
    setRevisionId('');
    setConfirmClear(false);
  };

  return (
    <div
      className={`modal-backdrop ${closing ? 'is-closing' : 'is-open'}`}
      role="dialog"
      aria-modal="true"
      aria-label="History and Revision Comparison"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`modal-card history-modal ${closing ? 'is-closing' : 'is-open'}`}>
        <div className="modal-head">
          <div className="panel-title-group">
            <History size={17} />
            <h2>History &amp; Compare</h2>
            <span className="pill-badge">{history.length}</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close history window"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {history.length >= 2 && (
            <div className="compare-box">
              <div className="compare-header">
                <GitCompare size={16} />
                <h3>Revision Comparison &amp; Clarity Delta</h3>
              </div>

              <div className="compare-selectors">
                <label>
                  Baseline (Before)
                  <select
                    value={effectiveBaselineId}
                    onChange={(e) => setBaselineId(e.target.value)}
                  >
                    {history.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label} ({h.analysis?.clarity_score ?? 0}/100)
                      </option>
                    ))}
                  </select>
                </label>
                <ArrowRight size={16} className="compare-arrow" />
                <label>
                  Revision (After)
                  <select
                    value={effectiveRevisionId}
                    onChange={(e) => setRevisionId(e.target.value)}
                  >
                    {history.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label} ({h.analysis?.clarity_score ?? 0}/100)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {deltaStats && (
                <div className="delta-results">
                  <div className="delta-kpis">
                    <div className="kpi-card">
                      <span>Clarity Delta</span>
                      <strong
                        className={
                          deltaStats.scoreDiff >= 0 ? 'text-green' : 'text-red'
                        }
                      >
                        {deltaStats.scoreBefore} &rarr; {deltaStats.scoreAfter} (
                        {deltaStats.scoreDiff >= 0 ? '+' : ''}
                        {deltaStats.scoreDiff} pts)
                      </strong>
                    </div>
                    <div className="kpi-card">
                      <span>Blockers Resolved</span>
                      <strong>
                        {deltaStats.blockersBefore} &rarr;{' '}
                        {deltaStats.blockersAfter} (
                        {deltaStats.blockersDiff >= 0 ? '+' : ''}
                        {deltaStats.blockersDiff})
                      </strong>
                    </div>
                    <div className="kpi-card">
                      <span>Effort Shift</span>
                      <strong>
                        {deltaStats.hoursBefore}h &rarr; {deltaStats.hoursAfter}h (
                        {deltaStats.hoursDiff >= 0 ? '+' : ''}
                        {deltaStats.hoursDiff}h)
                      </strong>
                    </div>
                  </div>

                  <div className="compare-table-wrap">
                    <table className="compare-table">
                      <thead>
                        <tr>
                          <th>Slot</th>
                          <th>Before</th>
                          <th>After</th>
                          <th>Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deltaStats.slotTransitions.map((tr) => {
                          const rank = { Missing: 0, Unclear: 1, Confirmed: 2 };
                          const diff = rank[tr.to] - rank[tr.from];
                          const rowClass =
                            diff > 0
                              ? 'tr-improved'
                              : diff < 0
                              ? 'tr-regressed'
                              : '';
                          const changeLabel =
                            diff > 0
                              ? 'Improved'
                              : diff < 0
                              ? 'Regressed'
                              : 'Unchanged';

                          return (
                            <tr key={tr.slot} className={rowClass}>
                              <td className="cmp-slot">{tr.slot}</td>
                              <td>
                                <span
                                  className={`status-pill-sm status-${tr.from.toLowerCase()}`}
                                >
                                  {tr.from}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`status-pill-sm status-${tr.to.toLowerCase()}`}
                                >
                                  {tr.to}
                                </span>
                              </td>
                              <td className="cmp-change">{changeLabel}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="compare-hint">
            Saved Briefs ({history.length}) — click any snapshot to restore
          </p>
          <div className="history-list">
            {history.length === 0 ? (
              <div className="empty-tab">No saved briefs yet.</div>
            ) : (
              history.map((item) => (
                <div className="history-card" key={item.id}>
                  <div
                    className="history-main"
                    onClick={() => {
                      onLoadHistoryItem?.(item);
                      onClose?.();
                    }}
                  >
                    <div className="history-title-row">
                      <strong>{item.label}</strong>
                      <span className="history-score">
                        {item.analysis?.clarity_score ?? 0}/100
                      </span>
                    </div>
                    <div className="history-sub">
                      {item.analysis?.model_used || item.provider} &middot;{' '}
                      {new Date(item.savedAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-danger"
                    onClick={() => onDeleteHistoryItem?.(item.id)}
                    title="Delete snapshot"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>

          {history.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 8,
                paddingTop: 4,
              }}
            >
              {confirmClear ? (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={handleConfirmClear}
                  >
                    Confirm Clear All
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => setConfirmClear(true)}
                >
                  Clear All History
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}