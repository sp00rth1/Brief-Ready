import React, { useMemo } from 'react';
import {
  Wand2,
  Eye,
  Edit3,
  AlertTriangle,
  ShieldAlert,
  Trash2,
  ArrowRight,
  Compass,
  Lock,
} from 'lucide-react';
import { SAMPLES } from '../utils/samples';

const LIVE_VAGUE_PATTERNS = [
  'asap',
  'modern',
  'clean',
  'really pops',
  'maybe',
  'flexible',
  'not huge',
  'soon',
  'later',
  'reasonable',
  'somewhere',
  'simple',
];

function detectPreviewVagueWords(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  return LIVE_VAGUE_PATTERNS.filter((term) => lower.includes(term));
}

function buildHighlightedSegments(text, analysis, activeQuote) {
  if (!text) return [];
  const ranges = [];

  (analysis?.items || []).forEach((it) => {
    const quote = it.exact_quote || it.source_quote || '';
    if (typeof it.start === 'number' && typeof it.end === 'number' && it.end > it.start) {
      ranges.push({
        start: it.start,
        end: it.end,
        type: it.status === 'Confirmed' ? 'confirmed' : 'unclear',
        label: `${it.slot} (${it.status})`,
        quote,
      });
    } else if (quote) {
      const idx = text.toLowerCase().indexOf(quote.toLowerCase());
      if (idx !== -1) {
        ranges.push({
          start: idx,
          end: idx + quote.length,
          type: it.status === 'Confirmed' ? 'confirmed' : 'unclear',
          label: `${it.slot} (${it.status})`,
          quote,
        });
      }
    }
  });

  (analysis?.vague_phrases || []).forEach((vp) => {
    if (typeof vp.start === 'number' && typeof vp.end === 'number' && vp.end > vp.start) {
      const isSensitive = vp.severity === 'sensitive';
      ranges.push({
        start: vp.start,
        end: vp.end,
        type: isSensitive ? 'sensitive' : 'vague',
        label: isSensitive ? `Sensitive PII: ${vp.reason}` : `Risk: ${vp.reason}`,
        quote: vp.phrase,
      });
    }
  });

  ranges.sort((a, b) => {
    if (a.type === 'sensitive' && b.type !== 'sensitive') return -1;
    if (b.type === 'sensitive' && a.type !== 'sensitive') return 1;
    return a.start - b.start || b.end - a.end;
  });

  const nonOverlapping = [];
  for (const r of ranges) {
    if (r.start < 0 || r.end > text.length || r.end <= r.start) continue;
    const overlaps = nonOverlapping.some(
      (existing) => !(r.end <= existing.start || r.start >= existing.end)
    );
    if (!overlaps) nonOverlapping.push(r);
  }
  nonOverlapping.sort((a, b) => a.start - b.start);

  const parts = [];
  let pos = 0;
  for (const r of nonOverlapping) {
    if (r.start > pos) parts.push({ text: text.slice(pos, r.start), type: 'plain' });
    const isFocused =
      activeQuote && r.quote && r.quote.toLowerCase() === activeQuote.toLowerCase();
    parts.push({
      text: text.slice(r.start, r.end),
      type: r.type,
      label: r.label,
      isFocused,
    });
    pos = r.end;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), type: 'plain' });
  return parts;
}

