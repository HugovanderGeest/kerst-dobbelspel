/* ---- as an app on your home screen, with a notification when the time is up */
const asApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, UA = navigator.userAgent;
const isIos = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), isAndroid = /Android/.test(UA), onPhone = isIos || isAndroid;
const onComputer = !onPhone && matchMedia('(hover: hover) and (pointer: fine)').matches; // a laptop or desktop
const canNotify = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// the app remembers which game you belong to
document.querySelector('link[rel="manifest"]').href = '/api/manifest?game=' + CODE;
let installPrompt = null, notifyBusy = false, notifyError = '';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; showAppState(); });
addEventListener('appinstalled', () => { installPrompt = null; $('install').hidden = $('steps').hidden = true; $('appIntro').textContent = 'Gelukt. Het spel staat nu op je beginscherm.'; });
const notifies = () => canNotify && Notification.permission === 'granted' && remember('notify') === 'on';
function showAppState() {
  $('install').closest('section').hidden = asApp; $('install').hidden = !installPrompt; $('steps').hidden = !!installPrompt; $('ios').hidden = isAndroid; $('android').hidden = isIos; all('#steps h4').forEach(h => { h.hidden = onPhone; });
  if (!onPhone) $('appIntro').textContent = installPrompt ? 'Zo komt het spel tussen je andere apps te staan.' : 'Open deze site op je telefoon. Doe daar het volgende.';
  const on = notifies(), blocked = canNotify && Notification.permission === 'denied';
  $('appName').textContent = asApp ? 'Meldingen' : 'Zet op je beginscherm'; $('appNote').textContent = !asApp ? 'Met een melding als de tijd om is' : on ? 'Staan aan' : 'Staan uit'; $('appTitle').textContent = asApp ? 'Meldingen' : 'Op je beginscherm';
  $('notifyButton').hidden = !canNotify || blocked; $('notifyButton').textContent = notifyBusy ? 'Even wachten' : on ? 'Meldingen uitzetten' : 'Meldingen aanzetten'; $('notifyButton').className = on ? 'secondary' : 'primary';
  $('notifyText').textContent = notifyError || (blocked ? 'Je hebt meldingen geblokkeerd. Zet ze aan bij de instellingen van je telefoon.' : on ? 'Ze staan aan. Je krijgt een bericht als de tijd om is, ook als je telefoon op slot is.' : canNotify ? 'Je krijgt een bericht als de tijd om is, ook als je telefoon op slot is.' : isIos && !asApp ? 'Dit kan pas als het spel op je beginscherm staat. Open het daar en tik op Meldingen.' : 'Deze browser kan geen meldingen sturen.');
}
async function subscribe(trial) {
  const registration = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; const { key } = await (await fetch('/api/key')).json(), k = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let a = await registration.pushManager.getSubscription(); const oldKey = a && a.options.applicationServerKey && new Uint8Array(a.options.applicationServerKey); if (oldKey && oldKey.some((v, i) => v !== k[i])) { await a.unsubscribe(); a = null; }
  a = a || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); const { endpoint, keys } = a.toJSON(); return (await send('notify', { on: true, endpoint, ...keys, trial })).ok;
}
async function enableNotifications() {
  if (!canNotify || notifyBusy) return; notifyBusy = true; notifyError = ''; showAppState();
  try { if (await Notification.requestPermission() === 'granted') { const result = await Promise.race([subscribe(true), new Promise(k => setTimeout(k, 15000, 'quiet'))]); if (result === true) remember('notify', 'on'); else notifyError = result ? 'Het lukt niet op deze wifi. Zet wifi even uit en probeer het nog eens.' : 'Het lukt nu niet. Probeer het zo nog eens.'; } } catch (e) { console.warn(e); notifyError = 'Het lukt nu niet. Probeer het zo nog eens.'; }
  notifyBusy = false; showAppState();
}
async function disableNotifications() { remember('notify', 'off'); showAppState(); try { const registration = await navigator.serviceWorker.getRegistration(), a = registration && await registration.pushManager.getSubscription(); if (a) { send('notify', { on: false, endpoint: a.endpoint }); await a.unsubscribe(); } } catch {} }
const openApp = () => { notifyError = ''; showAppState(); openDialog('appDialog'); };
async function installApp() { const v = installPrompt; if (!v) return; installPrompt = null; await v.prompt().catch(() => {}); await v.userChoice.catch(() => {}); showAppState(); }
$('appButton').onclick = openApp; $('install').onclick = installApp; $('notifyButton').onclick = () => notifies() ? disableNotifications() : enableNotifications();
showAppState(); if (notifies()) subscribe(false).catch(() => {});
/* the first time: a short greeting, and how to put the game on your phone. The tap also unlocks the sound. */
/* on a computer: the game belongs on your phone, but you can print here. Once per tab, and not for people who read the rules */
let pcSeen = false; try { pcSeen = !!sessionStorage.getItem('kerst-pc'); } catch {}
function suggestPhone() {
  if (!onComputer || pcSeen || sharedCode || currentPage() === 'rules' || running || phase || !$('done').hidden || document.querySelector('dialog[open]')) return false;
  $('pcQr').innerHTML = qr(SITE + '?' + CODE); openDialog('pcDialog'); return true;
}
$('pcDialog').addEventListener('close', () => { pcSeen = true; try { sessionStorage.setItem('kerst-pc', '1'); } catch {} setTimeout(askToJoin); });
function greet() {
  if (onComputer && !sharedCode || remember('welcome') === '2' || phase || !$('done').hidden) return; const joinText = [sharedCode && `Je speelt mee in spel ${CODE}.`, (seated || seatedLink) && 'Jullie spelen zonder lopen. Iedereen blijft zitten.'].filter(Boolean).join(' '); $('helloJoin').textContent = joinText; $('helloJoin').hidden = !joinText;
  const tip = asApp ? canNotify && !notifies() : onPhone; $('helloApp').hidden = $('helloDo').hidden = !tip; $('rulesFirst').hidden = tip; $('helloStart').className = (tip ? 'secondary' : 'primary') + ' close';
  if (asApp) { $('helloTip').textContent = 'Zet de meldingen aan. Dan krijg je een bericht als de tijd om is.'; $('helloDo').textContent = 'Meldingen aanzetten'; } openDialog('hello');
}
$('helloDo').onclick = () => { closeDialogs(); if (asApp) enableNotifications().then(() => { if (!notifies()) openDialog('appDialog'); }); else openApp(); };
$('hello').addEventListener('close', () => remember('welcome', '2')); $('rulesFirst').onclick = () => { closeDialogs(); go('rules'); };
