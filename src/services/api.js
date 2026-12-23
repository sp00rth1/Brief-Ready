// All network access lives here. Contract:
// POST /analyze { raw_text } -> { clarity_score, items:[{item,slot,status,exact_quote,start,end}], deliverables_checklist:[], client_questions:[] }
const env = import.meta.env
const USE_MOCK = ['1', 'true'].includes(String(env.VITE_USE_MOCK ?? env.VITE_MOCK ?? 'true'))
const API_URL = env.VITE_API_URL || '/analyze'
export const MODE_LABEL = USE_MOCK ? 'Mock mode' : 'API mode'

export const SLOTS = ['Pages', 'Features', 'Content Owner', 'Deadline', 'Budget', 'Definition of Done']
export const PRIORITY = { blocker: 0, important: 1, nice: 2 }
export const PRIORITY_LABEL = { blocker: 'Blocker', important: 'Important', nice: 'Nice to know' }
const ALIAS = { contentownership: 'Content Owner', contentowner: 'Content Owner', definitionofdone: 'Definition of Done', successcriteria: 'Definition of Done', timeline: 'Deadline' }
const key = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '')

let n = 0
export const uid = () => `i${Date.now().toString(36)}${n++}`
const status = s => (['confirmed', 'unclear', 'missing'].includes(String(s).toLowerCase()) ? String(s).toLowerCase() : 'missing')
const priority = p => { const s = String(p || '').toLowerCase(); return s.includes('block') ? 'blocker' : s.includes('nice') ? 'nice' : 'important' }

// Adapt this one function if your backend response changes.
export function normalize(d = {}) {
  const items = (Array.isArray(d.items) ? d.items : []).map(i => ({ ...i, slot: ALIAS[key(i.slot)] || SLOTS.find(s => key(s) === key(i.slot)) }))
  const slots = SLOTS.map(slot => {
    const mine = items.filter(i => i.slot === slot)
    const st = mine.map(i => status(i.status))
    return {
      slot, info: mine.map(i => i.item).filter(Boolean).join(', '),
      status: st.includes('unclear') ? 'unclear' : st.includes('confirmed') ? 'confirmed' : 'missing',
      quotes: mine.filter(i => i.exact_quote).map(i => ({ id: uid(), exact_quote: i.exact_quote, start: i.start, end: i.end }))
    }
  })
  const checklist = (d.deliverables_checklist || []).map(c => (typeof c === 'string' ? { text: c } : c))
    .map(c => ({ id: uid(), text: c.text || c.item || '', done: !!c.done, exact_quote: c.exact_quote || '', start: c.start, end: c.end }))
  const questions = (d.client_questions || []).map(q => (typeof q === 'string' ? { question: q } : q))
    .map(q => ({ id: uid(), text: q.question || q.text || '', slot: q.slot || '', priority: priority(q.priority) }))
    .sort((a, b) => PRIORITY[a.priority] - PRIORITY[b.priority])
  return { slots, checklist, questions }
}

export async function analyze(raw_text) {
  if (USE_MOCK) { await new Promise(r => setTimeout(r, 800)); return normalize(mock(raw_text)) }
  const res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw_text }) })
  if (!res.ok) throw new Error(`The analysis service responded with ${res.status}. Check that the backend is running, then try again.`)
  return normalize(await res.json())
}

// ---------- Mock analyzer: simple pattern matching, evidence-first, never invents details ----------
const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*'
const QUESTION = {
  Pages: 'Which pages should the website include?',
  Features: 'Which features do you need (for example ordering, booking or payments)?',
  'Content Owner': 'Who will supply the text, photos and logo, and who owns the final content?',
  Deadline: 'What is the exact launch date or deadline?',
  Budget: 'What budget range should I plan around?',
  'Definition of Done': 'How will we agree the project is finished and approved?'
}
function mock(t) {
  const items = []
  const find = (slot, re, st) => { for (const m of t.matchAll(re)) items.push({ item: m[0], slot, status: typeof st === 'function' ? st(m[0]) : st, exact_quote: m[0], start: m.index, end: m.index + m[0].length }) }
  find('Pages', /\b(home ?page|about( us| page)?|contact( us| form| page)?|pricing|menu|gallery|blog|portfolio)\b/gi, 'Confirmed')
  find('Features', /\b(order(ing)? online|online order(ing)?|booking|log ?in|payments?|checkout|newsletter|live chat|search)\b/gi, 'Confirmed')
  find('Content Owner', /\b(logo|photos?|images?|copy)\b/gi, 'Unclear')
  find('Deadline', new RegExp(`\\b(\\d{1,2}(st|nd|rd|th)?\\s+${MON}|${MON}\\s+\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}([/.-]\\d{2,4})?)\\b`, 'gi'), 'Confirmed')
  find('Deadline', /\b(asap|as soon as possible|soon|quickly|spring|summer|autumn|winter|next (week|month))\b/gi, 'Unclear')
  find('Budget', /[$₹€£]\s?\d[\d,.]*k?|\b\d[\d,.]*\s?(usd|inr|rs|dollars|rupees)\b/gi, 'Confirmed')
  find('Budget', /\bbudget\b[^.!?\n]*/gi, m => (/\d/.test(m) ? 'Confirmed' : 'Unclear'))
  find('Definition of Done', /\bdone when[^.!?\n]*/gi, 'Confirmed')
  find('Definition of Done', /\b(sign[- ]?off|approv\w*|acceptance)\b/gi, 'Unclear')
  const open = SLOTS.filter(s => !items.some(i => i.slot === s && i.status === 'Confirmed'))
  return {
    clarity_score: Math.round(((SLOTS.length - open.length) / SLOTS.length) * 100),
    items,
    deliverables_checklist: items.filter(i => i.status === 'Confirmed' && ['Pages', 'Features'].includes(i.slot)).map(i => ({ text: i.item[0].toUpperCase() + i.item.slice(1), exact_quote: i.exact_quote, start: i.start, end: i.end })),
    client_questions: open.map(s => ({ question: QUESTION[s], slot: s, priority: ['Deadline', 'Budget'].includes(s) || (['Pages', 'Features'].includes(s) && !items.some(i => i.slot === s)) ? 'Blocker' : s === 'Definition of Done' ? 'Nice to know' : 'Important' }))
  }
}
