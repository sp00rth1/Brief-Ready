import Icon from './Icon.jsx'

export default function Welcome({ choice, onNew, onFamiliar, onResume }) {
  return (
    <>
    <h1 className="logo-word" aria-label="BriefReady">
      {[...'BRIEFREADY'].map((letter, i) => <span key={i} aria-hidden="true">{letter}</span>)}
    </h1>
    <section className="stage welcome" aria-labelledby="stage-h">
      <p className="tagline">Because every great project starts with the right questions.</p>
      <h2 id="stage-h" tabIndex={-1} className="hero-h">Turn a messy client message into a clear project brief.</h2>
      <p className="hero-p">Unclear requirements lead to scope creep. BriefReady shows what your client has confirmed, what is unclear and what is missing, using their exact words as evidence, before you quote.</p>
      <p className="ask">How would you like to start?</p>
      <div className="choices">
        <button className="choice" onClick={onNew}>
          <span className="cico"><Icon n="spark" size={22} /></span><strong>I’m new to BriefReady</strong>
          <span className="muted">Take a one-minute tour of how it works.</span>{choice === 'new' && <em>Your last choice</em>}
        </button>
        <button className="choice" onClick={onFamiliar}>
          <span className="cico"><Icon n="file" size={22} /></span><strong>I’m familiar with BriefReady</strong>
          <span className="muted">Skip the tour and paste a client message.</span>{choice === 'familiar' && <em>Your last choice</em>}
        </button>
      </div>
      {onResume && <button className="btn ghost" onClick={onResume}>Continue your last brief</button>}
    </section>
    </>
  )
}
