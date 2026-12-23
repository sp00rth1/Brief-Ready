// ---- Sample client request ----
export const SAMPLE = `Hi! We're Crumb & Co., a small neighborhood bakery opening our online ordering soon. We need a website built.

We were thinking a few pages — home, menu, maybe something about us and a way for people to get in touch or order. We'd like it to look warm and modern, mobile friendly of course. Maybe you could shoot more photos of our pastries too, or we can find some? Also we're wondering if you could also handle the social media setup while you're at it.

Budget is flexible, not huge, since we're a small team. Ideally we'd love to launch asap, maybe sometime next month?

Let me know what you think!
Sarah (sarah@crumbandco.example, 555-019-2834)`

// ---- Sensitive data (PII / secrets) detection & redaction ----
const SENSITIVE = [
  ['email', /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi],
  ['phone', /(?:\+91[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}|(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/g],
  ['API key', /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})\b/g],
  ['password', /\b(?:password|passwd|pwd)\s*[:=]\s*\S+/gi],
]

export function scan(t = '') {
  const out = []
  for (const [label, re] of SENSITIVE) {
    const matches = t.match(re)
    if (matches?.length) out.push({ label, count: matches.length })
  }
  return out
}

export function sensitiveRanges(t = '') {
  const out = []
  for (const [label, re] of SENSITIVE) {
    for (const m of t.matchAll(re)) {
      out.push({ s: m.index, e: m.index + m[0].length, label })
    }
  }
  return out
}

export function redact(t = '') {
  let res = t
  for (const [label, re] of SENSITIVE) {
    res = res.replace(re, `[REDACTED ${label.toUpperCase()}]`)
  }
  return res
}

// ---- Vague wording detection ----
const VAGUE = /\b(maybe|probably|possibly|sometime|soon|asap|flexible|not huge|a few|some|sort of|kind of|ish|etc\.?|modern|clean|simple|warm|nice|whatever|roughly|around)\b/gi

export function vagueRanges(t = '') {
  const out = []
  for (const m of t.matchAll(VAGUE)) {
    out.push({ s: m.index, e: m.index + m[0].length, word: m[0].toLowerCase() })
  }
  return out
}

// ---- Utility helpers ----
export const idOf = (slot = '') =>
  'slot-' + String(slot).toLowerCase().replace(/[^a-z0-9]+/g, '-')

// Confirmed first, then Unclear, then Missing (matches AuditPanel.jsx comment)
export function statusOrder(input = []) {
  const rank = { confirmed: 0, unclear: 1, missing: 2 }
  const arr = Array.isArray(input) ? input : (input?.slots || [])
  return [...arr].sort((a, b) => (rank[a?.status] ?? 3) - (rank[b?.status] ?? 3))
}

// Returns [band, bandLabel] where band is 'good' | 'warn' | 'bad'
export function scoreBand(score = 0) {
  if (score >= 80) return ['good', 'Ready to start']
  if (score >= 50) return ['warn', 'Needs clarification']
  return ['bad', 'Do not quote yet']
}

// Returns { title, description } or null (matches BriefPanel.jsx)
export function projectSummary(sourceText = '', slots = []) {
  const arr = Array.isArray(slots) ? slots : []
  const get = name => arr.find(s => s.slot === name)
  const confirmed = arr.filter(s => s.status === 'confirmed' && s.info?.trim())
  const pages = get('Pages')?.info?.trim()
  const budget = get('Budget')?.info?.trim()
  const deadline = get('Deadline')?.info?.trim()

  const firstLine = (sourceText || '').trim().split(/\n+/)[0] || ''
  const title = firstLine
    ? (firstLine.length > 72 ? firstLine.slice(0, 69).trim() + '…' : firstLine)
    : 'Client project brief'

  const parts = []
  if (pages) parts.push(`Pages: ${pages}.`)
  if (budget) parts.push(`Budget: ${budget}.`)
  if (deadline) parts.push(`Timeline: ${deadline}.`)
  const description = parts.length
    ? parts.join(' ')
    : confirmed.length
      ? `${confirmed.length} of ${arr.length} requirements confirmed.`
      : 'Review the flagged requirements below and send the clarifying questions before quoting.'

  return { title, description }
}

// Returns array of [label, value] pairs (matches BriefPanel.jsx rows.map(([l, v]) => ...))
export function buildBrief(slots = []) {
  const arr = Array.isArray(slots) ? slots : (slots?.slots || [])
  return arr.map(s => [
    s.slot,
    s.info?.trim() || 'To be confirmed',
  ])
}

