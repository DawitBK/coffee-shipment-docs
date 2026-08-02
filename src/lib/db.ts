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
