import { useEffect, useMemo, useRef, useState } from 'react'
import { analyze, MODE_LABEL } from './services/api.js'
import { SAMPLE, scan, redact, resolve, idOf } from './lib/text.js'
import SourcePanel from './components/SourcePanel.jsx'
import AuditPanel from './components/AuditPanel.jsx'
import BriefPanel from './components/BriefPanel.jsx'
import ReplyBar from './components/ReplyBar.jsx'
import Doodles from './components/Doodles.jsx'
import Icon from './components/Icon.jsx'
import './styles.css'
import ScrollHint from './components/ScrollHint.jsx'
import HelpModal from './components/HelpModal.jsx'

const load = (k, d) => {
  try {
    const v = localStorage.getItem(k)
    return v ? JSON.parse(v) : d
  } catch {
    return d
  }
}

const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage unavailable */
  }
}

const THEMES = [
  ['darkblue', 'Dark Blue'],
  ['dark', 'Dark'],
  ['light', 'Light'],
  ['pink', 'Pastel Pink']
]

const initial = load('briefready:v2', {})

export default function App() {
  const [theme, setTheme] = useState(() =>
    load('briefready:theme', 'darkblue')
  )

  const [text, setText] = useState(initial.text || '')
  const [analysis, setAnalysis] = useState(initial.analysis || null)
  const [analyzedText, setAnalyzedText] = useState(
    initial.analyzedText ?? initial.text ?? ''
  )

  const [epoch, setEpoch] = useState(0)
  const reqId = useRef(0)

  const [replyMode, setReplyMode] = useState(initial.replyMode || 'email')
  const [active, setActive] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [valid, setValid] = useState('')
  const [toast, setToast] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    save('briefready:theme', theme)
  }, [theme])

  useEffect(() => {
    save('briefready:v2', {
      text,
      analysis,
      analyzedText,
      replyMode
    })
  }, [text, analysis, analyzedText, replyMode])

  useEffect(() => {
    if (!toast) return

    const t = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const findings = useMemo(() => scan(text), [text])
  const stale = !!analysis && text !== analyzedText

  const verified = useMemo(() => {
    if (!analysis) return []

    const out = []

    const push = (owner, q, status) => {
      const r = resolve(analyzedText, q)

      if (r) {
        out.push({
          owner,
          qid: q.id,
          s: r[0],
          e: r[1],
          status
        })
      }
    }

    analysis.slots.forEach(sl =>
      sl.quotes.forEach(q => push(sl.slot, q, sl.status))
    )

    analysis.checklist.forEach(c =>
      c.exact_quote && push(c.id, c, 'checklist')
    )

    return out
  }, [analysis, analyzedText])

  const evidence = useMemo(
    () => (stale ? [] : verified),
    [stale, verified]
  )

  const foundQ = useMemo(
    () => new Set(verified.map(e => e.qid)),
    [verified]
  )

  const score = analysis
    ? Math.round(
        (analysis.slots.filter(s => s.status === 'confirmed').length / 6) * 100
      )
    : 0

  const copy = async (s, label) => {
    try {
      await navigator.clipboard.writeText(s)
    } catch {
      const a = document.createElement('textarea')
      a.value = s
      document.body.appendChild(a)
      a.select()
      document.execCommand('copy')
      a.remove()
    }

    setToast(`${label} copied to clipboard`)
  }

  async function run() {
    if (!text.trim()) {
      setValid('Paste a client message before analyzing.')
      return
    }

    const id = ++reqId.current
    const sent = text

    setValid('')
    setError('')
    setLoading(true)
    setActive(null)

    try {
      const r = await analyze(sent)

      if (id !== reqId.current) return

      setAnalysis(r)
      setAnalyzedText(sent)
    } catch (e) {
      if (id === reqId.current) {
        setError(e.message || 'Something went wrong while analyzing.')
      }
    } finally {
      if (id === reqId.current) setLoading(false)
    }
  }

  const resetWorkspace = () => {
    reqId.current++

    setText('')
    setAnalysis(null)
    setAnalyzedText('')
    setActive(null)
    setError('')
    setValid('')
    setLoading(false)
    setEpoch(n => n + 1)
  }

  const editText = t => {
    if (!t.trim() && analysis) {
      resetWorkspace()
      return
    }

    setText(t)
    setValid('')
  }

  const focusOwner = owner => {
    setActive(owner)

    setTimeout(() => {
      document.getElementById(idOf(owner))?.focus({
        preventScroll: false
      })
    }, 50)
  }

  // Updates one requirement by its slot name.
  // Changes persist through the save effect above.
  const patchSlot = (slot, p) =>
    setAnalysis(a =>
      a
        ? {
            ...a,
            slots: a.slots.map(s =>
              s.slot === slot ? { ...s, ...p } : s
            )
          }
        : a
    )

  return (
    <div className="app">
      <Doodles />

      <header className="top">
        <span className="top-spacer" aria-hidden="true" />

        <div className="brand">
          <h1 className="logo-word">BRIEFREADY</h1>
          <p className="tagline">
            Because every great project starts with the right questions.
          </p>
        </div>

        <div className="row top-right">
         <button
          type="button"
          className="btn sm help-trigger"
          onClick={() => setHelpOpen(true)}
          >
          How to use ?
        </button>

          <span className="badge neutral" title="Set VITE_USE_MOCK in .env">
            {MODE_LABEL}
          </span>

          <label className="theme">
            Theme
            <select
              value={theme}
              onChange={e => setTheme(e.target.value)}
            >
              {THEMES.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {error && (
        <div className="callout bad banner" role="alert">
          <div className="row">
            <Icon n="alert" />
            <strong>Analysis failed</strong>
          </div>

          <p>{error}</p>

          <button className="btn sm" onClick={run}>
            Try again
          </button>
        </div>
      )}

      {stale && (
        <div className="callout banner" role="status">
          <span>
            The message changed since the last analysis, so highlights
            are hidden and these results may be out of date.
          </span>

          <button
            className="btn sm"
            onClick={run}
            disabled={loading}
          >
            Re-analyze
          </button>
        </div>
      )}

      <main className={`board${stale ? ' stale' : ''}`}>
        <SourcePanel
          text={text}
          setText={editText}
          evidence={evidence}
          active={active}
          onEvidence={ev => focusOwner(ev.owner)}
          findings={findings}
          valid={valid}
          loading={loading}
          onAnalyze={run}
          onRedact={() => setText(redact(text))}
          onSample={() => {
            setText(SAMPLE)
            setValid('')
          }}
          onClear={resetWorkspace}
        />

        <AuditPanel
          key={'a' + epoch}
          analysis={analysis}
          loading={loading}
          active={active}
          onSelect={setActive}
          patchSlot={patchSlot}
          foundQ={foundQ}
        />

        <BriefPanel
          key={'b' + epoch}
          analysis={analysis}
          loading={loading}
          score={score}
          active={active}
          onSelect={setActive}
          foundQ={foundQ}
          setChecklist={checklist =>
            setAnalysis(a => ({ ...a, checklist }))
          }
          setQuestions={questions =>
            setAnalysis(a => ({ ...a, questions }))
          }
          copy={copy}
          notify={setToast}
          sourceText={analyzedText}
        />
      </main>

      <ReplyBar
        questions={analysis?.questions || []}
        mode={replyMode}
        setMode={setReplyMode}
        copy={copy}
      />

      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>

      <ScrollHint />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}