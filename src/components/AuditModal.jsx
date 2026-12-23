import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

const STATUS_META = [
  { key: 'confirmed', label: 'Confirmed', desc: 'Clearly stated in the message' },
  { key: 'unclear', label: 'Unconfirmed', desc: 'Mentioned vaguely or needs follow-up' },
  { key: 'missing', label: 'Missing', desc: 'Not found in the client message' },
]

export default function AuditModal({
  open,
  onClose,
  analysis,
  active,
  onSelect,
  patchSlot,
  foundQ,
}) {
  const [selectedStatus, setSelectedStatus] = useState(null)
  const [editing, setEditing] = useState(null)

  useEffect(() => {
    if (!open) {
      setSelectedStatus(null)
      setEditing(null)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (selectedStatus) setSelectedStatus(null)
        else onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, selectedStatus, onClose])

  if (!open) return null

  const slots = analysis?.slots || []
  const countOf = (k) => slots.filter((s) => s.status === k).length
  const filtered = selectedStatus ? slots.filter((s) => s.status === selectedStatus) : []
  const activeMeta = STATUS_META.find((m) => m.key === selectedStatus)

  return (
    <>
      {/* First floating window: 3 options */}
      <div
        className="help-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-menu-title"
        onClick={onClose}
      >
        <div className="help-card" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: '12px' }}>
            <h2 id="audit-menu-title" style={{ margin: 0, fontSize: '18px' }}>
              Requirements Audit
            </h2>
            <button
              type="button"
              className="btn ghost sm"
              onClick={onClose}
              aria-label="Close audit menu"
            >
              ✕
            </button>
          </div>

          {!analysis ? (
            <p className="muted small" style={{ margin: 0 }}>
              Analyze a client request first to inspect Confirmed, Unconfirmed, and Missing items.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              <p className="muted small" style={{ margin: 0 }}>
                Choose a category to open its details:
              </p>
              {STATUS_META.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className="acard"
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                  onClick={() => {
                    setEditing(null)
                    setSelectedStatus(m.key)
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '15px' }}>{m.label}</div>
                    <div className="muted small">{m.desc}</div>
                  </div>
                  <span className={`badge ${m.key}`}>{countOf(m.key)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Second floating window: items for the selected option */}
      {selectedStatus && (
        <div
          className="help-backdrop"
          style={{ zIndex: 70 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
          onClick={() => setSelectedStatus(null)}
        >
          <div
            className="help-card"
            style={{ width: 'min(580px, 100%)', maxHeight: '82vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row between" style={{ marginBottom: '12px' }}>
              <h2 id="audit-detail-title" style={{ margin: 0, fontSize: '18px' }}>
                <span className={`badge ${selectedStatus}`}>{activeMeta?.label}</span>
                <span className="muted small" style={{ fontWeight: 500 }}>
                  {filtered.length} item{filtered.length === 1 ? '' : 's'}
                </span>
              </h2>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setSelectedStatus(null)}
                aria-label="Close details window"
              >
                ✕
              </button>
            </div>

            {filtered.length === 0 ? (
              <p className="muted small" style={{ margin: 0 }}>
                No items in {activeMeta?.label}.
              </p>
            ) : (
              <div className="stack">
                {filtered.map((sl) => {
                  const edit = editing === sl.slot
                  return (
                    <article
                      key={sl.slot}
                      className={`acard ${sl.status}${active === sl.slot ? ' active' : ''}`}
                      onClick={() => onSelect(sl.slot)}
                    >
                      <header>
                        <h3>{sl.slot}</h3>
                        {edit && (
                          <select
                            className="stsel"
                            aria-label={`${sl.slot} status`}
                            value={sl.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => patchSlot(sl.slot, { status: e.target.value })}
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="unclear">Unconfirmed</option>
                            <option value="missing">Missing</option>
                          </select>
                        )}
                        <button
                          type="button"
                          className="icon"
                          aria-label={edit ? `Finish editing ${sl.slot}` : `Edit ${sl.slot}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            setEditing(edit ? null : sl.slot)
                          }}
                        >
                          <Icon n={edit ? 'check' : 'edit'} size={15} />
                        </button>
                      </header>
                      {edit ? (
                        <textarea
                          rows={2}
                          aria-label={`${sl.slot} extracted information`}
                          value={sl.info}
                          placeholder="Extracted information"
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => patchSlot(sl.slot, { info: e.target.value })}
                        />
                      ) : (
                        <p className="info">
                          {sl.info || <span className="muted">Not found in the message</span>}
                        </p>
                      )}
                      {sl.quotes.map((q) => (
                        <blockquote key={q.id} className={foundQ.has(q.id) ? '' : 'lost'}>
                          “{q.exact_quote}”
                          {!foundQ.has(q.id) && <em> not found in the current text</em>}
                        </blockquote>
                      ))}
                    </article>
                  )
                })}
              </div>
            )}

            <div className="row between" style={{ marginTop: '14px' }}>
              <button type="button" className="btn ghost sm" onClick={() => setSelectedStatus(null)}>
                ← Back
              </button>
              <button type="button" className="btn primary sm" onClick={() => setSelectedStatus(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}