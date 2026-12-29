import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  Plus,
  Trash2,
  Copy,
  Mail,
  MessageCircle,
  GitCompare,
  ChevronDown,
  ChevronUp,
  Save,
  ShieldAlert,
  Wand2,
} from 'lucide-react';
import {
  CURRENCIES,
  convertFromInr,
  formatMoney,
  getCurrencyMeta,
} from '../utils/currencies';
import { MARKET_TIERS, bufferForScore, effectiveBuffer } from '../utils/pricing';
import { formatReplyForDisplay } from '../utils/pdfExport';
import { getReadinessGate } from '../utils/readiness';
import PRDTab from './PRDTab';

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

function getSlotSummary(analysis, slot) {
  const items = (analysis?.items || []).filter((i) => i.slot === slot);
  if (!items.length) return 'Not found in the message';
  return items.map((it) => it.item || it.value || it.text).filter(Boolean).join(', ');
}

function getSlotQuotes(analysis, slot) {
  return (analysis?.items || [])
    .filter((i) => i.slot === slot)
    .map((it) => it.exact_quote || it.source_quote)
    .filter(Boolean);
}

export default function AnalysisPanel({
  analysis,
  onUpdateAnalysis,
  checklist,
  onUpdateChecklist,
  scopeFilter = 'full',
  onChangeScopeFilter,
  clientMode = 'guided',
  requestedProgram = '',
  replyText,
  onChangeReply,
  pricing,
  onChangePricing,
  fxInfo,
  onRefreshFx,
  onFocusQuote,
  history,
  onOpenHistory,
  onSaveSnapshot,
  sensitiveCount = 0,
  onRedactSensitive,
  onAnalyzeRevision,
  rawText = '',
  loading = false,
  activeTab = 'brief',
  onTabChange,
  onNotify,
}) {
  const [showAudit, setShowAudit] = useState(false);
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [newItemText, setNewItemText] = useState('');

  const currency = pricing?.currency || 'INR';
  const hourlyRateInr = Number(pricing?.hourlyRateInr) || 1200;
  const bufferPct = effectiveBuffer(pricing, analysis?.clarity_score);

  const rateInSelected = convertFromInr(hourlyRateInr, currency, fxInfo);
  const oneUnitInInr =
    currency === 'INR'
      ? 1
      : 1 / Math.max(convertFromInr(1, currency, fxInfo), 1e-9);

  const visibleChecklist = useMemo(() => {
    const list = checklist || [];
    if (scopeFilter === 'mvp') {
      return list.filter((c) => (c.scope_tier || 'mvp') === 'mvp');
    }
    return list;
  }, [checklist, scopeFilter]);

  const totalHours = visibleChecklist.reduce(
    (sum, item) => sum + (Number(item.estimated_hours) || 0),
    0
  );
  const baseTotal = totalHours * rateInSelected;
  const bufferedTotal = baseTotal * (1 + bufferPct / 100);

  const formattedReply = useMemo(
    () => formatReplyForDisplay(replyText || ''),
    [replyText]
  );
  const trimmedReply = formattedReply.trim();

  const slotGroups = useMemo(() => {
    const groups = { Confirmed: [], Unclear: [], Missing: [] };
    SLOTS.forEach((slot) => {
      const status = getSlotStatus(analysis, slot);
      const bucket = groups[status] ? status : 'Missing';
      groups[bucket].push({
        slot,
        status: bucket,
        summary: getSlotSummary(analysis, slot),
        quotes: getSlotQuotes(analysis, slot),
      });
    });
    return groups;
  }, [analysis]);

  const handleCopyBrief = async () => {
    if (!analysis) return;
    const lines = [
      analysis.project_title || 'Project Scope Brief',
      `Clarity Score: ${analysis.clarity_score ?? 0}/100`,
      '',
      analysis.summary || '',
      '',
      'Confirmed:',
      ...(slotGroups.Confirmed.length
        ? slotGroups.Confirmed.map((s) => `- ${s.slot}: ${s.summary}`)
        : ['- None yet']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify?.('Copied draft brief to clipboard');
    } catch {
      onNotify?.('Could not copy automatically');
    }
  };

  const handleCopyReply = async () => {
    if (!trimmedReply) return;
    try {
      await navigator.clipboard.writeText(trimmedReply);
      onNotify?.('Copied reply draft to clipboard');
    } catch {
      onNotify?.('Could not copy automatically — please select and copy');
    }
  };

  const handleOpenEmail = () => {
    if (!trimmedReply) return;
    const subject = encodeURIComponent(
      `${analysis?.project_title || 'Project Scope'} — Clarifying Questions`
    );
    const body = encodeURIComponent(trimmedReply);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const handleOpenWhatsApp = () => {
    if (!trimmedReply) return;
    const text = encodeURIComponent(trimmedReply);
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleAddDeliverable = () => {
    const text = newItemText.trim();
    if (!text) return;
    const next = [
      ...(checklist || []),
      {
        id: `item-${Date.now()}`,
        text,
        category: 'General',
        estimated_hours: 4,
        scope_tier: scopeFilter === 'mvp' ? 'mvp' : 'v2',
      },
    ];
    onUpdateChecklist(next);
    setNewItemText('');
  };

  const handleUpdateItemById = (id, field, value) => {
    const next = (checklist || []).map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    );
    onUpdateChecklist(next);
  };

  const handleRemoveItemById = (id) => {
    onUpdateChecklist((checklist || []).filter((item) => item.id !== id));
  };

  const handleRunRevision = () => {
    const note = revisionNote.trim();
    if (!note || !onAnalyzeRevision) return;
    const combined = `${rawText.trim()}\n\n--- Client Follow-up ---\n${note}`;
    setRevisionNote('');
    setShowRevisionBox(false);
    onAnalyzeRevision(combined);
  };

  const handlePrdFieldChange = (field, value) => {
    onUpdateAnalysis?.((prev) =>
      prev ? { ...prev, prd: { ...(prev.prd || {}), [field]: value } } : prev
    );
  };

  const score = Math.max(0, Math.min(100, Number(analysis?.clarity_score) || 0));
  const scoreClass =
    score >= 75 ? 'score-good' : score >= 50 ? 'score-mid' : 'score-low';
  const gate = getReadinessGate(analysis);
  const currencyMeta = getCurrencyMeta(currency);

  return (
    <div className="results-stack">
      <div className="results-top-actions">
        <button
          type="button"
          data-tour="audit-toggle"
          className="btn btn-ghost audit-toggle-btn"
          onClick={() => setShowAudit((s) => !s)}
          disabled={!analysis}
        >
          <span>
            {showAudit ? 'Hide Requirements Audit' : 'View Requirements Audit'}
          </span>
          {showAudit ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        <div className="results-right-actions">
          {analysis && (
            <span className="badge badge-model">
              <Sparkles size={12} />
              <span>
                {analysis.model_used || 'Auto'} &middot; {gate.badge}
              </span>
            </span>
          )}

          {sensitiveCount > 0 && (
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={onRedactSensitive}
            >
              <ShieldAlert size={14} />
              <span>Redact PII ({sensitiveCount})</span>
            </button>
          )}

          {analysis && (
            <button
              type="button"
              data-tour="save-btn"
              className="btn btn-ghost"
              onClick={onSaveSnapshot}
            >
              <Save size={14} />
              <span>Save Version</span>
            </button>
          )}
        </div>
      </div>

      {showAudit && analysis && (
        <section className="panel audit-drawer">
          <div className="audit-drawer-head">
            <h2>Requirements audit</h2>
            <span className="audit-sub">
              Click any exact client quote to jump back to it in the message
            </span>
          </div>

          {(['Confirmed', 'Unclear', 'Missing']).map((group) => {
            const list = slotGroups[group];
            if (!list.length) return null;
            const pillClass =
              group === 'Confirmed'
                ? 'group-pill-confirmed'
                : group === 'Unclear'
                ? 'group-pill-unclear'
                : 'group-pill-missing';

            return (
              <div className="audit-group" key={group}>
                <span className={`group-pill ${pillClass}`}>{group}</span>
                <div className="audit-grid">
                  {list.map((entry) => (
                    <div className="audit-slot-card" key={entry.slot}>
                      <div className="audit-slot-title">{entry.slot}</div>
                      <div className="audit-slot-val">{entry.summary}</div>
                      {entry.quotes.length > 0 && (
                        <div className="audit-quotes">
                          {entry.quotes.map((q, idx) => (
                            <button
                              key={idx}
                              type="button"
                              className="audit-quote-line"
                              onClick={() => onFocusQuote?.(q)}
                            >
                              &ldquo;{q}&rdquo;
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <div className="results-two-col">
        <section className="panel brief-col-card" data-tour="brief-card">
          <div className="card-heading-row">
            <h2>Draft brief &amp; checklist</h2>
          </div>

          {analysis ? (
            <>
              <div className="clarity-header-block">
                <div className="clarity-label-row">
                  <span className="clarity-label">Scope clarity score</span>
                  <span className="clarity-big-score">
                    <strong>{score}</strong>
                    <span>/100</span>
                  </span>
                </div>
                <div className="score-bar-track clarity-track">
                  <div
                    className={`score-bar-fill ${scoreClass}`}
                    style={{ width: `${score}%` }}
                  />
                </div>
                <span className={`readiness-pill readiness-${gate.tone}`}>
                  {gate.label}
                </span>
              </div>

              <div className="stat-trio">
                <div className="stat-box">
                  <strong>{slotGroups.Confirmed.length}</strong>
                  <span>Confirmed</span>
                </div>
                <div className="stat-box">
                  <strong>{slotGroups.Unclear.length}</strong>
                  <span>Unclear</span>
                </div>
                <div className="stat-box">
                  <strong>{slotGroups.Missing.length}</strong>
                  <span>Missing</span>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-banner">
              <p>No active brief loaded. Open History above to restore a saved snapshot.</p>
            </div>
          )}

          <div className="pill-tabs" data-tour="result-tabs">
            <button
              type="button"
              className={activeTab === 'brief' ? 'active' : ''}
              onClick={() => onTabChange?.('brief')}
            >
              Draft Brief
            </button>
            <button
              type="button"
              data-tour="prd-tab"
              className={activeTab === 'prd' ? 'active' : ''}
              onClick={() => onTabChange?.('prd')}
            >
              Project Plan
            </button>
            <button
              type="button"
              className={activeTab === 'checklist' ? 'active' : ''}
              onClick={() => onTabChange?.('checklist')}
            >
              Checklist &amp; Pricing
            </button>
            <button
              type="button"
              className={activeTab === 'questions' ? 'active' : ''}
              onClick={() => onTabChange?.('questions')}
            >
              Questions
              {analysis?.client_questions?.length ? (
                <span className="tab-count">{analysis.client_questions.length}</span>
              ) : null}
            </button>
          </div>

          <div className="results-tab-body">
            {activeTab === 'brief' &&
              (analysis ? (
                <div className="draft-summary-pane">
                  <div className="draft-summary-head">
                    <span className="section-kicker">Project summary</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleCopyBrief}
                    >
                      <Copy size={13} />
                      <span>Copy brief</span>
                    </button>
                  </div>

                  <h3 className="draft-proj-title">
                    {analysis.project_title || 'Project Scope Brief'}
                  </h3>
                  <p className="draft-proj-desc">
                    {analysis.summary || 'No summary provided.'}
                  </p>

                  <div className="draft-chip-group">
                    <span className="section-kicker">Confirmed</span>
                    <div className="status-chip-row">
                      {slotGroups.Confirmed.length > 0 ? (
                        slotGroups.Confirmed.map((s) => (
                          <span key={s.slot} className="status-chip chip-confirmed">
                            <i className="chip-dot dot-green" />
                            {s.slot}: {s.summary}
                          </span>
                        ))
                      ) : (
                        <span className="muted-inline">None confirmed yet</span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty-tab">Analyze a brief first.</div>
              ))}

            {activeTab === 'prd' && (
              <PRDTab
                analysis={analysis}
                checklist={checklist}
                clientMode={clientMode}
                requestedProgram={requestedProgram}
                scopeFilter={scopeFilter}
                onChangePrdField={handlePrdFieldChange}
              />
            )}

            {activeTab === 'checklist' &&
              (analysis ? (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                      gap: 8,
                    }}
                  >
                    <span className="section-kicker">Scope tier</span>
                    <div className="segmented">
                      <button
                        type="button"
                        className={scopeFilter === 'mvp' ? 'active' : ''}
                        onClick={() => onChangeScopeFilter?.('mvp')}
                      >
                        MVP Only
                      </button>
                      <button
                        type="button"
                        className={scopeFilter === 'full' ? 'active' : ''}
                        onClick={() => onChangeScopeFilter?.('full')}
                      >
                        Full v1
                      </button>
                    </div>
                  </div>

                  <div className="pricing-controls">
                    <div className="control-box">
                      <label htmlFor="currency-select">Currency</label>
                      <select
                        id="currency-select"
                        className="currency-select"
                        value={currency}
                        onChange={(e) =>
                          onChangePricing({ ...pricing, currency: e.target.value })
                        }
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="control-box">
                      <label>Hourly Rate (INR)</label>
                      <select
                        className="currency-select"
                        aria-label="Market tier"
                        value={MARKET_TIERS.find((t) => t.rateInr === hourlyRateInr)?.id || ''}
                        onChange={(e) => {
                          const tier = MARKET_TIERS.find((t) => t.id === e.target.value);
                          if (tier) onChangePricing({ ...pricing, hourlyRateInr: tier.rateInr });
                        }}
                      >
                        <option value="">Custom rate</option>
                        {MARKET_TIERS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="100"
                        value={hourlyRateInr}
                        onChange={(e) =>
                          onChangePricing({
                            ...pricing,
                            hourlyRateInr: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>

                    <div className="control-box">
                      <label>Buffer (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={pricing?.customBufferPct ?? ''}
                        placeholder={`Auto: ${bufferForScore(analysis?.clarity_score)}`}
                        onChange={(e) =>
                          onChangePricing({
                            ...pricing,
                            customBufferPct: e.target.value === '' ? null : Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>

                    <div className="fx-box">
                      <span className="qs-label">Live FX Rate</span>
                      <span className="fx-rate">
                        {currency === 'INR'
                          ? `1 USD = ₹${(Number(fxInfo?.rate) || 85).toFixed(2)}`
                          : `1 ${currencyMeta.code} = ₹${oneUnitInInr.toFixed(2)}`}
                      </span>
                      <div className="fx-meta">
                        <span>{fxInfo?.source || 'default'}</span>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={onRefreshFx}
                          title="Refresh FX rates"
                        >
                          <RefreshCw size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="quote-summary-card">
                    <div>
                      <span className="qs-label">Total Effort</span>
                      <strong>{totalHours} hrs</strong>
                    </div>
                    <div>
                      <span className="qs-label">Base Estimate</span>
                      <strong>{formatMoney(baseTotal, currency)}</strong>
                    </div>
                    <div>
                      <span className="qs-label">With +{bufferPct}% Buffer</span>
                      <strong className="qs-highlight">
                        {formatMoney(bufferedTotal, currency)}
                      </strong>
                    </div>
                  </div>

                  <div className="checklist-table">
                    {visibleChecklist.map((item, idx) => {
                      const id = item.id || idx;
                      const tier = item.scope_tier || 'mvp';
                      return (
                        <div className="checklist-row" key={id}>
                          <div className="cl-main">
                            <input
                              className="cl-text-input"
                              value={item.text || ''}
                              onChange={(e) =>
                                handleUpdateItemById(id, 'text', e.target.value)
                              }
                            />
                            <button
                              type="button"
                              className="cl-cat"
                              style={{ cursor: 'pointer', border: 'none' }}
                              onClick={() =>
                                handleUpdateItemById(
                                  id,
                                  'scope_tier',
                                  tier === 'mvp' ? 'v2' : 'mvp'
                                )
                              }
                              title="Toggle MVP / v2"
                            >
                              {tier.toUpperCase()}
                            </button>
                          </div>
                          <div className="cl-nums">
                            <input
                              type="number"
                              min="0"
                              className="cl-hrs-input"
                              value={item.estimated_hours ?? 0}
                              onChange={(e) =>
                                handleUpdateItemById(
                                  id,
                                  'estimated_hours',
                                  Number(e.target.value) || 0
                                )
                              }
                            />
                            <span className="cl-unit">hrs</span>
                            <span className="cl-cost">
                              {formatMoney(
                                (Number(item.estimated_hours) || 0) * rateInSelected,
                                currency
                              )}
                            </span>
                            <button
                              type="button"
                              className="icon-btn icon-danger"
                              onClick={() => handleRemoveItemById(id)}
                              title="Remove deliverable"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="add-deliverable">
                    <input
                      type="text"
                      placeholder="Add another deliverable..."
                      value={newItemText}
                      onChange={(e) => setNewItemText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddDeliverable();
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={handleAddDeliverable}
                    >
                      <Plus size={15} />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="empty-tab">Run an analysis first.</div>
              ))}

            {activeTab === 'questions' &&
              (analysis?.client_questions?.length ? (
                <div className="questions-wrap">
                  {analysis.client_questions.map((q, idx) => {
                    const prioClass =
                      q.priority === 'Blocker'
                        ? 'prio-blocker'
                        : q.priority === 'Important'
                        ? 'prio-important'
                        : 'prio-nice-to-know';
                    return (
                      <div className={`question-card ${prioClass}`} key={idx}>
                        <div className="q-head">
                          <span className="q-prio">{q.priority}</span>
                          <span className="q-slot">{q.slot}</span>
                        </div>
                        <p className="q-text">{q.question}</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-tab">No clarifying questions generated yet.</div>
              ))}
          </div>
        </section>

        <section className="panel reply-col-card" data-tour="reply-card">
          <div className="reply-card-head">
            <div className="panel-title-group">
              <Mail size={16} />
              <h2>Client reply</h2>
            </div>

            <div className="reply-head-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleOpenEmail}
                disabled={!trimmedReply}
              >
                <Mail size={13} />
                <span>Email</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleOpenWhatsApp}
                disabled={!trimmedReply}
              >
                <MessageCircle size={13} />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleCopyReply}
                disabled={!trimmedReply}
              >
                <Copy size={13} />
                <span>Copy reply</span>
              </button>
            </div>
          </div>

          <textarea
            className="reply-textarea reply-full-height"
            value={formattedReply}
            onChange={(e) => onChangeReply(e.target.value)}
            placeholder="Your editable client reply draft will appear here after analysis..."
          />
        </section>
      </div>

      <section className="panel revision-bar" data-tour="revision-bar">
        <button
          type="button"
          className="revision-bar-toggle"
          onClick={() => setShowRevisionBox((s) => !s)}
        >
          <div>
            <strong>Client revision</strong>
            <span className="revision-sub">
              Paste the client&apos;s follow-up reply to see how clarity changes
            </span>
          </div>
          {showRevisionBox ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showRevisionBox && (
          <div className="revision-bar-body">
            <textarea
              className="revision-input"
              placeholder="Paste the client's answers to your clarifying questions here..."
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
            />
            <div className="revision-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onOpenHistory?.()}
              >
                <GitCompare size={14} />
                <span>Open Compare Table</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!revisionNote.trim() || loading}
                onClick={handleRunRevision}
              >
                <Wand2 size={14} />
                <span>{loading ? 'Re-analyzing...' : 'Analyze Revision'}</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}