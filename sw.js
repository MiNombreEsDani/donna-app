// Service worker: permite instalar la app y abrirla sin conexión.
// Los datos siempre se piden en directo a Supabase (no se guardan aquí).
const VERSION = 'donna-v3';
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'app.js', 'frases.js', 'config.js', 'vendor/supabase-2.119.0.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-96.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('donna-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Red primero (para recibir siempre la última versión); si no hay conexión, la copia guardada.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Avisos de Donna. Al tocarlos se abre la tarea, con el correo dentro
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Donna', { body: d.texto || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'aviso-' + (d.id || Date.now()), vibrate: [120, 60, 120], lang: 'es', data: { tarea: d.tarea || null } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const t = e.notification.data?.tarea;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { if (t) c.postMessage({ tarea: t }); return c.focus(); }
    return self.clients.openWindow(self.registration.scope + (t ? '?tarea=' + encodeURIComponent(t) : ''));
  }));
});
