const W = { filter: 'url(#wobble)' }
const Star = ({ s, style }) => <svg viewBox="0 0 100 100" width={s} style={{ ...W, ...style }}><path d="M50 9c3 12 5 22 9 30 9 3 21 6 32 11-12 3-23 6-31 10-3 9-6 21-10 32-4-12-6-24-10-32-9-4-21-6-31-10 11-4 23-6 31-11 4-9 7-19 10-30z" /></svg>
const Plane = ({ w, style }) => (
  <svg viewBox="0 0 160 110" width={w} style={{ ...W, ...style }}>
    <path d="M153 8L14 54l44 14 14 30 20-26z" /><path d="M58 68L153 8M73 98l-2-24" />
    <path d="M6 98c14 8 26 2 30-10s18-12 26 0" strokeDasharray="1 9" />
  </svg>
)
const Svg = ({ w, style, children }) => <svg viewBox="0 0 100 100" width={w} style={{ ...W, ...style }}>{children}</svg>

export default function Doodles() {
  return (
    <div className="doodles" aria-hidden="true">
      <svg width="0" height="0" style={{ position: 'absolute' }}><filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="4" /></filter></svg>
      <Plane w={190} style={{ top: 2, left: '1.5%', transform: 'rotate(-8deg)' }} />
      <Star s={34} style={{ top: 10, left: '31%' }} />
      <Star s={22} style={{ top: 58, left: '35%' }} />
      <Star s={28} style={{ top: 14, right: '33%' }} />
      <Svg w={78} style={{ top: 6, right: '21%' }}><path d="M24 16c18-2 36-1 53 0 1 24 2 48 0 72-18 2-36 1-54 0-2-24-1-48 1-72zM38 10c8-3 16-3 24 0v10H38zM32 42l5 6 9-11M54 42h16M32 66l5 6 9-11M54 66h16" /></Svg>
      <Svg w={92} style={{ bottom: 10, left: '2%' }}><path d="M22 40c16-2 32-2 46 0 1 14 1 22-6 32-6 8-20 12-32 4-8-8-9-22-8-36zM68 48c10-2 14 12 4 16l-6 1M34 30c-4-6 4-8 0-14M48 30c-4-6 4-8 0-14M14 90c20 2 44 2 62 0" /></Svg>
      <Svg w={76} style={{ bottom: 8, left: '11%' }}><path d="M36 72c10 1 18 1 28 0l-4 18c-7 1-13 1-20 0zM50 72c1-10-1-20 0-28M50 56c-16 0-20-14-18-22 14 0 20 8 18 22zM50 48c14 0 20-12 18-20-12 0-18 8-18 20z" /></Svg>
      <Svg w={110} style={{ bottom: 8, right: '2%' }}><path d="M22 22c18-1 38-1 56 0 1 14 1 28 0 40-18 1-38 1-56 0-1-12-1-26 0-40zM10 70c26 1 54 1 80 0l-6 10c-20 1-48 1-68 0zM34 36c10-1 22-1 32 0M34 46c6 0 14 0 20 0" /></Svg>
      <Star s={26} style={{ bottom: 40, right: '14%' }} />
    </div>
  )
}