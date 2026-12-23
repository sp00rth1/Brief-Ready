import './styles.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SourcePanel from './components/SourcePanel.jsx'
import BriefPanel from './components/BriefPanel.jsx'
import HelpModal from './components/HelpModal.jsx'
import AuditModal from './components/AuditModal.jsx'
import Doodles from './components/Doodles.jsx'
import Icon from './components/Icon.jsx'
import { analyze } from './services/api.js'
import { SAMPLE, idOf, redact, resolve, scan } from './lib/text.js'

const THEMES = [
  ['darkblue', 'Dark Blue'],
  ['dark', 'Dark'],
  ['light', 'Light'],
  ['pink', 'Pastel Pink'],
]

function computeScore(slots = []) {
  if (!Array.isArray(slots) || !slots.length) return 0
  const points = slots.reduce(
    (sum, s) => sum + (s.status === 'confirmed' ? 1 : s.status === 'unclear' ? 0.5 : 0),
    0
  )
  return Math.round((points / slots.length) * 100)
}

function hasProjectDetails(input) {
  const cleaned = input.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return false

  // Common greetings / casual openers with no project scope
  const greetingOnly = /^(hi+|hello+|hey+|yo+|hola|namaste|sup|hii+|good\s+(morning|afternoon|evening)|how\s+are\s+you|test|testing|ok+|okay|thanks|thank\s+you)(\s+(there|bro|sir|maam|team|all|everyone))?$/i
  if (greetingOnly.test(cleaned)) return false

  // Check if it's too short (fewer than 5 words) and has no build/project keywords
  const words = cleaned.split(' ')
  const projectKeywords = /\b(website|web|site|app|page|pages|store|shop|ecommerce|menu|order|ordering|booking|portfolio|blog|logo|brand|design|build|make|create|develop|need|want|budget|deadline|launch|feature|dashboard|login|payment|redesign|ui|ux)\b/i
  if (words.length < 5 && !projectKeywords.test(cleaned)) return false

  return true
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('br-theme') || 'darkblue')
  const [text, setText] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(false)
  const [valid, setValid] = useState('')
  const [active, setActive] = useState(null)
  const [replyMode, setReplyMode] = useState('email')
  const [helpOpen, setHelpOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('br-theme', theme)
  }, [theme])

  const notify = useCallback((msg) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2600)
  }, [])

  const copy = useCallback(
    async (value, label = 'Text') => {
      try {
        await navigator.clipboard.writeText(value)
        notify(`${label} copied!`)
      } catch {
        notify(`Could not copy ${label.toLowerCase()}.`)
      }
    },
    [notify]
  )

  const findings = useMemo(() => scan(text), [text])
  const { evidence, foundQ } = useMemo(
    () => (analysis ? resolve(text, analysis) : { evidence: [], foundQ: new Set() }),
    [text, analysis]
  )
  const score = useMemo(() => (analysis ? computeScore(analysis.slots) : 0), [analysis])

  const onAnalyze = async () => {
    const trimmed = text.trim()
    if (!hasProjectDetails(trimmed)) {
      setHelpOpen(true)
      setValid('Please add a few details about what you want to build (pages, features, timeline, or budget).')
      return
    }
    setValid('')
    setLoading(true)
    setActive(null)
    try {
      const result = await analyze(trimmed)
      setAnalysis(result)
      notify('Analysis complete.')
    } catch (err) {
      setValid(err?.message || 'Failed to analyze request. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const onSample = () => {
    setText(SAMPLE)
    setValid('')
    setActive(null)
  }

  const onClear = () => {
    setText('')
    setAnalysis(null)
    setValid('')
    setActive(null)
  }

  const onRedact = () => {
    setText((prev) => redact(prev))
    notify('Sensitive data redacted.')
  }

  const onSelectSlot = (id) => {
    setActive(id)
    const el = document.getElementById(idOf(id))
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const onEvidence = (ev) => {
    if (ev?.owner) setActive(ev.owner)
  }

  const patchSlot = (slotName, patch) => {
    setAnalysis((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        slots: prev.slots.map((sl) => (sl.slot === slotName ? { ...sl, ...patch } : sl)),
      }
    })
  }

  const setChecklist = (checklist) => {
    setAnalysis((prev) => (prev ? { ...prev, checklist } : prev))
  }

  const setQuestions = (questions) => {
    setAnalysis((prev) => (prev ? { ...prev, questions } : prev))
  }

  return (
    <div className="app">
      <Doodles />

      <header className="top">
        <div className="top-spacer" />
        <div className="brand">
          <h1 className="logo-word">BRIEFREADY</h1>
          <p className="tagline">Because every great project starts with the right questions.</p>
        </div>
        <div className="top-right row">
          <button
            type="button"
            className="btn sm help-trigger"
            onClick={() => setHelpOpen(true)}
          >
            How to use?
          </button>

          <button
            type="button"
            className="btn sm"
            onClick={() => setAuditOpen(true)}
          >
            <Icon n="list" size={14} />
            Audit
          </button>

          <label className="theme">
            <span>Theme</span>
            <select value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Theme">
              {THEMES.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main className="board">
        <SourcePanel
          text={text}
          setText={setText}
          evidence={evidence}
          active={active}
          onEvidence={onEvidence}
          findings={findings}
          valid={valid}
          loading={loading}
          onAnalyze={onAnalyze}
          onRedact={onRedact}
          onSample={onSample}
          onClear={onClear}
        />

        <BriefPanel
          analysis={analysis}
          loading={loading}
          score={score}
          active={active}
          onSelect={onSelectSlot}
          foundQ={foundQ}
          setChecklist={setChecklist}
          setQuestions={setQuestions}
          replyMode={replyMode}
          setReplyMode={setReplyMode}
          copy={copy}
          notify={notify}
          sourceText={text}
        />
      </main>

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      <AuditModal
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        analysis={analysis}
        active={active}
        onSelect={onSelectSlot}
        patchSlot={patchSlot}
        foundQ={foundQ}
      />

      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  )
}