export function resolve(text = '', analysis = null) {
  const slots = Array.isArray(analysis) ? analysis : (analysis?.slots || [])
  const evidence = []
  const foundQ = new Set()

  for (const sl of slots) {
    for (const q of sl.quotes || []) {
      const phrase = q?.exact_quote?.trim()
      if (!phrase) continue
      const s = text.indexOf(phrase)
      if (s !== -1) {
        foundQ.add(q.id)
        evidence.push({
          s,
          e: s + phrase.length,
          status: sl.status,
          owner: sl.slot,
          id: q.id,
        })
      }
    }
  }
  return { evidence, foundQ }
}

// ---- Reply builder (matches ReplyBar.jsx: buildReply(questions, mode)) ----
const PRI_RANK = { blocker: 0, important: 1, nice: 2 }

export function buildReply(questions = [], mode = 'email') {
  if (!Array.isArray(questions) || !questions.length) return ''
  const valid = questions.filter(q => q?.text?.trim())
  if (!valid.length) return ''

  // Sort a copy by priority: blocker -> important -> nice
  const sorted = [...valid].sort(
    (a, b) => (PRI_RANK[a.priority] ?? 3) - (PRI_RANK[b.priority] ?? 3)
  )

  if (mode === 'chat') {
    const lines = [
      'Hey! Before I send over a quote & timeline, quick clarification on a few things:',
      '',
      ...sorted.map((q, i) => `${i + 1}. ${q.text.trim()}`),
      '',
      'Once you confirm these, I can lock in the scope and price!',
    ]
    return lines.join('\n')
  }

  // Default: email mode
  const lines = [
    'Hi,',
    '',
    'Thanks for reaching out! Before I put together an accurate quote and timeline, could you clarify a few quick details?',
    '',
    ...sorted.map((q, i) => `${i + 1}. ${q.text.trim()}`),
    '',
    'Once you reply with these, I can lock in the scope, timeline, and final price.',
    '',
    'Best,',
  ]
  return lines.join('\n')
}

// ---- Scope creep & pricing-trap radar ----
const SCOPE_CREEP = [
  ['Unscoped add-on', /\b(also handle|maybe you could|while you'?re at it|just add|one more thing|quick tweak|small change|extra page|bonus|ongoing)\b/gi],
  ['Unbounded pricing', /\b(budget is flexible|not huge|low budget|exposure|equity|free trial|discount)\b/gi],
  ['Rush pressure', /\b(asap|as soon as possible|urgently|tomorrow|this week|yesterday)\b/gi],
]

export function scopeCreepHits(t = '') {
  const hits = []
  for (const [category, re] of SCOPE_CREEP) {
    for (const m of t.matchAll(re)) {
      hits.push({
        category,
        phrase: m[0],
        start: m.index,
        end: m.index + m[0].length,
        suggestion: category === 'Unscoped add-on'
          ? 'Quote as a separate paid add-on'
          : category === 'Unbounded pricing'
            ? 'Lock a fixed range or milestone cap before starting'
            : 'Confirm exact deadline and rush fee if needed',
      })
    }
  }
  const level = hits.length >= 3 ? 'high' : hits.length >= 1 ? 'medium' : 'low'
  return { level, count: hits.length, hits }
}

// ---- Instant Quote & Timeline Estimator ----
export function estimateQuote(sourceText = '', checklist = [], creepLevel = 'low') {
  const baseHours = 8 // discovery, setup, launch
  const itemHours = (Array.isArray(checklist) ? checklist.length : 0) * 4

  // Extra hours if the client asked for unscoped extras
  const t = sourceText.toLowerCase()
  const extraHours =
    (/(social media|seo|copywriting|photo|logo|branding)/.test(t) ? 6 : 0) +
    (/(order|checkout|payment|booking|store|ecommerce)/.test(t) ? 10 : 0)

  const rawHours = baseHours + itemHours + extraHours
  const buffer = creepLevel === 'high' ? 0.35 : creepLevel === 'medium' ? 0.2 : 0.1

  const minHours = Math.round(rawHours)
  const maxHours = Math.round(rawHours * (1 + buffer))

  // Default rate: ₹1,000/hr (you can tweak this or make it editable)
  const minCost = minHours * 1000
  const maxCost = maxHours * 1000

  const weeksMin = Math.max(1, Math.ceil(minHours / 20))
  const weeksMax = Math.max(weeksMin, Math.ceil(maxHours / 20))

  return {
    minHours,
    maxHours,
    minCost,
    maxCost,
    bufferPct: Math.round(buffer * 100),
    timeline: weeksMin === weeksMax ? `${weeksMin} wk` : `${weeksMin}–${weeksMax} wks`,
  }
}
