import jsPDF from 'jspdf';
import { format, parseISO } from 'date-fns';
import rprxLogo from '@/assets/rprx-logo.png';
import { discoverySections } from './modules';

export interface CertificateRecord {
  certificate_id: string;
  full_name: string;
  role: string;
  issue_date: string; // yyyy-MM-dd
  expiration_date: string; // yyyy-MM-dd
}

async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = rprxLogo;
    });
    return img;
  } catch {
    return null;
  }
}

export async function buildCertificatePdf(cert: CertificateRecord): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, w, h, 'F');
  doc.setDrawColor(6, 107, 239);
  doc.setLineWidth(2);
  doc.rect(10, 10, w - 20, h - 20, 'S');
  doc.setDrawColor(250, 148, 46);
  doc.setLineWidth(0.5);
  doc.rect(15, 15, w - 30, h - 30, 'S');

  const logo = await loadLogo();
  if (logo) doc.addImage(logo, 'PNG', w / 2 - 15, 22, 30, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.text('CERTIFICATE OF COMPLETION', w / 2, 58, { align: 'center' });

  doc.setFontSize(32);
  doc.setTextColor(6, 107, 239);
  doc.setFont('helvetica', 'bold');
  doc.text('RPRx Certified Advisor', w / 2, 72, { align: 'center' });

  doc.setDrawColor(250, 148, 46);
  doc.setLineWidth(1);
  doc.line(w / 2 - 50, 78, w / 2 + 50, 78);

  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.setFont('helvetica', 'normal');
  doc.text('This certifies that', w / 2, 90, { align: 'center' });

  // Shrink long names so they stay inside the border
  let nameSize = 28;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(nameSize);
  while (nameSize > 14 && doc.getTextWidth(cert.full_name) > w - 60) {
    nameSize -= 1;
    doc.setFontSize(nameSize);
  }
  doc.setTextColor(30, 30, 30);
  doc.text(cert.full_name, w / 2, 105, { align: 'center' });

  doc.setFontSize(14);
  doc.setTextColor(100, 100, 100);
  doc.setFont('helvetica', 'normal');
  doc.text(cert.role, w / 2, 115, { align: 'center' });

  doc.setFontSize(11);
  doc.setTextColor(80, 80, 80);
  doc.text(
    doc.splitTextToSize(
      'Has successfully completed the RPRx Certified Advisor certification program and demonstrated proficiency in the Four Horsemen Framework.',
      200,
    ),
    w / 2,
    128,
    { align: 'center' },
  );

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Issue Date: ${format(parseISO(cert.issue_date), 'MMMM d, yyyy')}`, w / 2 - 50, 150, { align: 'center' });
  doc.text(`Expiration Date: ${format(parseISO(cert.expiration_date), 'MMMM d, yyyy')}`, w / 2 + 50, 150, { align: 'center' });

  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text(`Certificate ID: ${cert.certificate_id}`, w / 2, 163, { align: 'center' });

  doc.setFontSize(7);
  doc.setTextColor(140, 140, 140);
  doc.text(
    doc.splitTextToSize(
      'This certification confirms understanding of the RPRx framework and client conversation approach. It does not grant authority to provide tax or legal advice.',
      180,
    ),
    w / 2,
    178,
    { align: 'center' },
  );

  return doc;
}

export async function downloadCertificatePdf(cert: CertificateRecord) {
  const doc = await buildCertificatePdf(cert);
  doc.save(`RPRx-Certificate-${cert.certificate_id}.pdf`);
}

export function buildDiscoveryOnePagerPdf(): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const w = doc.internal.pageSize.getWidth();
  const left = 18;
  const width = w - left * 2;
  let y = 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(6, 107, 239);
  doc.text('RPRx Discovery Questions', left, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(100, 100, 100);
  doc.text('Advisor One Pager', left, y);
  y += 4;
  doc.setDrawColor(250, 148, 46);
  doc.setLineWidth(0.8);
  doc.line(left, y, w - left, y);
  y += 9;

  for (const section of discoverySections) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(30, 30, 30);
    doc.text(`${section.horseman} Horseman`, left, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(50, 50, 50);
    for (const q of section.questions) {
      const lines = doc.splitTextToSize(`"${q}"`, width - 6);
      doc.text('•', left, y);
      doc.text(lines, left + 5, y);
      y += lines.length * 4.6 + 1;
    }
    y += 1;
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    const signals = doc.splitTextToSize(`Signals to listen for: ${section.signals}`, width);
    doc.text(signals, left, y);
    y += signals.length * 4.2 + 0.5;
    doc.setTextColor(190, 40, 40);
    const avoid = doc.splitTextToSize(`What NOT to do: ${section.avoid}`, width);
    doc.text(avoid, left, y);
    y += avoid.length * 4.2 + 8;
  }

  doc.setFontSize(7.5);
  doc.setTextColor(140, 140, 140);
  doc.text(
    doc.splitTextToSize(
      'For educational use in client conversations. This is not tax, legal or financial advice. All strategies must be reviewed with licensed professionals.',
      width,
    ),
    left,
    doc.internal.pageSize.getHeight() - 14,
  );
  return doc;
}

export function downloadDiscoveryOnePager() {
  buildDiscoveryOnePagerPdf().save('RPRx-Discovery-Questions-One-Pager.pdf');
}
