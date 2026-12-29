import React, { useState } from 'react';
import { Lock, Compass, Layers, ShieldAlert } from 'lucide-react';

export default function PRDTab({
  analysis,
  checklist = [],
  clientMode = 'guided',
  requestedProgram = '',
  scopeFilter = 'full',
  onChangePrdField,
}) {
  const [detailMode, setDetailMode] = useState('plain'); // 'plain' | 'technical'

  if (!analysis) {
    return (
      <div className="empty-tab">
        Analyze a brief to generate a Project Plan.
      </div>
    );
  }

  const prd = analysis.prd || {};
  const rec = analysis.stack_recommendation || {};
  const feasibility = analysis.feasibility || {};
  const hasRequestedProgram = Boolean((requestedProgram || '').trim());

  const mvpItems = (checklist || []).filter((c) => (c.scope_tier || 'mvp') === 'mvp');
  const v2Items = (checklist || []).filter((c) => c.scope_tier === 'v2');

  const effectiveInScope =
    scopeFilter === 'mvp'
      ? mvpItems.map((c) => c.text)
      : (prd.in_scope && prd.in_scope.length
          ? prd.in_scope
          : (checklist || []).map((c) => c.text));

  const effectiveOutOfScope =
    scopeFilter === 'mvp'
      ? [
          ...(prd.out_of_scope || []),
          ...v2Items.map((c) => `${c.text} (deferred to v2)`),
        ]
      : prd.out_of_scope || [];

  const summaryText =
    detailMode === 'technical'
      ? prd.technical_summary || analysis.summary || ''
      : prd.plain_english_summary || analysis.summary || '';

  return (
    <div className="prd-pane" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="section-kicker">
            {clientMode === 'strict_stack' ? (
              <>
                <Lock size={13} /> Strict Stack:{' '}
                {requestedProgram.trim() || 'No stack specified yet'}
              </>
            ) : (
              <>
                <Compass size={13} /> Guided Project Plan (No Tech Required)
              </>
            )}
          </span>
          {clientMode === 'strict_stack' && !hasRequestedProgram && (
            <div className="muted-inline">
              Tip: enter a required program in Step 1 and re-analyze to lock stack feasibility.
            </div>
          )}
        </div>

        <div className="segmented">
          <button
            type="button"
            className={detailMode === 'plain' ? 'active' : ''}
            onClick={() => setDetailMode('plain')}
          >
            Plain English
          </button>
          <button
            type="button"
            className={detailMode === 'technical' ? 'active' : ''}
            onClick={() => setDetailMode('technical')}
          >
            Tech View
          </button>
        </div>
      </div>

      {clientMode === 'strict_stack' && feasibility?.status && (
        <div className="audit-slot-card" style={{ borderLeft: '3px solid var(--amber)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <ShieldAlert size={14} />
            <span>Feasibility: {feasibility.status}</span>
          </div>
          {feasibility.note && <div className="audit-slot-val">{feasibility.note}</div>}
        </div>
      )}

      {clientMode === 'guided' && (rec.recommended_program || rec.option_a || rec.option_b) && (
        <div className="audit-slot-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <Layers size={14} />
            <span>Recommended Build: {rec.recommended_program || 'Best-Fit Stack'}</span>
          </div>
          {rec.why_it_fits && <div className="audit-slot-val">{rec.why_it_fits}</div>}
          {(rec.option_a || rec.option_b) && (
            <div className="audit-grid" style={{ marginTop: 6 }}>
              {rec.option_a && (
                <div className="audit-slot-card">
                  <div className="audit-slot-title">Option A: {rec.option_a.name}</div>
                  <div className="audit-slot-val">{rec.option_a.summary}</div>
                </div>
              )}
              {rec.option_b && (
                <div className="audit-slot-card">
                  <div className="audit-slot-title">Option B: {rec.option_b.name}</div>
                  <div className="audit-slot-val">{rec.option_b.summary}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="audit-slot-card">
        <div className="audit-slot-title">
          Overview ({detailMode === 'plain' ? 'Plain English' : 'Tech View'})
        </div>
        <div className="audit-slot-val">{summaryText}</div>
      </div>

      <div className="audit-grid">
        <div className="audit-slot-card">
          <div className="audit-slot-title">In Scope ({scopeFilter === 'mvp' ? 'MVP' : 'Full v1'})</div>
          <textarea
            className="revision-input"
            style={{ minHeight: 90 }}
            value={effectiveInScope.join('\n')}
            onChange={(e) =>
              onChangePrdField?.(
                'in_scope',
                e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
              )
            }
          />
        </div>

        <div className="audit-slot-card">
          <div className="audit-slot-title">Out of Scope / Deferred</div>
          <textarea
            className="revision-input"
            style={{ minHeight: 90 }}
            value={effectiveOutOfScope.join('\n')}
            onChange={(e) =>
              onChangePrdField?.(
                'out_of_scope',
                e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
              )
            }
          />
        </div>
      </div>

      <div className="audit-slot-card">
        <div className="audit-slot-title">Acceptance Criteria &amp; Assumptions</div>
        <textarea
          className="revision-input"
          style={{ minHeight: 80 }}
          value={(prd.acceptance_criteria || []).join('\n')}
          onChange={(e) =>
            onChangePrdField?.(
              'acceptance_criteria',
              e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
            )
          }
        />
      </div>
    </div>
  );
}