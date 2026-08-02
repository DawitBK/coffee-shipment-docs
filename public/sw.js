// Plain, unbundled service worker (Next.js does not process files under
// public/). Its two jobs:
//   1. Satisfy PWA installability (Chrome requires a registered SW with a
//      fetch handler).
//   2. Intercept the Android share-sheet's POST to /share-target *before*
//      it ever leaves the browser, so the multipart photo payload never
//      has to pass through a Vercel serverless function (which caps
//      request bodies around ~4.5MB — well under a batch of full-res
//      phone photos).
//
// It stashes the shared files into the same IndexedDB database the app
// uses (src/lib/db.ts) and redirects to a page that reads them back out.
// If you change the DB name/version/store layout in db.ts, mirror the
// change here — this file can't import that module, it's static.

const DB_NAME = 'coffee-shipment-docs';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('contracts')) {
        db.createObjectStore('contracts', { keyPath: 'contractNumber' });
      }
      if (!db.objectStoreNames.contains('certSections')) {
        const store = db.createObjectStore('certSections', { keyPath: 'id' });
        store.createIndex('by-contractNumber', 'contractNumber');
      }
      if (!db.objectStoreNames.contains('photos')) {
        const store = db.createObjectStore('photos', { keyPath: 'id' });
        store.createIndex('by-certSectionId', 'certSectionId');
      }
      if (!db.objectStoreNames.contains('shareStaging')) {
        db.createObjectStore('shareStaging', { keyPath: 'batchId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function putStagingBatch(batch) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction('shareStaging', 'readwrite');
        tx.objectStore('shareStaging').put(batch);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function makeBatchId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(handleShareTarget(event.request));
  }
});

async function handleShareTarget(request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll('photos').filter((f) => f && typeof f === 'object' && f.size > 0);

    if (files.length === 0) {
      return Response.redirect('/share-target?error=nofiles', 303);
    }

    const batchId = makeBatchId();
    await putStagingBatch({
      batchId,
      receivedAt: Date.now(),
      files: files.map((f) => ({ name: f.name, blob: f, type: f.type })),
    });

    return Response.redirect(`/share-target?batch=${batchId}`, 303);
  } catch {
    return Response.redirect('/share-target?error=1', 303);
  }
}
