// A full-page doodle background. Two seamless tiles of hand-drawn icons are used as CSS masks, so they take the
// theme colour, cost almost nothing to render, and repeat across the whole page height (and behind every screen).
// Offsets and sizes differ between the two layers so the repeat is hard to spot. There are no hearts anywhere.
const ICONS = {
  plane: '<path d="M8 52L92 14 62 90 48 60zM48 60L92 14M62 90L52 72"/><path d="M6 96c14 6 26-4 30-12s12-10 20-6" stroke-dasharray="1 7"/>',
  doc: '<path d="M26 10h34l16 16v64H26zM60 10v16h16M36 44h30M36 56h30M36 68h20"/>',
  check: '<path d="M24 16h52v74H24zM38 10h24v12H38zM34 42l6 6 10-12M56 44h14M34 66l6 6 10-12M56 68h14"/>',
  pencil: '<path d="M20 82l6-18L68 22l12 12-42 42zM62 28l12 12M20 82l16-6"/>',
  bulb: '<path d="M50 14c-16 0-26 12-26 26 0 10 6 16 11 22 3 4 4 8 4 12h22c0-4 1-8 4-12 5-6 11-12 11-22 0-14-10-26-26-26zM40 80h20M42 90h16M50 2v6M18 20l5 4M82 20l-5 4M8 44h6M86 44h6"/>',
  star: '<path d="M50 8l11 28 30 3-23 19 8 30-26-16-26 16 8-30-23-19 30-3z"/>',
  sparkle: '<path d="M50 10c2 20 6 30 24 40-18 10-22 20-24 40-2-20-6-30-24-40 18-10 22-20 24-40z"/>',
  bubble: '<path d="M12 22c0-6 4-10 10-10h56c6 0 10 4 10 10v34c0 6-4 10-10 10H44L26 84V66h-4c-6 0-10-4-10-10zM30 34h40M30 46h26"/>',
  folder: '<path d="M10 30c0-5 3-8 8-8h20l8 10h38c5 0 8 3 8 8v36c0 5-3 8-8 8H18c-5 0-8-3-8-8zM10 44h80"/>',
  clock: '<circle cx="50" cy="50" r="34"/><path d="M50 28v22l15 9M50 12v4M50 84v4M12 50h4M84 50h4"/>',
  magnifier: '<circle cx="42" cy="42" r="24"/><path d="M60 60l26 26M32 36c3-6 9-9 15-8"/>',
  laptop: '<path d="M22 24c18-1 38-1 56 0 1 14 1 28 0 40-18 1-38 1-56 0-1-12-1-26 0-40zM8 72c28 1 56 1 84 0l-6 10c-22 1-50 1-72 0zM36 38c10-1 18-1 28 0M36 50h16"/>',
  cup: '<path d="M22 40c16-2 32-2 46 0 1 14 1 22-6 32-6 8-20 12-32 4-8-8-9-22-8-36zM68 48c10-2 14 12 4 16l-6 1M34 30c-4-6 4-8 0-14M48 30c-4-6 4-8 0-14M14 90c20 2 44 2 62 0"/>',
  plant: '<path d="M36 72c10 1 18 1 28 0l-4 18c-7 1-13 1-20 0zM50 72c1-10-1-20 0-28M50 56c-16 0-20-14-18-22 14 0 20 8 18 22zM50 48c14 0 20-12 18-20-12 0-18 8-18 20z"/>',
  flower: '<circle cx="50" cy="30" r="9"/><circle cx="62" cy="40" r="9"/><circle cx="56" cy="54" r="9"/><circle cx="42" cy="54" r="9"/><circle cx="38" cy="40" r="9"/><circle cx="50" cy="43" r="5"/><path d="M50 62c0 10-2 20-2 30M48 78c-10-2-16-8-16-16 10 0 16 6 16 16"/>',
  envelope: '<path d="M12 26h76v50H12zM12 28l38 28 38-28"/>',
  squiggle: '<path d="M6 50c10-14 20 14 30 0s20 14 30 0 14 8 22-2"/>',
  arrow: '<path d="M12 70c20-40 50-40 70-10M70 52l14 10-2-16"/>',
  cloud: '<path d="M26 70c-12 0-18-8-16-16s10-12 18-10c2-12 14-18 26-12 8 4 10 10 10 14 12-2 20 6 18 16-2 6-8 8-14 8z"/>',
  trio: '<circle cx="20" cy="50" r="3"/><circle cx="50" cy="50" r="3"/><circle cx="80" cy="50" r="3"/>',
  cross: '<path d="M50 30v40M30 50h40"/>'
}

// [icon, centre x, centre y, rotation, scale]  (100 units * scale = size in px; every item stays inside its tile)
const A = [
  ['plane', 130, 90, -10, 1.1], ['bulb', 360, 130, 6, .75], ['star', 560, 70, 12, .4], ['doc', 730, 120, -8, .8], ['flower', 880, 200, 5, .7],
  ['bubble', 60, 250, 8, .7], ['magnifier', 230, 300, -14, .8], ['sparkle', 430, 260, 0, .5], ['folder', 620, 300, 7, .8], ['clock', 800, 370, -5, .7],
  ['cup', 100, 430, 6, .8], ['squiggle', 300, 450, -6, .8], ['check', 480, 430, -9, .85], ['star', 680, 480, -12, .35], ['laptop', 850, 545, 4, .95],
  ['pencil', 70, 600, -20, .8], ['plant', 220, 620, 3, .8], ['envelope', 400, 620, 8, .7], ['cloud', 590, 640, -4, .8], ['sparkle', 760, 710, 10, .45],
  ['doc', 110, 790, 12, .7], ['arrow', 310, 800, -8, .75], ['flower', 500, 820, -10, .65], ['plane', 690, 840, 14, .8], ['magnifier', 860, 850, 6, .6],
  ['star', 260, 925, 0, .4], ['sparkle', 450, 925, 0, .4]
]
const B = [
  ['star', 60, 70, 10, .32], ['trio', 200, 60, 0, .5], ['cross', 340, 80, 15, .3], ['sparkle', 500, 70, 0, .38], ['squiggle', 630, 110, -8, .5],
  ['pencil', 90, 220, 20, .55], ['star', 260, 250, -15, .3], ['bubble', 420, 230, -6, .5], ['cross', 560, 280, 0, .28], ['cup', 650, 380, 8, .5],
  ['sparkle', 60, 400, 5, .35], ['envelope', 210, 430, -8, .5], ['star', 380, 420, 18, .3], ['bulb', 520, 470, 6, .5],
  ['trio', 90, 580, 0, .45], ['cloud', 250, 610, 5, .55], ['star', 420, 600, -10, .35], ['cross', 550, 630, 20, .28], ['flower', 640, 560, -5, .45]
]
const tile = (size, items) => 'url("data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><style>g *{vector-effect:non-scaling-stroke}</style>` +
  items.map(([n, x, y, r, s]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-50 -50)">${ICONS[n]}</g>`).join('') + '</svg>'
) + '")'
const TILE_A = tile(960, A), TILE_B = tile(700, B)

export default function Doodles() {
  return (
    <div className="doodles" aria-hidden="true">
      <div className="dl dl-a" style={{ '--tile': TILE_A }} />
      <div className="dl dl-b" style={{ '--tile': TILE_B }} />
    </div>
  )
}
