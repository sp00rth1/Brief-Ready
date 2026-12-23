import { Fragment, useState } from 'react'
import Icon from './Icon.jsx'
import EmptyArt from './EmptyArt.jsx'
import { idOf, statusOrder } from '../lib/text.js'

const LABEL = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }

export default function AuditPanel({ analysis, loading, active, onSelect, patchSlot, foundQ }) {
  const [editing, setEditing] = useState(null)
  // New array each render: Confirmed, then Unclear, then Missing. Original order is kept inside each group.
  const ordered = analysis ? statusOrder(analysis.slots) : []

  return (
    <section className="panel col" aria-labelledby="p2-h">
      <div className="ph">
        <h2 id="p2-h"><span className="step">2</span>Requirements audit</h2>
      </div>
      <div className="scroll stack" aria-busy={loading}>
        {loading ? <div className="skeleton">{[0, 1, 2, 3, 4, 5].map(n => <span key={n} />)}</div>
          : !analysis ? <div className="empty"><EmptyArt /><h3>No audit yet</h3><p>Analyze a client message to see which of the six requirements are confirmed, unclear or missing.</p></div>
          : ordered.map((sl, i) => {
            const edit = editing === sl.slot
            return (
              <Fragment key={sl.slot}>
                {(i === 0 || ordered[i - 1].status !== sl.status) && <h4 className="grouplbl"><span className={`badge ${sl.status}`}>{LABEL[sl.status]}</span></h4>}
                <article id={idOf(sl.slot)} tabIndex={-1} className={`acard ${sl.status}${active === sl.slot ? ' active' : ''}`} onClick={() => onSelect(sl.slot)}>
                  <header>
                    <h3>{sl.slot}</h3>
                    {edit && (
                      <select className="stsel" aria-label={`${sl.slot} status`} value={sl.status} onClick={e => e.stopPropagation()} onChange={e => patchSlot(sl.slot, { status: e.target.value })}>
                        {Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    )}
                    <button className="icon" aria-label={edit ? `Finish editing ${sl.slot}` : `Edit ${sl.slot}`} onClick={e => { e.stopPropagation(); setEditing(edit ? null : sl.slot) }}>
                      <Icon n={edit ? 'check' : 'edit'} size={15} />
                    </button>
                  </header>
                  {edit
                    ? <textarea rows={2} aria-label={`${sl.slot} extracted information`} value={sl.info} placeholder="Extracted information" onClick={e => e.stopPropagation()} onChange={e => patchSlot(sl.slot, { info: e.target.value })} />
                    : <p className="info">{sl.info || <span className="muted">Not found in the message</span>}</p>}
                  {sl.quotes.map(q => (
                    <blockquote key={q.id} className={foundQ.has(q.id) ? '' : 'lost'}>
                      “{q.exact_quote}”{!foundQ.has(q.id) && <em> not found in the current text</em>}
                    </blockquote>
                  ))}
                </article>
              </Fragment>
            )
          })}
      </div>
    </section>
  )
}