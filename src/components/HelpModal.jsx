import { useEffect } from 'react'

const STEPS = [
  {
    num: '1',
    title: 'Paste a messy client message',
    desc: 'Drop any raw email, WhatsApp, or brief into Panel 1 — or click "Use sample" to test it immediately.',
  },
  {
    num: '2',
    title: 'Check warnings & redact',
    desc: 'BriefReady automatically flags sensitive data (emails, phones, keys) and vague scope-creep wording. Click "Redact all" to scrub PII before analyzing.',
  },
  {
    num: '3',
    title: 'Click "Analyze request"',
    desc: 'Panel 2 audits every requirement (Confirmed, Unclear, Missing). Panel 3 builds your Draft Brief, Live Checklist, and Ballpark Quote & Timeline.',
  },
  {
    num: '4',
    title: 'Send the clarifying reply',
    desc: 'Scroll down to Client Reply, pick Email or WhatsApp/Slack mode, and copy or open your ready-to-send message — blockers first.',
  },
]

export default function HelpModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="help-backdrop" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={onClose}>
      <div className="help-card" onClick={e => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: '12px' }}>
          <h2 id="help-title" style={{ margin: 0, fontSize: '18px' }}>How to use BriefReady</h2>
          <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close guide">✕</button>
        </div>
        <p className="muted small" style={{ marginTop: 0 }}>
          Turn vague client messages into a clear scope, ballpark quote, and ready-to-send reply in 4 steps:
        </p>
        <ol className="help-steps">
          {STEPS.map(s => (
            <li key={s.num}>
              <span className="step">{s.num}</span>
              <div>
                <strong>{s.title}</strong>
                <p className="muted small" style={{ margin: '2px 0 0' }}>{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="row between" style={{ marginTop: '14px' }}>
          <span className="muted small">Tip: Click any highlighted quote to jump to its audit card.</span>
          <button type="button" className="btn primary sm" onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>
  )
}