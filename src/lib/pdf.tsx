import { Document, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 10, fontFamily: 'Helvetica' },
  title: { fontSize: 18, marginBottom: 4, color: '#4a3323' },
  subtitle: { fontSize: 10, color: '#6f4e37', marginBottom: 16 },
  sectionHeading: { fontSize: 13, marginBottom: 4, color: '#4a3323', fontWeight: 700 },
  metaRow: { flexDirection: 'row', marginBottom: 10 },
  metaItem: { fontSize: 9, color: '#333', marginRight: 14 },
  photoRow: { flexDirection: 'row', marginBottom: 10 },
  photoCell: { width: '31.5%', marginRight: '2.75%' },
  photoCellLast: { width: '31.5%' },
  photoImage: { width: '100%', height: 140, borderRadius: 3 },
  photoCaption: { fontSize: 7, color: '#666', marginTop: 2, textAlign: 'center' },
  footer: {
    position: 'absolute',
    bottom: 12,
    left: 28,
    right: 28,
    fontSize: 8,
    color: '#999',
    textAlign: 'center',
  },
});

export interface PdfPhotoInput {
  dataUrl: string;
  capturedAt: number;
}

export interface PdfCertSectionInput {
  certNumber: string;
  coffeeType: string;
  grade: string;
  photos: PdfPhotoInput[];
}

export interface PdfContractInput {
  contractNumber: string;
  sections: PdfCertSectionInput[];
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString();
}

const PHOTOS_PER_ROW = 3;

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

function ContractDocument({ data }: { data: PdfContractInput }) {
  return (
    <Document title={`Contract ${data.contractNumber}`}>
      {data.sections.map((section, sIndex) => (
        <Page key={sIndex} size="A4" style={styles.page} break={sIndex > 0}>
          {sIndex === 0 && (
            <View>
              <Text style={styles.title}>Contract {data.contractNumber}</Text>
              <Text style={styles.subtitle}>Generated {new Date().toLocaleString()}</Text>
            </View>
          )}
          <Text style={styles.sectionHeading}>Cert Number: {section.certNumber}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaItem}>Coffee type: {section.coffeeType || '—'}</Text>
            <Text style={styles.metaItem}>Grade: {section.grade || '—'}</Text>
            <Text style={styles.metaItem}>{section.photos.length} photo(s)</Text>
          </View>
          <View>
            {chunk(section.photos, PHOTOS_PER_ROW).map((row, rowIndex) => (
              <View key={rowIndex} style={styles.photoRow}>
                {row.map((p, i) => (
                  <View key={i} style={i === row.length - 1 ? styles.photoCellLast : styles.photoCell}>
                    {/* @react-pdf/renderer's Image is unrelated to next/image or <img> — no alt prop exists. */}
                    {/* eslint-disable-next-line jsx-a11y/alt-text */}
                    <Image src={p.dataUrl} style={styles.photoImage} />
                    <Text style={styles.photoCaption}>
                      {rowIndex * PHOTOS_PER_ROW + i + 1} — {formatDate(p.capturedAt)}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
          <Text
            style={styles.footer}
            fixed
            render={({ pageNumber, totalPages }) => `Contract ${data.contractNumber} — page ${pageNumber} of ${totalPages}`}
          />
        </Page>
      ))}
    </Document>
  );
}

export async function buildPdfBlob(data: PdfContractInput): Promise<Blob> {
  return pdf(<ContractDocument data={data} />).toBlob();
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
