const RED = '#D8281E', GREEN = '#00704A', BLUE = '#1F4FB5', ROUND_COLORS = [0, GREEN, BLUE, RED];
/* dots of a die */
const DOTS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const colorDie = (n, k, x = 0, y = 0, m = 24) => `<g transform="translate(${x} ${y}) scale(${m / 24})"><rect width="24" height="24" rx="4.500" fill="${k}"/>${DOTS[n].map(i => `<circle cx="${6 + i % 3 * 6}" cy="${6 + Math.floor(i / 3) * 6}" r="2.200" fill="#fff"/>`).join('')}</g>`;
const whiteDie = n => `<svg viewBox="0 0 24 24"><rect x=".7" y=".7" width="22.600" height="22.600" rx="3.500" fill="#fff" stroke="#000" stroke-width="1.400"/>${DOTS[n].map(i => `<circle cx="${6 + i % 3 * 6}" cy="${6 + Math.floor(i / 3) * 6}" r="2.300" fill="${n === 1 ? RED : '#000'}"/>`).join('')}</svg>`;
/* present: box, lid, ribbon and bow */
const gift = (x, y, m, box, ribbon, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${m})"><path d="M-10-4h20v15h-20z" fill="${box}"/><path d="M-11.500-11h23v6h-23z" fill="${box}"/><path d="M-2.200-11h4.400v6h-4.400zM-2.200-4h4.400v15h-4.400z" fill="${ribbon}"/><path d="M0-11C-3-19-12-20-11.500-14.500C-11.200-11.500-5-11 0-11C5-11 11.200-11.500 11.500-14.500C12-20 3-19 0-11z" fill="${ribbon}"/></g>`;
const arrow = (d, head, k = '#000', w = 5) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}"/><path d="${head}" fill="${k}"/>`;
const chair = (x, k) => `<path d="M${x} 6h4.500v18h15v5h-1v14h-4.500v-14h-9.500v14h-4.500z" fill="${k}"/>`;
const frame = content => `<svg viewBox="0 0 100 62">${content}</svg>`;
const ICONS = {
  shield: frame(`<path d="M50 1L77 9V30C77 46 65 56 50 61C35 56 23 46 23 30V9z" fill="${GREEN}"/>${gift(50, 34, 1.15, '#fff', RED)}`),
  joker: frame(`<path d="M28 48C16 38 13 23 19 11C29 14 37 22 39 34L50 48z" fill="${RED}"/><path d="M72 48C84 38 87 23 81 11C71 14 63 22 61 34L50 48z" fill="${GREEN}"/><path d="M34 48C36 30 42 14 50 6C58 14 64 30 66 48z" fill="${BLUE}"/><path d="M27 48h46v10h-46z"/><circle cx="18" cy="10" r="5"/><circle cx="50" cy="5.500" r="5"/><circle cx="82" cy="10" r="5"/>`),
  swap: frame(gift(18, 38, 1.45, RED, GREEN) + gift(82, 38, 1.45, BLUE, RED) + arrow('M38 25H55', 'M53 16.500L65 25L53 33.500z') + arrow('M62 45H45', 'M47 36.500L35 45L47 53.500z')),
  reverse: frame(colorDie(5, RED, 34, 26, 34) + arrow('M87 60V32A37 25 0 0 0 13 32V44', 'M2.500 42L13 58L23.500 42z', '#000', 6)),
  guess: frame(gift(29, 39, 1.95, BLUE, RED) + `<text x="80" y="59" text-anchor="middle" font-size="62" font-weight="800" fill="${GREEN}">?</text>`),
  rain: frame(gift(20, 31, 1.15, RED, GREEN, -14) + gift(50, 48, 1.15, GREEN, RED, 6) + gift(81, 29, 1.15, BLUE, RED, 15)),
  double: frame(gift(30, 47, 1.25, RED, GREEN) + gift(70, 47, 1.25, BLUE, RED) + `<path d="M10 3C28-2 42 4 50 6C58 4 72-2 90 3C91 18 80 25 68 23C59 21.500 55 16 50 16C45 16 41 21.500 32 23C20 25 9 18 10 3z"/><ellipse cx="31" cy="11.500" rx="7.500" ry="4.500" fill="#fff"/><ellipse cx="69" cy="11.500" rx="7.500" ry="4.500" fill="#fff"/>`),
  who: frame(`<path d="M44 27C46 21 54 21 56 27M10 25L4 13M90 25L96 13" fill="none" stroke="#000" stroke-width="6"/><circle cx="27" cy="33" r="17" fill="${BLUE}" stroke="#000" stroke-width="6"/><circle cx="73" cy="33" r="17" fill="${BLUE}" stroke="#000" stroke-width="6"/><path d="M18 34L28 24M64 34L74 24" stroke="#fff" stroke-width="4"/>`),
  shift: frame(chair(9, '#000') + chair(40, RED) + chair(71, '#000') + `<path d="M16 55H84" stroke="#000" stroke-width="5"/><path d="M18 47L5 55L18 63zM82 47L95 55L82 63z"/>`),
};
const diamonds = (x, y, k, r) => Array.from({ length: k * r }, (_, i) => { const a = x + i % k * 6, b = y + Math.floor(i / k) * 8; return `M${a + 3} ${b + .3}L${a + 5.7} ${b + 4}L${a + 3} ${b + 7.7}L${a + .3} ${b + 4}z`; }).join('');
const backArt = `<rect x="4.500" y="4" width="54" height="80" rx="2.500" fill="${RED}"/><path d="${diamonds(7.5, 8, 8, 9)}" fill="#fff"/>`;
const BACK = `<svg viewBox="0 0 63 88">${backArt}</svg>`;
ICONS.passon = frame(gift(20, 25, 1.15, RED, GREEN) + gift(50, 25, 1.15, BLUE, RED) + gift(80, 25, 1.15, GREEN, RED) + `<path d="M16 53H84" stroke="#000" stroke-width="5"/><path d="M18 45L5 53L18 61zM82 45L95 53L82 61z"/>`);
/* symbol and color in the corner of every card */
const CORNER = { shield: ['S', GREEN], joker: ['J', '#000'], swap: ['R', RED], reverse: ['O', BLUE], guess: ['?', BLUE], rain: ['C', GREEN], double: ['2x', RED], who: ['W', BLUE], shift: ['O', '#000'], passon: ['D', '#000'] };
const smallGift = k => `<svg viewBox="-12.500 -19.500 25 31"><path d="M-10-4h7.200v15h-7.200zM2.800-4h7.200v15h-7.200zM-11.500-11h8.700v5.500h-8.700zM2.800-11h8.700v5.500h-8.700zM0-11C-3-19-12-20-11.500-14.500C-11.200-11.500-5-11 0-11C5-11 11.200-11.500 11.500-14.500C12-20 3-19 0-11z" fill="${k}"/></svg>`;
const corners = k => ['', ' o'].map(o => `<div class="corner${o}">${CORNER[k][0]}${smallGift(CORNER[k][1])}</div>`).join('');
const HERO = `<svg class="art" viewBox="0 0 107 100"><g transform="translate(17 13) rotate(-13 31 44) scale(.88)"><rect width="63" height="88" rx="4" fill="#fff" stroke="#000" stroke-width=".9"/>${backArt}</g>
  <g transform="translate(40 6) rotate(9 31 44) scale(.95)"><rect width="63" height="88" rx="4" fill="#fff" stroke="#000" stroke-width=".9"/>${gift(31.5, 50, 1.5, BLUE, RED)}
  ${['', 'rotate(180 31.500 44)'].map(t => `<g transform="${t}"><text x="9.500" y="15" text-anchor="middle" font-size="16" font-weight="700" fill="${BLUE}">?</text>${gift(9.5, 23, .3, BLUE, BLUE)}</g>`).join('')}</g></svg>`;
