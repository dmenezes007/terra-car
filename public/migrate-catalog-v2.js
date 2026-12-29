// Only migrate browsers that used the old home screen. Leave offline assets and user preferences intact.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const legacy = await caches.delete('terra-public-api-cache');
    await caches.delete('terracar-public-api-v1');
    if (!legacy) return;
    await self.clients.claim();
    const windows = await self.clients.matchAll({type: 'window'});
    // Navigation waits for activation, so it must not hold the activate event open.
    void Promise.allSettled(windows.filter(client => new URL(client.url).pathname === '/')
      .map(client => client.navigate(client.url)));
  })());
});