export default function SourcePanel({
  rawText,
  onChangeText,
  onAnalyze,
  loading,
  analysis,
  viewMode,
  onViewModeChange,
  activeQuote,
  sensitiveCount = 0,
  onRedactSensitive,
  onViewResults,
  clientMode = 'guided',
  onClientModeChange,
  requestedProgram = '',
  onRequestedProgramChange,
  strictInputRef,
}) {
  const segments = useMemo(
    () => buildHighlightedSegments(rawText, analysis, activeQuote),
    [rawText, analysis, activeQuote]
  );

  const previewVague = useMemo(() => detectPreviewVagueWords(rawText), [rawText]);

  const wordCount = useMemo(() => {
    const trimmed = rawText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [rawText]);

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && rawText.trim() && !loading) {
      onAnalyze();
    }
  };

  return (
    <section className="panel paste-card" data-tour="source-panel">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="step-badge-circle">1</span>
          <h2>Raw client request</h2>
        </div>

        <div className="panel-actions-row">
          <div className="segmented">
            <button
              type="button"
              className={viewMode === 'edit' ? 'active' : ''}
              onClick={() => onViewModeChange('edit')}
            >
              <Edit3 size={13} /> Edit
            </button>
            <button
              type="button"
              className={viewMode === 'highlight' ? 'active' : ''}
              onClick={() => onViewModeChange('highlight')}
              disabled={!analysis}
            >
              <Eye size={13} /> Highlights
            </button>
          </div>

          <button
            type="button"
            className="btn btn-danger-ghost"
            disabled={!rawText}
            onClick={() => {
              onChangeText('');
              onViewModeChange('edit');
            }}
            title="Clear message"
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="sample-bar" data-tour="sample-bar">
        <span className="sample-label">Use sample:</span>
        {SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip"
            onClick={() => {
              onChangeText(s.text);
              onViewModeChange('edit');
              if (s.clientMode) onClientModeChange?.(s.clientMode);
              if (typeof s.requestedProgram === 'string') {
                onRequestedProgramChange?.(s.requestedProgram);
              }
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div
        className="sample-bar"
        data-tour="client-mode-bar"
        style={{ gap: 10, justifyContent: 'space-between' }}
      >
        <div className="segmented">
          <button
            type="button"
            className={clientMode === 'guided' ? 'active' : ''}
            onClick={() => onClientModeChange?.('guided')}
          >
            <Compass size={13} /> Guided (No Tech)
          </button>
          <button
            type="button"
            className={clientMode === 'strict_stack' ? 'active' : ''}
            onClick={() => onClientModeChange?.('strict_stack')}
          >
            <Lock size={13} /> Strict Stack
          </button>
        </div>

        {clientMode === 'strict_stack' && (
          <input
            ref={strictInputRef}
            type="text"
            required
            aria-required="true"
            className="cl-text-input"
            style={{
              flex: '1 1 240px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '6px 10px',
            }}
            placeholder="Required program/stack (e.g., C CLI, Flask, Excel)"
            value={requestedProgram}
            onChange={(e) => onRequestedProgramChange?.(e.target.value)}
          />
        )}
      </div>

      <div className="paste-editor-wrap">
        {viewMode === 'highlight' && analysis ? (
          <div className="highlight-box">
            <div className="highlight-legend">
              <span><i className="swatch swatch-confirmed" /> Confirmed</span>
              <span><i className="swatch swatch-unclear" /> Unclear</span>
              <span><i className="swatch swatch-vague" /> Scope-Creep Risk</span>
              {sensitiveCount > 0 && (
                <span><i className="swatch swatch-vague" /> Sensitive PII ({sensitiveCount})</span>
              )}
            </div>
            <div className="highlight-content">
              {segments.map((seg, idx) =>
                seg.type === 'plain' ? (
                  <React.Fragment key={idx}>{seg.text}</React.Fragment>
                ) : (
                  <mark
                    key={idx}
                    className={`hl hl-${seg.type} ${seg.isFocused ? 'hl-focus' : ''}`}
                    title={seg.label}
                  >
                    {seg.text}
                  </mark>
                )
              )}
            </div>
          </div>
        ) : (
          <textarea
            className="brief-textarea paste-textarea"
            placeholder="Paste a messy client email, WhatsApp message, or Slack brief here... (Ctrl + Enter to analyze)"
            value={rawText}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        )}
      </div>

      <div className="paste-meta-strip">
        <span className="char-count">
          {wordCount} words &middot; {rawText.length} characters
        </span>

        {analysis?.vague_phrases?.length > 0 ? (
          <div className="radar-strip" data-tour="attention-radar">
            <span className="radar-label">
              <AlertTriangle size={13} /> Attention Radar
            </span>
            <div className="radar-pills">
              {analysis.vague_phrases.map((vp, i) => (
                <span
                  key={i}
                  className={`radar-pill ${vp.severity === 'sensitive' ? 'radar-pill-pii' : ''}`}
                  title={vp.reason}
                >
                  {vp.phrase}
                </span>
              ))}
            </div>
          </div>
        ) : previewVague.length > 0 ? (
          <div className="radar-strip" data-tour="attention-radar">
            <span className="radar-label">
              <AlertTriangle size={13} /> Attention Radar (preview)
            </span>
            <div className="radar-pills">
              {previewVague.map((word) => (
                <span key={word} className="radar-pill">
                  {word}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="source-footer">
        <div className="footer-left-hint">
          {sensitiveCount > 0 ? (
            <button
              type="button"
              data-tour="redact-btn"
              className="btn btn-danger-ghost"
              onClick={onRedactSensitive}
              title="Replace detected phone numbers, emails, API keys and PANs with [REDACTED]"
            >
              <ShieldAlert size={15} />
              <span>Redact PII ({sensitiveCount})</span>
            </button>
          ) : (
            <span className="shortcut-hint">Tip: Press Ctrl + Enter to analyze</span>
          )}
        </div>

        <div className="footer-btns">
          {onViewResults && (
            <button type="button" className="btn btn-ghost" onClick={onViewResults}>
              <span>View Audit</span>
              <ArrowRight size={14} />
            </button>
          )}
          <button
            type="button"
            data-tour="analyze-btn"
            className="btn btn-primary btn-analyze"
            disabled={!rawText.trim() || loading}
            onClick={onAnalyze}
          >
            <Wand2 size={15} />
            <span>{loading ? 'Analyzing...' : 'Analyze Request'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}