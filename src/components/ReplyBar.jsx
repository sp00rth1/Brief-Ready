import Icon from './Icon.jsx'
import { buildReply } from '../lib/text.js'

export default function ReplyBar({ questions, mode, setMode, copy }) {
  const reply = buildReply(questions, mode)

  const handleOpenEmail = () => {
    if (!reply) return
    const subject = encodeURIComponent('Quick clarification on your project brief')
    const body = encodeURIComponent(reply)
    window.location.href = `mailto:?subject=${subject}&body=${body}`
  }

  const handleOpenWhatsApp = () => {
    if (!reply) return
    const text = encodeURIComponent(reply)
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <section className="panel reply" aria-labelledby="rp-h">
      <div className="ph">
        <h2 id="rp-h"><Icon n="mail" />Client reply</h2>
        <div className="seg" role="radiogroup" aria-label="Reply style">
          {[['email', 'Email mode'], ['chat', 'WhatsApp/Slack mode']].map(([k, l]) => (
            <button
              key={k}
              role="radio"
              aria-checked={mode === k}
              className={mode === k ? 'on' : ''}
              onClick={() => setMode(k)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {reply ? (
        <pre className="replytext" tabIndex={0} aria-label="Client reply">{reply}</pre>
      ) : (
        <p className="muted">Analyze a request to generate questions. Your reply will be assembled here, blockers first.</p>
      )}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button className="btn primary big" disabled={!reply} onClick={() => copy(reply, 'Reply')}>
          <Icon n="copy" />Copy reply
        </button>
        {mode === 'email' ? (
          <button className="btn big" disabled={!reply} onClick={handleOpenEmail}>
            <Icon n="mail" />Open in Email
          </button>
        ) : (
          <button className="btn big" disabled={!reply} onClick={handleOpenWhatsApp}>
            Open in WhatsApp
          </button>
        )}
      </div>
    </section>
  )
}