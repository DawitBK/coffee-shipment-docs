'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listContracts } from '@/lib/db';
import type { Contract } from '@/types';

export default function HomePage() {
  const [contracts, setContracts] = useState<Contract[] | null>(null);

  useEffect(() => {
    listContracts().then(setContracts);
  }, []);

  return (
    <main className="max-w-2xl mx-auto p-4 space-y-6 w-full">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-[#4a3323]">Coffee Shipment Docs</h1>
        <Link
          href="/share-target"
          className="bg-[#6f4e37] text-white rounded px-3 py-2 text-sm font-medium"
        >
          + Add Photos
        </Link>
      </header>

      {contracts === null && <p className="text-[#6f4e37]">Loading…</p>}

      {contracts !== null && contracts.length === 0 && (
        <p className="text-[#6f4e37]">
          No contracts yet. Share photos from your gallery into this app, or tap “+ Add Photos” above.
        </p>
      )}

      <ul className="space-y-2">
        {contracts?.map((c) => (
          <li key={c.contractNumber}>
            <Link
              href={`/contracts/${encodeURIComponent(c.contractNumber)}`}
              className="flex items-center justify-between bg-white border border-[#e5dbc9] rounded px-4 py-3"
            >
              <span className="font-medium text-[#4a3323]">{c.contractNumber}</span>
              <span
                className={`text-xs rounded px-2 py-1 ${
                  c.status === 'finalized' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {c.status === 'finalized' ? 'Finalized' : 'Draft'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
