import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Contract, CertSection, Photo, ShareStagingBatch } from '@/types';

// NOTE: public/sw.js opens this same database directly with the native
// indexedDB API (it can't import this module — it's an unbundled static
// file). If you change DB_NAME, DB_VERSION, or the store/index layout,
// mirror the change in public/sw.js's openDb() or the two will fall out
// of sync.
const DB_NAME = 'coffee-shipment-docs';
const DB_VERSION = 1;

interface CoffeeDocsDB extends DBSchema {
  contracts: {
    key: string;
    value: Contract;
  };
  certSections: {
    key: string;
    value: CertSection;
    indexes: { 'by-contractNumber': string };
  };
  photos: {
    key: string;
    value: Photo;
    indexes: { 'by-certSectionId': string };
  };
  shareStaging: {
    key: string;
    value: ShareStagingBatch;
  };
}

let dbPromise: Promise<IDBPDatabase<CoffeeDocsDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<CoffeeDocsDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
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
      },
    });
  }
  return dbPromise;
}

// --- Contracts ---

export async function listContracts(): Promise<Contract[]> {
  const db = await getDb();
  const all = await db.getAll('contracts');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getContract(contractNumber: string): Promise<Contract | undefined> {
  const db = await getDb();
  return db.get('contracts', contractNumber);
}

export async function ensureContract(contractNumber: string): Promise<Contract> {
  const db = await getDb();
  const existing = await db.get('contracts', contractNumber);
  if (existing) return existing;
  const now = Date.now();
  const contract: Contract = {
    contractNumber,
    createdAt: now,
    updatedAt: now,
    status: 'draft',
  };
  await db.put('contracts', contract);
  return contract;
}

async function touchContract(contractNumber: string): Promise<void> {
  const db = await getDb();
  const existing = await db.get('contracts', contractNumber);
  if (existing) {
    existing.updatedAt = Date.now();
    await db.put('contracts', existing);
  }
}

/** Corrects a mistyped contract number after the fact. contractNumber is
 * both the contracts store's primary key and a denormalized field on every
 * cert section and photo (for indexing), so this has to migrate all three
 * rather than a plain rename. */
export async function renameContract(oldNumber: string, newNumber: string): Promise<void> {
  if (oldNumber === newNumber) return;
  const db = await getDb();

  const [existing, clash] = await Promise.all([
    db.get('contracts', oldNumber),
    db.get('contracts', newNumber),
  ]);
  if (!existing) throw new Error(`Contract ${oldNumber} not found.`);
  if (clash) throw new Error(`A contract numbered ${newNumber} already exists.`);

  const sections = await db.getAllFromIndex('certSections', 'by-contractNumber', oldNumber);

  const tx = db.transaction(['contracts', 'certSections', 'photos'], 'readwrite');
  const certStore = tx.objectStore('certSections');
  const photoStore = tx.objectStore('photos');

  await tx.objectStore('contracts').put({ ...existing, contractNumber: newNumber, updatedAt: Date.now() });
  await tx.objectStore('contracts').delete(oldNumber);

  for (const section of sections) {
    await certStore.put({ ...section, contractNumber: newNumber });
    const photos = await photoStore.index('by-certSectionId').getAll(section.id);
    for (const photo of photos) {
      await photoStore.put({ ...photo, contractNumber: newNumber });
    }
  }

  await tx.done;
}

/** Wipes a contract number completely — every cert section and every photo
 * under it, plus the contract row itself — so it's a true clean slate: the
 * next time this contractNumber is used, listCertSections() finds nothing
 * and the coffee-type/grade inheritance lock in CertBatchForm won't kick
 * in. A plain delete of just the contracts row is NOT enough: cert
 * sections are looked up by their own `contractNumber` field (an index),
 * independent of whether a contracts row exists, so orphaned sections
 * would keep locking the fields and would resurface on the contract page
 * the next time this number was reused. */
export async function deleteContract(contractNumber: string): Promise<void> {
  const db = await getDb();
  const sections = await db.getAllFromIndex('certSections', 'by-contractNumber', contractNumber);
  const photosBySection = await Promise.all(
    sections.map((s) => db.getAllFromIndex('photos', 'by-certSectionId', s.id))
  );

  const tx = db.transaction(['contracts', 'certSections', 'photos'], 'readwrite');
  const photoStore = tx.objectStore('photos');
  const certStore = tx.objectStore('certSections');

  for (const photos of photosBySection) {
    for (const photo of photos) {
      await photoStore.delete(photo.id);
    }
  }
  for (const section of sections) {
    await certStore.delete(section.id);
  }
  await tx.objectStore('contracts').delete(contractNumber);

  await tx.done;
}

export async function finalizeContract(contractNumber: string): Promise<void> {
  const db = await getDb();
  const existing = await db.get('contracts', contractNumber);
  if (!existing) return;
  existing.status = 'finalized';
  existing.finalizedAt = Date.now();
  existing.updatedAt = existing.finalizedAt;
  await db.put('contracts', existing);
}

// --- Cert sections ---

export async function listCertSections(contractNumber: string): Promise<CertSection[]> {
  const db = await getDb();
  const sections = await db.getAllFromIndex('certSections', 'by-contractNumber', contractNumber);
  return sections.sort((a, b) => a.createdAt - b.createdAt);
}

export async function addCertSection(input: Omit<CertSection, 'id' | 'createdAt'>): Promise<CertSection> {
  const db = await getDb();
  await ensureContract(input.contractNumber);
  const section: CertSection = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  await db.put('certSections', section);
  await touchContract(input.contractNumber);
  return section;
}

export async function deleteCertSection(certSectionId: string, contractNumber: string): Promise<void> {
  const db = await getDb();
  const photos = await db.getAllFromIndex('photos', 'by-certSectionId', certSectionId);
  const tx = db.transaction(['certSections', 'photos'], 'readwrite');
  await tx.objectStore('certSections').delete(certSectionId);
  await Promise.all(photos.map((p) => tx.objectStore('photos').delete(p.id)));
  await tx.done;
  await touchContract(contractNumber);
}

export async function updateCertSection(
  certSectionId: string,
  updates: Pick<CertSection, 'certNumber' | 'coffeeType' | 'grade'>
): Promise<void> {
  const db = await getDb();
  const existing = await db.get('certSections', certSectionId);
  if (!existing) return;
  await db.put('certSections', { ...existing, ...updates });
  await touchContract(existing.contractNumber);
}

// --- Photos ---

export async function listPhotos(certSectionId: string): Promise<Photo[]> {
  const db = await getDb();
  return db.getAllFromIndex('photos', 'by-certSectionId', certSectionId);
}

export async function addPhoto(photo: Photo): Promise<void> {
  const db = await getDb();
  await db.put('photos', photo);
  await touchContract(photo.contractNumber);
}

export async function deletePhoto(photoId: string, contractNumber: string): Promise<void> {
  const db = await getDb();
  await db.delete('photos', photoId);
  await touchContract(contractNumber);
}

// --- Share staging (written by the service worker, read/cleared by the app) ---

export async function getShareStagingBatch(batchId: string): Promise<ShareStagingBatch | undefined> {
  const db = await getDb();
  return db.get('shareStaging', batchId);
}

export async function deleteShareStagingBatch(batchId: string): Promise<void> {
  const db = await getDb();
  await db.delete('shareStaging', batchId);
}
