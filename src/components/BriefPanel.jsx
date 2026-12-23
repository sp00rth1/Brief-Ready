import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import EmptyArt from './EmptyArt.jsx'
import { PRIORITY_LABEL, uid } from '../services/api.js'
import { buildBrief, buildReply, estimateQuote, idOf, projectSummary, scopeCreepHits, scoreBand } from '../lib/text.js'

const TABS = [
  ['brief', 'Draft Brief'],
  ['checklist', 'Checklist'],
  ['questions', 'Client Questions'],
  ['reply', 'Reply'],
]
const LABEL = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }
const PRIORITY_DESC = {
  blocker: 'Must be clarified before proceeding.',
  important: 'Should be clarified before finalising the scope.',
  nice: 'Useful additional information.',
}

function PrioritySelect({ value, onChange }) {
  return (
    <div className="pri" role="radiogroup" aria-label="Priority">
      {Object.entries(PRIORITY_LABEL).map(([k, l]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          aria-label={`${l}: ${PRIORITY_DESC[k]}`}
          title={PRIORITY_DESC[k]}
          className={`${k}${value === k ? ' on' : ''}`}
          onClick={() => onChange(k)}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

export default function BriefPanel({
  analysis: a,
  loading,
  score,
  active,
  onSelect,
  foundQ,
  setChecklist,
  setQuestions,
  replyMode,
  setReplyMode,
  copy,
  notify = () => {},
  sourceText = '',
}) {
  const [tab, setTab] = useState('brief')
  const [more, setMore] = useState(true)
  const [nc, setNc] = useState(''), [nq, setNq] = useState('')
  const [flash, setFlash] = useState(null)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(score))
    return () => cancelAnimationFrame(r)
  }, [score])

  const [band, bandLabel] = scoreBand(score)
  const tabKeys = e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    const k = TABS[(TABS.findIndex(([x]) => x === tab) + d + TABS.length) % TABS.length][0]
    setTab(k)
    document.getElementById('t3-' + k)?.focus()
  }
  const count = s => (a ? a.slots.filter(x => x.status === s).length : '–')

  let body
  if (loading) body = <div className="skeleton">{[0, 1, 2].map(i => <span key={i} />)}</div>
  else if (!a) body = (
    <div className="empty">
      <EmptyArt />
      <h3>Your next project starts here.</h3>
      <p>Your structured brief and actionable checklist will appear here.</p>
    </div>
  )
  else {
    const { checklist, questions, slots } = a
    const patchC = (id, p) => setChecklist(checklist.map(c => (c.id === id ? { ...c, ...p } : c)))
    const patchQ = (id, p) => setQuestions(questions.map(q => (q.id === id ? { ...q, ...p } : q)))
    const setPri = (q, p) => {
      if (p === q.priority) return
      patchQ(q.id, { priority: p })
      setFlash(f => ({ id: q.id, alt: f ? 1 - f.alt : 0 }))
      notify(`Priority set to ${PRIORITY_LABEL[p]}. Client reply updated.`)
    }
    const delQ = q => {
      setQuestions(questions.filter(x => x.id !== q.id))
      notify('Question deleted. Client reply updated.')
    }
    const addC = () => {
      if (nc.trim()) {
        setChecklist([...checklist, { id: uid(), text: nc.trim(), done: false, exact_quote: '' }])
        setNc('')
      }
    }
    const addQ = () => {
      if (nq.trim()) {
        setQuestions([...questions, { id: uid(), text: nq.trim(), slot: '', priority: 'important' }])
        setNq('')
      }
    }
    const copyAll = () =>
      copy(
        questions.filter(q => q.text.trim()).map((q, i) => `${i + 1}. ${q.text.trim()}`).join('\n'),
        'All questions'
      )

    const rows = buildBrief(slots)
    const sum = projectSummary(sourceText, slots)
    const creep = scopeCreepHits(sourceText)
    const quote = estimateQuote(sourceText, checklist, creep.level)
    const conf = slots.filter(s => s.status === 'confirmed')
    const attn = slots.filter(s => s.status !== 'confirmed')
    const briefText =
      (sum ? `${sum.title}\n${sum.description}\n\n` : '') +
      rows.map(([l, v]) => `${l}\n${v}`).join('\n\n') +
      `\n\nDeliverables\n${checklist.map(c => `- [${c.done ? 'x' : ' '}] ${c.text}`).join('\n')}`
    const done = checklist.filter(c => c.done).length

    if (tab === 'brief') body = (<>
      <div className="row between">
        <span className="lbl">Project summary</span>
        <button className="btn sm" onClick={() => copy(briefText, 'Brief')}><Icon n="copy" size={14} />Copy brief</button>
      </div>
      {sum ? <div className="psum"><h3>{sum.title}</h3><p>{sum.description}</p></div> : <p className="tbc">Scope still to be confirmed.</p>}
      <div className="psum" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', textAlign: 'center' }}>
        <div>
          <span className="lbl">Est. Effort</span>
          <div style={{ fontWeight: 700, fontSize: '15px' }}>{quote.minHours}–{quote.maxHours} hrs</div>
        </div>
        <div>
          <span className="lbl">Ballpark Quote</span>
          <div style={{ fontWeight: 700, fontSize: '15px' }}>₹{quote.minCost.toLocaleString('en-IN')}–{quote.maxCost.toLocaleString('en-IN')}</div>
        </div>
        <div>
          <span className="lbl">Timeline</span>
          <div style={{ fontWeight: 700, fontSize: '15px' }}>{quote.timeline}</div>
        </div>
        <div style={{ gridColumn: '1 / -1', fontSize: '12px' }} className="muted">
          Includes a +{quote.bufferPct}% scope-risk buffer ({creep.level} risk).
        </div>
      </div>
      <div>
        <span className="lbl">Confirmed</span>
        <div className="chips">
          {conf.length
            ? conf.slice(0, 4).map(s => (
                <span key={s.slot} className="chip plain">
                  <i className="dot confirmed" />{s.slot}{s.info ? `: ${s.info}` : ''}
                </span>
              ))
            : <span className="muted small">Nothing confirmed yet</span>}
        </div>
      </div>
      <div>
        <span className="lbl">Needs attention</span>
        <div className="chips">
          {attn.length
            ? attn.map(s => (
                <span key={s.slot} className="chip plain">
                  <i className={`dot ${s.status}`} />{s.slot}
                </span>
              ))
            : <span className="muted small">Nothing outstanding</span>}
        </div>
      </div>
      <button className="link" aria-expanded={more} onClick={() => setMore(m => !m)}>
        {more ? 'Hide details' : 'View details'}
      </button>
      {more && (
        <dl className="brief">
          {rows.map(([l, v]) => (
            <div key={l}>
              <dt>{l}</dt>
              <dd className={v === 'To be confirmed' ? 'tbc' : ''}>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </>)
    else if (tab === 'checklist') body = (<>
      <div className="mini">
        <div
          className="bar"
          role="progressbar"
          aria-label="Checklist completion"
          aria-valuemin={0}
          aria-valuemax={checklist.length || 1}
          aria-valuenow={done}
        >
          <span style={{ '--p': checklist.length ? Math.round((done / checklist.length) * 100) : 0 }} />
        </div>
        <span className="muted small">{done}/{checklist.length} done</span>
      </div>
      {!checklist.length && <p className="muted small">No deliverables found. Add one below.</p>}
      <ul className="list">
        {checklist.map(c => (
          <li
            key={c.id}
            id={idOf(c.id)}
            tabIndex={-1}
            className={`check${active === c.id ? ' active' : ''}`}
            onClick={() => c.exact_quote && onSelect(c.id)}
            title={c.exact_quote ? `“${c.exact_quote}”` : undefined}
          >
            <input
              type="checkbox"
              aria-label={`Mark "${c.text}" complete`}
              checked={c.done}
              onClick={e => e.stopPropagation()}
              onChange={e => patchC(c.id, { done: e.target.checked })}
            />
            <div className="grow">
              <input
                type="text"
                aria-label="Deliverable"
                className={c.done ? 'struck' : ''}
                value={c.text}
                onClick={e => e.stopPropagation()}
                onChange={e => patchC(c.id, { text: e.target.value })}
              />
              {c.exact_quote && !foundQ.has(c.id) && <p className="cite lost">Quote not found in text</p>}
            </div>
            <button
              className="icon"
              aria-label={`Delete "${c.text}"`}
              onClick={e => {
                e.stopPropagation()
                setChecklist(checklist.filter(x => x.id !== c.id))
              }}
            >
              <Icon n="trash" size={15} />
            </button>
          </li>
        ))}
      </ul>
      <div className="row add">
        <input
          type="text"
          aria-label="New deliverable"
          placeholder="Add a deliverable"
          value={nc}
          onChange={e => setNc(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && addC()}
        />
        <button className="btn sm" onClick={addC}><Icon n="plus" size={14} />Add</button>
      </div>
    </>)
    else if (tab === 'questions') body = (<>
      <div className="row between">
        <h3 className="qh">Client questions <span className="qcount" aria-live="polite">{questions.length} remaining</span></h3>
        <button className="btn sm" disabled={!questions.some(q => q.text.trim())} onClick={copyAll}>
          <Icon n="copy" size={14} />Copy all questions
        </button>
      </div>
      <p className="muted small qsub">Questions to clarify before confirming the project scope.</p>
      <details className="legend">
        <summary>Priority guide</summary>
        <ul>{Object.entries(PRIORITY_LABEL).map(([k, l]) => <li key={k}><b>{l}:</b> {PRIORITY_DESC[k]}</li>)}</ul>
      </details>
      <ul className="list">
        {questions.map(q => (
          <li key={q.id} className={`qcard${flash?.id === q.id ? ` flash${flash.alt}` : ''}`}>
            <textarea rows={2} aria-label="Question" value={q.text} onChange={e => patchQ(q.id, { text: e.target.value })} />
            <div className="qfoot">
              <PrioritySelect value={q.priority} onChange={p => setPri(q, p)} />
              <div className="row">
                <button className="icon" aria-label="Copy question" onClick={() => copy(q.text, 'Question')}>
                  <Icon n="copy" size={15} />
                </button>
                <button className="icon" aria-label="Delete question" onClick={() => delQ(q)}>
                  <Icon n="trash" size={15} />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!questions.length && <p className="muted small">No questions left. Add one below if you need to.</p>}
      <div className="row add">
        <input
          type="text"
          aria-label="New question"
          placeholder="Add a question"
          value={nq}
          onChange={e => setNq(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && addQ()}
        />
        <button className="btn sm" onClick={addQ}><Icon n="plus" size={14} />Add</button>
      </div>
    </>)
    else if (tab === 'reply') {
      const reply = buildReply(questions, replyMode)

      const handleOpenEmail = () => {
        if (!reply) return
        const subject = encodeURIComponent('Quick clarification on your project brief')
        const bodyText = encodeURIComponent(reply)
        window.location.href = `mailto:?subject=${subject}&body=${bodyText}`
      }

      const handleOpenWhatsApp = () => {
        if (!reply) return
        window.open(`https://wa.me/?text=${encodeURIComponent(reply)}`, '_blank', 'noopener,noreferrer')
      }

      body = (
        <div className="col" style={{ gap: '10px', height: '100%' }}>
          <div className="row between" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <span className="lbl">Client reply</span>
            <div className="seg" role="radiogroup" aria-label="Reply style">
              {[['email', 'Email mode'], ['chat', 'WhatsApp/Slack mode']].map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={replyMode === k}
                  className={replyMode === k ? 'on' : ''}
                  onClick={() => setReplyMode(k)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          {reply ? (
            <pre
              className="replytext"
              tabIndex={0}
              aria-label="Client reply"
              style={{ flex: 1, maxHeight: 'none', minHeight: '160px', margin: 0, overflowY: 'auto', whiteSpace: 'pre-wrap' }}
            >
              {reply}
            </pre>
          ) : (
            <p className="muted">No questions left to assemble a reply. Add one in Client Questions.</p>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn primary sm" disabled={!reply} onClick={() => copy(reply, 'Reply')}>
              <Icon n="copy" size={14} />Copy reply
            </button>
            {replyMode === 'email' ? (
              <button type="button" className="btn sm" disabled={!reply} onClick={handleOpenEmail}>
                <Icon n="mail" size={14} />Open in Email
              </button>
            ) : (
              <button type="button" className="btn sm" disabled={!reply} onClick={handleOpenWhatsApp}>
                Open in WhatsApp
              </button>
            )}
          </div>
        </div>
      )
    }
  }

  return (
    <section className="panel col" aria-labelledby="p3-h">
      <div className="ph">
        <h2 id="p3-h"><span className="step">2</span>Draft brief &amp; checklist</h2>
      </div>

      {/* Row 1: Compact Score + Bar + Badge in one slim strip */}
      <div className={`clarity compact-clarity ${a ? band : ''}`}>
        <div className="row between" style={{ gap: '10px', alignItems: 'center' }}>
          <span className="lbl" style={{ whiteSpace: 'nowrap' }}>Clarity</span>
          <div
            className="bar"
            style={{ flex: 1, margin: 0 }}
            role="progressbar"
            aria-label="Scope clarity score"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
          >
            <span style={{ '--p': shown }} />
          </div>
          <span className="num" style={{ whiteSpace: 'nowrap' }}><b>{score}</b>/100</span>
          {a
            ? <span className={`badge ${band === 'bad' ? 'missing' : band === 'warn' ? 'unclear' : 'confirmed'}`} style={{ whiteSpace: 'nowrap' }}>{bandLabel}</span>
            : <span className="badge neutral" style={{ whiteSpace: 'nowrap' }}>Awaiting</span>}
        </div>
      </div>

      {/* Row 2: Stats on top + Tabs stacked below */}
      <div className="brief-controls-row">
        <div className={`stats compact-stats${a ? '' : ' idle'}`}>
          {Object.keys(LABEL).map(s => (
            <div key={s} className="stat">
              <b>{count(s)}</b><span>{LABEL[s]}</span>
            </div>
          ))}
        </div>

        <div role="tablist" aria-label="Brief sections" className="tabs3 compact-tabs" onKeyDown={tabKeys}>
          {TABS.map(([k, l]) => (
            <button
              key={k}
              role="tab"
              id={'t3-' + k}
              aria-selected={tab === k}
              aria-controls="p3-body"
              tabIndex={tab === k ? 0 : -1}
              className={tab === k ? 'on' : ''}
              onClick={() => setTab(k)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="tabbody" id="p3-body" role="tabpanel" aria-labelledby={'t3-' + tab} key={tab} aria-busy={loading}>
        {body}
      </div>
    </section>
  )
}