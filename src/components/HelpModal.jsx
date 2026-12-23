import { useEffect } from 'react'

const STEPS = [
  {
    num: '1',
    title: 'Paste the Message',
    desc: 'Drop any messy email, WhatsApp chat or rough project note into the first box (Panel 1 : Raw client request). Just testing the app? Click "Use sample" to try it right away.',
  },
  {
    num: '2',
    title: 'Check Warnings & Hide Private Info',
    desc: 'The app spots two things : private info (emails, phone numbers or secret keys) and vague wording that could turn into surprise extra work. Click "Redact all" to hide the private info before moving on.',
  },
  {
    num: '3',
    title: 'Check Panel 2 & Click "Audit"',
    desc: 'Panel 2 (Draft brief & checklist) builds a clean summary, checklist, client questions, and a rough cost and time estimate. Click "Audit" in the top bar to sort and edit what is Confirmed, Unclear, or Missing.',
  },
  {
    num: '4',
    title: 'Send the Reply',
    desc: 'Open the highlighted "Reply" tab in Panel 2, choose Email or WhatsApp/Slack mode, and copy or open the finished message. It asks the biggest questions holding up the project first.',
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
          Turn a messy client message into a clear plan, rough price estimate and ready-to-send reply in 4 steps :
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
          <span className="muted small">Quick tip: Click any vague wording pill in Panel 1 to jump straight to it in the message.</span>
          <button type="button" className="btn primary sm" onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>
  )
}