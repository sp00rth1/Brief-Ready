import { useEffect, useMemo, useRef } from 'react'
import Icon from './Icon.jsx'
import { scopeCreepHits, sensitiveRanges, vagueRanges } from '../lib/text.js'

// Editable text over a highlight layer with identical typography. Clicking inside an evidence phrase selects its audit item.
export default function SourcePanel({ text, setText, evidence, active, onEvidence, findings, valid, loading, onAnalyze, onRedact, onSample, onClear }) {
  const ta = useRef(null), bd = useRef(null)
  const vague = useMemo(() => vagueRanges(text), [text])
  const radar = useMemo(() => scopeCreepHits(text), [text])
  const tags = useMemo(() => [...new Set(vague.map(v => v.word))], [vague])
  const segs = useMemo(() => {
    const cand = [
      ...evidence.map(e => ({ ...e, kind: 'ev', p: 0 })),
      ...sensitiveRanges(text).map(x => ({ ...x, kind: 'sens', p: 1 })),
      ...vague.map(x => ({ ...x, kind: 'vague', p: 2 })),
    ].sort((a, b) => a.p - b.p || a.s - b.s)
    const acc = []
    for (const c of cand) if (!acc.some(a => c.s < a.e && c.e > a.s)) acc.push(c)
    return acc.sort((a, b) => a.s - b.s)
  }, [evidence, vague, text])

  const nodes = []; let pos = 0
  segs.forEach((g, i) => {
    nodes.push(text.slice(pos, g.s))
    nodes.push(
      <mark
        key={i}
        className={`hl ${g.kind} ${g.kind === 'ev' ? g.status : ''}`}
        data-active={(g.kind === 'ev' && g.owner === active) || undefined}
      >
        {text.slice(g.s, g.e)}
      </mark>
    )
    pos = g.e
  })
  nodes.push(text.slice(pos) + '\n ')

  useEffect(() => {
    const m = bd.current?.querySelector('[data-active]')
    if (m && ta.current) {
      const y = Math.max(0, m.offsetTop - 60)
      ta.current.scrollTop = y
      bd.current.scrollTop = y
    }
  }, [active])

  const onCaret = () => {
    const t = ta.current
    if (!t || t.selectionStart !== t.selectionEnd) return
    const p = t.selectionStart
    const ev = evidence.find(e => p >= e.s && p <= e.e)
    if (ev) onEvidence(ev)
  }
  const words = text.trim() ? text.trim().split(/\s+/).length : 0

  return (
    <section className="panel col" aria-labelledby="p1-h">
      <div className="ph">
        <h2 id="p1-h"><span className="step">1</span>Raw client request</h2>
        <div className="row">
          <button className="btn ghost sm" onClick={onSample}><Icon n="file" size={14} />Use sample</button>
          <button className="btn ghost sm" onClick={onClear} disabled={!text}><Icon n="trash" size={14} />Clear</button>
        </div>
      </div>

      <div className="editor">
        <div className="backdrop" ref={bd} aria-hidden="true">{nodes}</div>
        <textarea
          ref={ta}
          value={text}
          spellCheck={false}
          aria-label="Client message"
          aria-invalid={!!valid}
          aria-describedby="p1-msg"
          placeholder="Paste the client's original message here…"
          onChange={e => setText(e.target.value)}
          onScroll={e => { bd.current.scrollTop = e.target.scrollTop }}
          onClick={onCaret}
          onKeyUp={onCaret}
        />
      </div>

      <div className="meta"><span>{words} words</span><span>{text.length} characters</span></div>

      <div style={{ display: 'grid', gap: '10px', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' }}>
        <div id="p1-msg" aria-live="polite">
          {valid && <p className="err" role="alert">{valid}</p>}
          {findings.length > 0 && (
            <div className="callout" role="alert">
              <div className="row"><Icon n="shield" /><strong>Possible sensitive data</strong></div>
              <p>{findings.map(f => `${f.count} ${f.label}${f.count > 1 ? 's' : ''}`).join(', ')}. Nothing is sent until you click Analyze.</p>
              <button className="btn sm" onClick={onRedact}>Redact all</button>
            </div>
          )}
        </div>

        <div className="vague">
          <span className="lbl">Vague wording</span>
          {tags.length ? tags.map(t => <span key={t} className="tag">{t}</span>) : <span className="muted small">None detected</span>}
        </div>

        <div className="callout" role="region" aria-label="Scope creep and risk radar">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <strong>Scope Creep &amp; Risk Radar</strong>
            <span className={`badge ${radar.level === 'high' ? 'missing' : radar.level === 'medium' ? 'unclear' : 'confirmed'}`}>
              {radar.level === 'high' ? 'High risk' : radar.level === 'medium' ? 'Medium risk' : 'Low risk'}
            </span>
          </div>
          {radar.count === 0 ? (
            <p className="muted small">No scope-creep or pricing traps detected yet.</p>
          ) : (
            <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '13px', display: 'grid', gap: '4px' }}>
              {radar.hits.map((h, i) => (
                <li key={`${h.phrase}-${i}`}>
                  <strong>“{h.phrase}”</strong> — <span className="muted">{h.category}:</span> {h.suggestion}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <button className="btn primary wide" onClick={onAnalyze} disabled={loading}>
        <Icon n="spark" />{loading ? 'Analyzing…' : 'Analyze request'}
      </button>
    </section>
  )
}