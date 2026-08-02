import { Document, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 10, fontFamily: 'Helvetica' },
  title: {
    fontSize: 13,
    fontWeight: 700,
    color: '#000',
    backgroundColor: '#ffff00',
    marginBottom: 16,
  },
  sectionHeading: { fontSize: 11, marginBottom: 12, color: '#000', fontWeight: 700 },
  photoRow: { flexDirection: 'row', marginBottom: 10 },
  photoCell: { width: '31.5%', marginRight: '2.75%' },
  photoCellLast: { width: '31.5%' },
  photoImage: { width: '100%', height: 140, borderRadius: 3 },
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

const PHOTOS_PER_ROW = 3;

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

function buildTitle(data: PdfContractInput): string {
  const { coffeeType, grade } = data.sections[0] ?? { coffeeType: '', grade: '' };
  const certList = data.sections.map((s) => s.certNumber).join(', ');
  // Strip any "Stuffing for" the contract number itself already starts
  // with (e.g. if it was typed in as part of the contract number) so the
  // fixed prefix below never ends up doubled.
  const contractNumber = data.contractNumber.replace(/^\s*stuffing for\s+/i, '');
  return [`Stuffing for ${contractNumber}`, coffeeType, grade, `Cert No. ${certList}`]
    .filter(Boolean)
    .join(' ');
}

function ContractDocument({ data }: { data: PdfContractInput }) {
  const title = buildTitle(data);
  return (
    <Document title={`Contract ${data.contractNumber}`}>
      {data.sections.map((section, sIndex) => (
        <Page key={sIndex} size="A4" style={styles.page} break={sIndex > 0}>
          {sIndex === 0 && (
            <Text style={styles.title}>{title}</Text>
          )}
          <Text style={styles.sectionHeading}>Cert No. {section.certNumber}</Text>
          <View>
            {chunk(section.photos, PHOTOS_PER_ROW).map((row, rowIndex) => (
              <View key={rowIndex} style={styles.photoRow}>
                {row.map((p, i) => (
                  <View key={i} style={i === row.length - 1 ? styles.photoCellLast : styles.photoCell}>
                    {/* @react-pdf/renderer's Image is unrelated to next/image or <img> — no alt prop exists. */}
                    {/* eslint-disable-next-line jsx-a11y/alt-text */}
                    <Image src={p.dataUrl} style={styles.photoImage} />
                  </View>
                ))}
              </View>
            ))}
          </View>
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
