export default function EmptyArt() {
  return (
    <svg className="art" viewBox="0 0 180 130" width="150" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="52" y="22" width="68" height="88" rx="8" style={{ fill: 'var(--card)' }} />
      <rect x="73" y="14" width="26" height="14" rx="4" style={{ fill: 'var(--panel)' }} />
      <path d="M66 52l5 5 9-10M88 52h20M66 78l5 5 9-10M88 78h20" />
      <path d="M128 40l36-18-12 34-8-12zM164 22l-20 22" />
      <path d="M20 112c14-6 18-20 32-18" strokeDasharray="2 7" />
      <path d="M30 34l2.5 6 6 2.5-6 2.5L30 51l-2.5-6-6-2.5 6-2.5z" />
    </svg>
  )
}