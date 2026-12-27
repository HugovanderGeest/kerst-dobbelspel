/* ---- rules: every line of the printed sheet, with search by number or word */
const CARD_ART = /*ART*/; let CARDS = GAMES[0].cards, BOLD = GAMES[0].bold;
// what a card is worth in each round. b = best round
const TIPS = {
  'Schild': { b: 3, t: ['Bewaar hem.', 'Goed als je iets moois hebt.', 'Nu wordt er veel gestolen.'] },
  'Joker': { b: 1, t: ['Je krijgt een extra cadeautje en opent het.', 'Je steelt een cadeautje.', 'Je steelt een cadeautje.'] },
  'Ruilen': { b: 2, t: ['Kan, maar bijna alles is nog dicht.', 'Ruil iets wat je niet wilt.', 'Je ziet precies wat je krijgt.'] },
  'Omdraaien': { b: 3, t: ['Kan. Wie net geweest is, mag snel weer.', 'Kan. Wie net geweest is, mag snel weer.', 'Wie links van je zit, moet nu lang wachten.'] },
  'Cadeautjesregen': { b: 2, t: ['Kan, maar niet iedereen heeft al iets.', 'Geef iets weg wat je niet wilt.', 'Kijk eerst wat er van rechts komt.'] },
  'Dubbel stelen': { b: 3, t: ['Kan bij iemand die er al 2 heeft.', 'Kies iemand met veel cadeautjes.', 'Pak de 2 mooiste.'] },
  'Raad het': { b: 1, t: ['Bijna alles is nog dicht.', 'Kan zolang er iets dicht is. Voel en schud eerst.', 'Alles is open. Raad wie het kocht.'] },
  'Wie heeft dat?': { b: 3, t: ['Kan. Er ligt nog weinig op de plekken.', 'Goed als iemand veel cadeautjes heeft.', 'Noem iets wat jij ook hebt. Dan ga jij ook naar een andere plek.'] },
  'Opschuiven': { b: 3, t: ['Kan. Er ligt nog weinig op de plekken.', 'Goed als iemand naast je veel heeft.', 'Kies de kant met de mooiste cadeautjes.'] },
};
// the game without walking: you stay seated, the presents go around
const SEATED_TIPS = {
  'Wie heeft dat?': { b: 3, t: ['Kan. Iedereen heeft nog weinig.', 'Goed als iemand veel cadeautjes heeft.', 'Noem iets wat jij ook hebt. Dan krijg jij alles van een ander.'] },
  'Doorgeven': { b: 3, t: ['Kan. Iedereen heeft nog weinig.', 'Goed als iemand naast je veel heeft.', 'Kies je links? Dan krijg jij alles van rechts.'] },
};
const tipsFor = n => (seated && SEATED_TIPS[n]) || TIPS[n];
const joinWords = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' en ' + a.at(-1);
const ROUND_INTRO = { 1: 'Leg alle cadeautjes in het midden. Speel door tot het midden leeg is. Dan pas begint ronde 2. Dit duurt ongeveer 45 minuten.', 2: 'Zet een timer op 30 minuten. Gaat hij af? Open alles wat nog dicht is. Dan begint ronde 3.', 3: 'Alles is nu open. De spelleider zet een geheime timer: 15 tot 25 minuten. De laatste 2 minuten zie je op deze website. Gaat hij af? Alles op jouw plek is van jou.' };
const ROUND_NAME = { 1: 'Ronde 1: Verzamelen', 2: 'Ronde 2: Ruilen', 3: 'Ronde 3: Stelen' };
// n = number on the die, also = belongs to this number too
const rulesFor = () => [
  { title: 'Wat je nodig hebt', lines: [{ t: '3 ingepakte cadeautjes per persoon, van €10 tot €15. Maak er liefst één zelf.' }, { t: '1 dobbelsteen.' }, { t: 'De actiekaarten, geschud.' }, { t: 'Een spelleider met een timer.' }, ...(seated ? [{ t: 'Een tas of doos per persoon, voor de cadeautjes.' }] : [])] },
  { title: 'Zo gaat het', lines: [{ t: seated ? 'Ga dicht bij elkaar in een kring zitten. De jongste begint.' : 'Ga in een kring zitten. De jongste begint.' }, { t: 'Gooi en doe wat erbij staat.' }, { t: 'Geef de dobbelsteen door naar links. Dat is met de klok mee.' }] },
  ...[1, 2, 3].map(r => ({ title: ROUND_NAME[r], round: r, lines: [{ t: ROUND_INTRO[r] }, ...TASKS[r].map((t, i) => ({ t, n: i + 1 })), { heading: 'Beste actiekaarten in deze ronde', t: joinWords(CARDS.filter(k => tipsFor(k.name).b === r).map(k => k.name)) + '.' }] })),
  { title: 'Actiekaarten', lines: [
    ...CARDS.map(k => ({ heading: k.name, t: k.text, tips: tipsFor(k.name), art: CARD_ART[k.art], also: k.name === 'Joker' ? 6 : 0 })),
    { t: 'Gooi je een 1? Trek een kaart.', also: 1 }, { t: 'Je mag 2 kaarten in je hand hebben. Meer? Leg er een weg.' }, { t: 'Je mag 1 kaart per beurt spelen.' }, { t: 'Is de stapel op? Schud de gespeelde kaarten.' },
    { t: 'Je houdt je kaarten in de volgende ronde.' }, { t: 'Schild mag altijd. Het werkt niet als iedereen meedoet.' }, { t: 'Elke kaart mag in elke ronde.' }, { t: 'Na Omdraaien gaat de dobbelsteen naar rechts. Nog een Omdraaien? Dan weer naar links.' }, ...(seated ? [{ t: 'Wie heeft dat? Geef alle cadeautjes aan de volgende die het ook heeft.' }] : [])] },
  seated ? { title: 'Blijf zitten', lines: [{ t: 'Zit iemand ver weg? Geef het cadeautje via de anderen door.' }, { t: 'Kun je niet bij het midden? Laat iemand het aangeven.' }, { t: 'Je actiekaarten geef je niet door.' }, { t: 'Gooi pas als alles is doorgegeven.' }] }
    : { title: 'Van plek ruilen', lines: [{ t: 'Geef eerst de dobbelsteen door. Neem je actiekaarten mee.' }, { t: 'Blijven de cadeautjes liggen? Dan is alles op je nieuwe plek van jou.' }, { t: 'Gooi pas als iedereen zit.' }] },
  { title: 'Wie kiest?', lines: [{ t: 'Ben jij aan de beurt? Dan kies jij.' }, { t: `Geeft iedereen ${seated ? 'één cadeautje' : 'iets'} door? Dan kiest iedereen zelf.` }, { heading: 'Met wie ruil je?', t: 'Past er niemand? Of passen er meer mensen? Kies zelf.' }] },
  { title: 'Kan het niet?', lines: [{ t: 'Moet je geven of ruilen, maar heb je niks? Dan doe je niks.' }, { t: 'Een open cadeautje telt ook mee.' }] },
  { title: 'Aan het eind', lines: [{ t: 'Heb je er minder dan 2? Steel van wie de meeste heeft.' }, { t: 'Eigen cadeautje terug? Ruil het.' }, { t: 'Je mag nog 1 keer ruilen, als de ander ook wil.' }] },
  { title: 'Deze website', site: true, lines: [{ t: 'Je hebt een eigen timer en dobbelsteen. Andere bezoekers zien die niet.' }, { heading: 'Samen spelen', t: 'Open kerst.gohugo.nl op elke telefoon. Zitten jullie op dezelfde wifi? Dan vraagt de site of je meedoet. Dat ziet hij aan jullie internetadres.' }, { t: 'Niet op dezelfde wifi? Tik bij Timer op Samen spelen en laat de anderen de code scannen.' }, { t: 'Eén iemand start de timer. Iedereen in jouw spel ziet dezelfde tijd.' }, { t: 'Even wachten? Tik op Pauze. De timer staat dan stil bij iedereen. Tik op Verder om weer te beginnen.' }, { t: 'Tik op de dobbelsteen. Hij rolt bij iedereen in jouw spel.' }, { t: 'Alleen de telefoon die gooit praat. Zet Lees alles aan op de telefoon die altijd moet praten.' }, { heading: 'Zonder lopen', t: 'Kan iemand niet goed lopen of opstaan? Zet Zonder lopen aan. Dan blijft iedereen zitten en geven jullie de cadeautjes door.' }, { heading: 'Als app op je beginscherm', t: 'Op een iPhone: tik in Safari op Deel en kies Zet op beginscherm. Op Android: tik op de drie puntjes en kies Toevoegen aan startscherm.' }, { heading: 'Meldingen', t: 'Zet ze aan bij Timer. Dan krijg je een bericht als de tijd om is, ook als je telefoon op slot is. Op een iPhone kan dit pas als het spel op je beginscherm staat.' }] },
];
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = t => plain(t).match(/[a-z0-9]+/g) || [];
/* words that mean the same: the longest start wins */
const SYNONYMS = [['steel', 'stel', 'gestol', 'jat'], ['ruil', 'geruil', 'omruil', 'wissel'], ['geef', 'gev', 'gegev', 'doorgev', 'doorgeef'], ['open', 'uitpak', 'geopen', 'uitgepak'], ['cadeau', 'cado', 'kado', 'pakje'], ['kaart', 'actiekaart', 'powerup', 'power'], ['plek', 'plaats', 'stoel'], ['schui', 'opschui', 'geschov', 'doorschui'], ['timer', 'tijd', 'minut', 'wekker'], ['pak', 'gepak', 'neem', 'neme'], ['eind', 'afgelop', 'winn', 'winna'], ['begin', 'start'], ['dobbel', 'steen'], ['lopen', 'zitten', 'opstaan', 'rolstoel']];
const STEMS = SYNONYMS.flatMap((g, i) => g.map(w => [w, i])).sort((a, b) => b[0].length - a[0].length);
const wordGroup = w => { const s = STEMS.find(([b]) => w.startsWith(b)); return s ? s[1] : -1; };
// one or two letters off? Then it is probably a typo
function editDistance(a, b) {
  const D = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) D[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1); }
  return D[a.length][b.length];
}
const matches = (w, z, loose) => w.startsWith(z) || (z.length > 3 && w.includes(z)) || (z.length > 2 && wordGroup(z) >= 0 && wordGroup(z) === wordGroup(w)) || (loose && z.length > 3 && w.length > 3 && editDistance(w, z) <= (z.length > 6 ? 2 : 1));
const DIGITS = { een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6 }, FILLER = new Set('de het een wat doet doe als je ik is in van met mag moet hoe wie en of bij er kan dan ook wanneer waar wordt hoeveel hoelang welke waarom krijg heb hebt heeft zijn er gebeurt betekent'.split(' ')), THROW_WORDS = new Set('gooi gooit gooien gegooid dobbelsteen steen nummer nr worp ogen'.split(' '));
let RULES, ITEMS;
function makeRules() {
  const before = RULES; RULES = rulesFor(); ITEMS = RULES.flatMap(s => s.lines.map(r => ({ s, r, w: words([r.heading || '', r.t, ...(r.tips ? r.tips.t : [])].join(' ')) })));
  if (before && before[0].box) { buildRules(); RULES.forEach((s, i) => { s.box.open = before[i].box.open; }); runSearch(); } // what was open stays open
}
makeRules();
function search(query) {
  let z = words(query); if (!z.length) return null;
  const whole = RULES.find(s => words(s.title).join() === z.join()); if (whole) return { found: ITEMS.filter(i => i.s === whole), left: [], n: 0, chapters: [] };
  let round = 0, n = 0;
  z = z.filter((w, i) => { const m = /^r([1-3])$/.exec(w); if (m) { round = +m[1]; return false; } const v = z[i + 1], c = +v || DIGITS[v]; if (/^rondes?$/.test(w) && c >= 1 && c <= 3) { round = c; z[i + 1] = ''; return false; } return w; }).filter(Boolean);
  const loose = z.filter(w => !THROW_WORDS.has(w) && !FILLER.has(w)), only = z.filter(w => !THROW_WORDS.has(w)); // "een" is only a number when nothing else was typed
  if (only.length === 1 && DIGITS[only[0]]) n = DIGITS[only[0]]; else { const c = z.find(w => /^[1-6]$/.test(w)) || (round ? loose.find(w => DIGITS[w]) : 0); n = +c || DIGITS[c] || 0; }
  const terms = (n || round ? loose : loose.length ? loose : z).filter(w => !(n && (w === String(n) || DIGITS[w] === n)));
  let items = ITEMS.filter(i => (!round || i.s.round === round) && (!n || i.r.n === n || (!round && i.r.also === n)));
  const hits = (ws, q, loosely) => ws.some(w => matches(w, q, loosely)), matching = loosely => items.filter(i => terms.every(q => hits(i.w, q, loosely)));
  // does the word match the name of a chapter? Then you can open that whole chapter
  const chapters = n || round || !terms.length ? [] : RULES.filter(s => terms.every(q => hits(words(s.title), q, false))); let found = matching(false);
  if (!found.length && chapters.length) return { found: ITEMS.filter(i => chapters.includes(i.s)), left: terms, n, chapters: [] };
  if (!found.length && terms.length) found = matching(true);
  if (!found.length && terms.length > 1) { const count = items.map(i => terms.filter(q => hits(i.w, q, false)).length), m = Math.max(0, ...count); if (m) found = items.filter((_, i) => count[i] === m); }
  if (!found.length && (n || round)) found = items; return { found, left: terms, n, chapters };
}
const el = (tag, className, ...children) => { const e = document.createElement(tag); if (className) e.className = className; e.append(...children); return e; };
// dice like the ones on the printed cards
const dieIcon = n => { const s = el('span', 'die'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x=".8" y=".8" width="22.4" height="22.4" rx="3.6" fill="#fff" stroke="#000" stroke-width="1.6"/>${PIPS[n].map(i => `<circle cx="${6 + i % 3 * 6}" cy="${6 + Math.floor(i / 3) * 6}" r="2.2" fill="${n === 1 ? '#D8281E' : '#000'}"/>`).join('')}</svg>`; return s; };
// every task in pieces: the second, fourth... piece is bold, just like on the cards
const boldParts = (r, n, make = t => [t]) => BOLD[r][n - 1].flatMap((t, i) => i % 2 ? [el('b', '', ...make(t))] : t ? make(t) : []);
// mark the words that were found
const highlight = (t, terms) => terms.length ? t.split(/([^\s.,?!:]+)/).map(d => terms.some(q => words(d).some(w => matches(w, q, false))) ? el('mark', '', d) : d) : [t];
function ruleRow(r, s, terms = []) {
  const li = el('li', r.art ? 'card' : r.n ? 'throw' : ''); if (r.n) { const d = dieIcon(r.n); d.append(el('span', 'sr-only', `Gooi je ${r.n}: `)); li.append(d); } if (r.art) { const b = el('span', 'art'); b.innerHTML = r.art; li.append(b); }
  const p = el('div', ''); if (r.heading) p.append(el('b', 'label', ...highlight(r.heading, terms))); p.append(el('p', '', ...(r.n ? boldParts(s.round, r.n, t => highlight(t, terms)) : highlight(r.t, terms)))); if (r.tips) { const u = el('div', 'tips'); r.tips.t.forEach((t, i) => { const best = r.tips.b === i + 1, d = el('p', best ? 'best' : '', el('span', 'round-no', String(i + 1))); d.style.setProperty('--k', COLORS[i + 1]); d.firstChild.prepend(el('span', 'sr-only', 'Ronde ')); d.append(el('span', '', best ? el('b', '', 'Beste moment. ') : '', t)); u.append(d); }); p.append(u); } li.append(p); return li;
}
function buildRules() { $('allRules').replaceChildren(); RULES.forEach(s => { const d = el('details', ''); s.box = d; const h = el('summary', '', el('h2', '', s.title)); if (s.round) h.style.color = COLORS[s.round]; h.insertAdjacentHTML('beforeend', '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'); d.append(h, el('ul', '', ...s.lines.map(r => ruleRow(r, s)))); $('allRules').append(d); }); }
const searchField = $('search'); let roundOpened = false;
function runSearch() {
  const v = search(searchField.value), g = $('results'); $('clear').hidden = !searchField.value; $('allRules').hidden = $('print').hidden = $('seatedRow').hidden = !!v; g.hidden = !v; all('#numbers button').forEach(b => b.setAttribute('aria-pressed', !!v && v.n === +b.dataset.n)); g.replaceChildren(); $('resultCount').textContent = ''; if (!v) return;
  if (!v.found.length) { g.append(el('p', 'none', 'Niks gevonden. Zoek op een nummer van 1 tot 6, of op een woord zoals steel, ruil of timer.')); $('resultCount').textContent = 'Niks gevonden'; return; }
  let s = null, ul; for (const i of v.found) { if (i.s !== s) { s = i.s; const h = el('h2', '', s.title); if (s.round) h.style.color = COLORS[s.round]; ul = el('ul', ''); g.append(h, ul); } ul.append(ruleRow(i.r, s, v.left)); }
  for (const h of v.chapters) { const k = el('button', 'secondary wide', 'Alles van ' + h.title); k.onclick = () => { searchField.value = ''; runSearch(); h.box.open = true; scrollTo(0, h.box.getBoundingClientRect().top + scrollY - 140); h.box.querySelector('summary').focus({ preventScroll: true }); }; g.append(k); }
  $('resultCount').textContent = v.found.length === 1 ? '1 regel gevonden' : v.found.length + ' regels gevonden';
}
searchField.oninput = () => { runSearch(); if (scrollY > 140) scrollTo(0, 0); }; searchField.form.onsubmit = e => { e.preventDefault(); searchField.blur(); };
$('clear').onclick = () => { searchField.value = ''; runSearch(); searchField.focus(); };
[1, 2, 3, 4, 5, 6].forEach(n => { const b = el('button', '', dieIcon(n)); b.type = 'button'; b.dataset.n = n; b.setAttribute('aria-label', 'Wat doet een ' + n + '?'); b.setAttribute('aria-pressed', false); b.onclick = () => { searchField.value = b.getAttribute('aria-pressed') === 'true' ? '' : String(n); runSearch(); scrollTo(0, 0); }; $('numbers').append(b); });
// the first time, the current round is open
function openRules() { if (!RULES[0].box) buildRules(); if (roundOpened || !die) return; roundOpened = true; RULES.find(s => s.round === die.round).box.open = true; }
/* feedback: goes to the maker, without a name */
$('feedback').onsubmit = async e => {
  e.preventDefault(); const field = $('feedbackField'), result = $('feedbackResult'), button = e.target.querySelector('button'), text = field.value.trim(); if (text.length < 2 || button.disabled) return; button.disabled = true; result.textContent = '';
  let r = 0; try { r = (await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })).status; } catch {} button.disabled = false;
  if (r === 200) { field.value = ''; e.target.dataset.sent = ''; result.textContent = 'Dank je. Je bericht is verstuurd.'; } else result.textContent = r === 429 ? 'Het is nu te druk. Probeer het later nog eens.' : 'Het lukt nu niet. Probeer het zo nog eens.';
};
