/* ---- on the table: after 5 seconds the timer fills the screen and can be read from two sides. A tap brings the buttons back. */
let fullTimer = 0; const bodyClasses = document.body.classList, onTimerScreen = () => !$('running').hidden || !$('scary').hidden, isFull = () => bodyClasses.contains('full');
// while paused the screen does not fill by itself: you want to see the Resume button
function goFull(manual) { clearTimeout(fullTimer); if (!onTimerScreen() || (!manual && running && running.paused)) return; if (!$('soundButton').hidden || document.querySelector('dialog[open]')) { fullTimer = setTimeout(goFull, 2000); return; } bodyClasses.add('full'); }
function showButtons() { bodyClasses.remove('full'); clearTimeout(fullTimer); if (onTimerScreen()) fullTimer = setTimeout(goFull, 5000); }
// hide the bars of the browser too, where that is allowed (not on an iPhone)
const enterFullscreen = () => { const e = document.documentElement; if (e.requestFullscreen && !document.fullscreenElement) e.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); };
const leaveFullscreen = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
function updateFull(id, wasFull) { if (id === 'running' || id === 'scary') { if (wasFull && !(running && running.paused)) bodyClasses.add('full'); else showButtons(); } else { clearTimeout(fullTimer); if (id !== 'done') leaveFullscreen(); } $('themeColor').content = { scary: '#190306' }[id] || (bodyClasses.contains('r2') ? '#1F4FB5' : bodyClasses.contains('r3') ? '#D8281E' : '#ffffff'); }
const updateTable = () => { const t = $('time').textContent; all('#tableView b').forEach(b => { if (b.textContent !== t) b.textContent = t; }); };
for (const id of ['running', 'scary']) $(id).addEventListener('click', e => { if (e.target.closest('button')) return; if (isFull()) showButtons(); else goFull(true); });
$('fullButton').onclick = () => { enterFullscreen(); goFull(true); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && isFull()) showButtons(); });
