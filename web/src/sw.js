/* show a notification when the timer goes off, also when the phone is locked */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let b = {}; try { b = e.data.json(); } catch {}
  e.waitUntil((async () => {
    // already looking at the game? Then you see and hear it there. Safari always wants a notification.
    const watching = (await self.clients.matchAll({ type: 'window' })).some(c => c.visibilityState === 'visible');
    if (watching && !b.trial && /Chrome\//.test(navigator.userAgent)) return;
    await self.registration.showNotification(b.title || 'Kerst dobbelspel', { body: b.text || 'Kijk op de timer.', icon: '/icon-192.png?v=2', badge: '/badge.png?v=2', tag: 'timer', renotify: !b.quiet, silent: !!b.quiet, ...(b.quiet ? {} : { vibrate: [400, 150, 400, 150, 400] }), data: { url: b.url || '/' } });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(c => c.length ? c[0].focus() : self.clients.openWindow(e.notification.data.url)));
});
