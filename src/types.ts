export type ExifSource = 'exif' | 'fallback-order';

export type ContractStatus = 'draft' | 'finalized';

export interface Contract {
  contractNumber: string;
  createdAt: number;
  updatedAt: number;
  status: ContractStatus;
  finalizedAt?: number;
}

export interface CertSection {
  id: string;
  contractNumber: string;
  certNumber: string;
  coffeeType: string;
  grade: string;
  createdAt: number;
}

export interface Photo {
  id: string;
  certSectionId: string;
  contractNumber: string;
  fileBlob: Blob;
  thumbnailBlob: Blob;
  capturedAt: number;
  exifSource: ExifSource;
  receivedOrder: number;
  originalFileName: string;
  mimeType: string;
}

export interface StagedFile {
  name: string;
  blob: Blob;
  type: string;
}

export interface ShareStagingBatch {
  batchId: string;
  receivedAt: number;
  files: StagedFile[];
}
