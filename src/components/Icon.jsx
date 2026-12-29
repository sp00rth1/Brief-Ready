const P = {
  copy: 'M9 9h11v11H9zM5 15V4h11', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  check: 'M5 12l5 5 9-10', plus: 'M12 5v14M5 12h14', alert: 'M12 4l9 16H3zM12 10v4M12 17v.01', file: 'M7 3h7l4 4v14H7zM14 3v4h4',
  spark: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', help: 'M9 9a3 3 0 115 2c-1 1-2 1.5-2 3M12 18v.01', text: 'M5 6h14M5 12h14M5 18h9'
}
export default function Icon({ n, size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
}
