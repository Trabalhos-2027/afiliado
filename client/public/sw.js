// Service worker do Conexões Creators (PWA).
// Regra de ouro: REDE PRIMEIRO para páginas e dados (sempre pega a versão nova),
// com o app guardado em cache só como reserva quando está sem internet.
// Assim, depois de uma atualização, ninguém fica preso numa versão antiga.
const VERSION = 'cnx-v3';
const APP_SHELL = 'shell-' + VERSION;
const ASSETS = 'assets-' + VERSION;

// Arquivos fixos do app, guardados já na instalação para abrir offline.
const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon.ico',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(APP_SHELL)
      // allSettled: se um arquivo faltar, não derruba a instalação inteira.
      .then(cache => Promise.allSettled(SHELL_URLS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== APP_SHELL && key !== ASSETS)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Arquivos com hash no nome (imutáveis) e imagens: cache primeiro, rápido.
function ehArquivoFixo(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/logos/') ||
    url.pathname.startsWith('/brands/') ||
    url.pathname.startsWith('/products/')
  );
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Só cuida do próprio site.
  if (url.origin !== self.location.origin) return;
  // API sempre direto na rede, sem cache.
  if (url.pathname.startsWith('/api/')) return;

  // Abrir uma página: rede primeiro; offline, cai para o app guardado.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copia = res.clone();
          caches.open(APP_SHELL).then(c => c.put('/index.html', copia)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('/index.html')))
    );
    return;
  }

  // Arquivos fixos: cache primeiro; em paralelo, atualiza a cópia guardada.
  if (ehArquivoFixo(url)) {
    event.respondWith(
      caches.match(req).then(guardado => {
        const daRede = fetch(req)
          .then(res => {
            if (res && res.status === 200) {
              const copia = res.clone();
              caches.open(ASSETS).then(c => c.put(req, copia)).catch(() => {});
            }
            return res;
          })
          .catch(() => guardado);
        return guardado || daRede;
      })
    );
    return;
  }

  // Demais GET: rede primeiro, cache como reserva.
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200) {
          const copia = res.clone();
          caches.open(ASSETS).then(c => c.put(req, copia)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

// A página pode pedir para o novo service worker assumir na hora.
self.addEventListener('message', event => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

// Notificações push.
self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || 'Conexões Creators';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Você tem uma novidade.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'conexoes',
      data: { url: data.url || '/' },
      requireInteraction: false,
    })
  );
});

// Clique na notificação: foca uma janela aberta ou abre uma nova.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const destino = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
      for (const client of lista) {
        if ('focus' in client) {
          if (client.navigate) client.navigate(destino);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(destino);
    })
  );
});
