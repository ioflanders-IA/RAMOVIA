import { jsPDF } from 'jspdf';
import { CompanyProfile, Quote } from '../types';
import { formatCurrencyIT, formatDateIT } from './quoteUtils';

interface RasterizedLogo {
  dataUrl: string;
  aspectRatio: number;
}

let cachedLogoPromise: Promise<RasterizedLogo | null> | null = null;

async function loadRamoviaLogoPng(): Promise<RasterizedLogo | null> {
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = (async () => {
    try {
      const response = await fetch('/RAMOVIA_Logo_long.svg');
      if (!response.ok) return null;
      const svgText = await response.text();
      const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(svgBlob);

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = (err) => reject(err);
          el.src = blobUrl;
        });

        // ViewBox of RAMOVIA_Logo_long.svg is 3295.3 x 1085.57 (~3.0355 : 1)
        const naturalW = img.naturalWidth || 3295;
        const naturalH = img.naturalHeight || 1086;
        const aspectRatio = naturalW / naturalH;

        const targetW = 1200;
        const targetH = Math.round(targetW / aspectRatio);
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        return {
          dataUrl: canvas.toDataURL('image/png'),
          aspectRatio,
        };
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    } catch {
      return null;
    }
  })();

  return cachedLogoPromise;
}

function sanitizeFilePart(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function buildFooterLines(profile: CompanyProfile): string[] {
  const line1Parts: string[] = [];
  if (profile.companyName.trim()) line1Parts.push(profile.companyName.trim());
  if (profile.address.trim()) line1Parts.push(profile.address.trim());

  const line2Parts: string[] = [];
  if (profile.vatOrTaxCode.trim()) line2Parts.push(`P.IVA / C.F.: ${profile.vatOrTaxCode.trim()}`);
  if (profile.phone.trim()) line2Parts.push(`Tel: ${profile.phone.trim()}`);
  if (profile.email.trim()) line2Parts.push(profile.email.trim());

  const line3Parts: string[] = [];
  if (profile.pec.trim()) line3Parts.push(`PEC: ${profile.pec.trim()}`);
  if (profile.iban.trim()) line3Parts.push(`IBAN: ${profile.iban.trim()}`);

  const lines: string[] = [];
  if (line1Parts.length > 0) lines.push(line1Parts.join('  ·  '));
  if (line2Parts.length > 0) lines.push(line2Parts.join('  ·  '));
  if (line3Parts.length > 0) lines.push(line3Parts.join('  ·  '));
  return lines;
}

export async function generateQuotePdf(quote: Quote, companyProfile: CompanyProfile): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182mm

  const footerLines = buildFooterLines(companyProfile);
  const footerHeight = footerLines.length > 0 ? 11 + footerLines.length * 3.6 : 14;
  const footerTopY = pageHeight - footerHeight;
  const maxBodyY = footerTopY - 6;

  // Color palette (professional print-safe neutral + deep emerald accent)
  const colorInk: [number, number, number] = [15, 23, 42]; // slate-900
  const colorMuted: [number, number, number] = [100, 116, 139]; // slate-500
  const colorBorder: [number, number, number] = [226, 232, 240]; // slate-200
  const colorSurface: [number, number, number] = [248, 250, 252]; // slate-50
  const colorAccent: [number, number, number] = [6, 95, 70]; // emerald-800
  const colorAccentSoft: [number, number, number] = [236, 253, 245]; // emerald-50

  const logo = await loadRamoviaLogoPng();

  // Table columns (sum = 182mm)
  const colDescX = marginX;
  const colDescW = 94;
  const colModeX = colDescX + colDescW;
  const colModeW = 30;
  const colUnitX = colModeX + colModeW;
  const colUnitW = 28;
  const colTotalRightX = marginX + contentWidth;

  const drawPageHeader = (isFirstPage: boolean): number => {
    const topY = 12;

    if (logo) {
      const logoH = isFirstPage ? 15 : 10;
      const logoW = Math.min(isFirstPage ? 52 : 34, logoH * logo.aspectRatio);
      const actualH = logoW / logo.aspectRatio;
      pdf.addImage(logo.dataUrl, 'PNG', marginX, topY, logoW, actualH);
    }

    // Right document header block
    pdf.setTextColor(...colorAccent);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isFirstPage ? 16 : 11);
    pdf.text('PREVENTIVO', pageWidth - marginX, topY + (isFirstPage ? 5.5 : 4), {
      align: 'right',
    });

    pdf.setTextColor(...colorInk);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isFirstPage ? 9.5 : 8.5);
    pdf.text(`N. ${quote.number}`, pageWidth - marginX, topY + (isFirstPage ? 10.5 : 8.5), {
      align: 'right',
    });

    let metaY = topY + (isFirstPage ? 14.8 : 12.2);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...colorMuted);

    const metaParts: string[] = [`Data: ${formatDateIT(quote.date)}`];
    if (isFirstPage && quote.validUntil) {
      metaParts.push(`Validità: ${formatDateIT(quote.validUntil)}`);
    }
    pdf.text(metaParts.join('  ·  '), pageWidth - marginX, metaY, { align: 'right' });

    const ruleY = isFirstPage ? 31 : 26;
    pdf.setDrawColor(...colorBorder);
    pdf.setLineWidth(0.35);
    pdf.line(marginX, ruleY, pageWidth - marginX, ruleY);

    return ruleY + 5;
  };

  const drawTableHeader = (y: number): number => {
    const headerH = 7.5;
    pdf.setFillColor(...colorAccent);
    pdf.roundedRect(marginX, y, contentWidth, headerH, 1.2, 1.2, 'F');

    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    const textY = y + 5;

    pdf.text('DESCRIZIONE', colDescX + 2.5, textY);
    pdf.text('MODALITÀ / QTÀ', colModeX + 2, textY);
    pdf.text('PREZZO UNIT.', colUnitX + colUnitW - 2, textY, { align: 'right' });
    pdf.text('IMPORTO', colTotalRightX - 2.5, textY, { align: 'right' });

    return y + headerH;
  };

  // Start Page 1
  let y = drawPageHeader(true);

  // Client & Subject info boxes (only render non-empty fields)
  const recipientLines: string[] = [];
  if (quote.clientName?.trim()) recipientLines.push(quote.clientName.trim());
  if (quote.cantiereName?.trim() && quote.cantiereName.trim() !== quote.clientName?.trim()) {
    recipientLines.push(`Cantiere: ${quote.cantiereName.trim()}`);
  }
  if (quote.clientAddress?.trim()) recipientLines.push(quote.clientAddress.trim());
  if (quote.clientVatOrTaxCode?.trim()) {
    recipientLines.push(`P.IVA / C.F.: ${quote.clientVatOrTaxCode.trim()}`);
  }
  const contactParts: string[] = [];
  if (quote.clientPhone?.trim()) contactParts.push(`Tel: ${quote.clientPhone.trim()}`);
  if (quote.clientEmail?.trim()) contactParts.push(quote.clientEmail.trim());
  if (contactParts.length > 0) recipientLines.push(contactParts.join(' · '));

  const hasSubject = Boolean(quote.subject && quote.subject.trim().length > 0);
  const leftBoxW = hasSubject ? 104 : contentWidth;
  const rightBoxX = marginX + leftBoxW + 4;
  const rightBoxW = contentWidth - leftBoxW - 4;

  // Measure left box height
  pdf.setFontSize(8.5);
  const wrappedRecipient: Array<{ text: string; bold: boolean }> = [];
  recipientLines.forEach((line, idx) => {
    pdf.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    pdf.setFontSize(idx === 0 ? 10 : 8.5);
    const chunks = pdf.splitTextToSize(line, leftBoxW - 6) as string[];
    chunks.forEach((c) => wrappedRecipient.push({ text: c, bold: idx === 0 }));
  });

  let wrappedSubject: string[] = [];
  if (hasSubject && quote.subject) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    wrappedSubject = pdf.splitTextToSize(quote.subject.trim(), rightBoxW - 6) as string[];
  }

  const leftContentH = 7 + wrappedRecipient.length * 4.3 + 2.5;
  const rightContentH = hasSubject ? 7 + wrappedSubject.length * 4.4 + 2.5 : 0;
  const infoBoxH = Math.max(18, leftContentH, rightContentH);

  // Left Box: Spett.le
  pdf.setFillColor(...colorSurface);
  pdf.setDrawColor(...colorBorder);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(marginX, y, leftBoxW, infoBoxH, 1.5, 1.5, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.2);
  pdf.setTextColor(...colorMuted);
  pdf.text('SPETT.LE', marginX + 3, y + 4.8);

  let ry = y + 9.2;
  wrappedRecipient.forEach((lineObj) => {
    pdf.setFont('helvetica', lineObj.bold ? 'bold' : 'normal');
    pdf.setFontSize(lineObj.bold ? 9.8 : 8.3);
    pdf.setTextColor(...(lineObj.bold ? colorInk : colorMuted));
    pdf.text(lineObj.text, marginX + 3, ry);
    ry += 4.3;
  });

  // Right Box: Oggetto (only if present)
  if (hasSubject) {
    pdf.setFillColor(...colorSurface);
    pdf.setDrawColor(...colorBorder);
    pdf.roundedRect(rightBoxX, y, rightBoxW, infoBoxH, 1.5, 1.5, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...colorMuted);
    pdf.text('OGGETTO', rightBoxX + 3, y + 4.8);

    let sy = y + 9.4;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...colorInk);
    wrappedSubject.forEach((line) => {
      pdf.text(line, rightBoxX + 3, sy);
      sy += 4.4;
    });
  }

  y += infoBoxH + 6;

  // Table
  y = drawTableHeader(y);

  const printableItems = quote.items.filter(
    (item) => item.description.trim().length > 0 || item.total > 0
  );

  printableItems.forEach((item, index) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    const descLines = pdf.splitTextToSize(item.description.trim() || '—', colDescW - 5) as string[];
    const rowH = Math.max(8, descLines.length * 4.2 + 3.6);

    if (y + rowH > maxBodyY) {
      pdf.addPage();
      y = drawPageHeader(false);
      y = drawTableHeader(y);
    }

    if (index % 2 === 1) {
      pdf.setFillColor(250, 251, 252);
      pdf.rect(marginX, y, contentWidth, rowH, 'F');
    }

    pdf.setDrawColor(...colorBorder);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, y + rowH, pageWidth - marginX, y + rowH);

    // Description
    pdf.setTextColor(...colorInk);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    let textY = y + 4.8;
    descLines.forEach((line) => {
      pdf.text(line, colDescX + 2.5, textY);
      textY += 4.2;
    });

    // Mode / Qty
    pdf.setFontSize(8.3);
    pdf.setTextColor(...colorMuted);
    const modeLabel =
      item.pricingMode === 'per_sqm'
        ? `${Number(item.quantity || 0).toLocaleString('it-IT')} mq`
        : item.pricingMode === 'unit_price'
          ? `Qtà ${Number(item.quantity || 0).toLocaleString('it-IT')}`
          : 'A corpo';
    pdf.text(modeLabel, colModeX + 2, y + 4.8);

    // Unit Price
    const unitLabel =
      item.pricingMode === 'per_sqm'
        ? `€ ${formatCurrencyIT(item.unitPrice)}/mq`
        : item.pricingMode === 'unit_price'
          ? `€ ${formatCurrencyIT(item.unitPrice)}`
          : '—';
    pdf.text(unitLabel, colUnitX + colUnitW - 2, y + 4.8, { align: 'right' });

    // Line Total
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...colorInk);
    pdf.text(`€ ${formatCurrencyIT(item.total)}`, colTotalRightX - 2.5, y + 4.8, {
      align: 'right',
    });

    y += rowH;
  });

  y += 6;

  // Compute totals block height and left optional details height
  const summaryRows: Array<{ label: string; value: string; bold?: boolean }> = [
    { label: 'Imponibile', value: `€ ${formatCurrencyIT(quote.subtotal)}` },
  ];

  if (quote.discountAmount > 0) {
    const discLabel =
      quote.discountType === 'percent'
        ? `Sconto (${quote.discountValue}%)`
        : 'Sconto';
    summaryRows.push({
      label: discLabel,
      value: `- € ${formatCurrencyIT(quote.discountAmount)}`,
    });
    summaryRows.push({
      label: 'Imponibile scontato',
      value: `€ ${formatCurrencyIT(quote.taxableAmount)}`,
    });
  }

  if (quote.vatRate > 0) {
    summaryRows.push({
      label: `IVA (${quote.vatRate}%)`,
      value: `€ ${formatCurrencyIT(quote.vatAmount)}`,
    });
  }

  const summaryBoxW = 74;
  const summaryBoxX = pageWidth - marginX - summaryBoxW;
  const summaryBoxH = summaryRows.length * 5.6 + 12.5;

  // Optional left block: Payment Method + Notes
  const leftNotesW = contentWidth - summaryBoxW - 6;
  const hasPayment = Boolean(quote.paymentMethod && quote.paymentMethod.trim().length > 0);
  const hasNotes = Boolean(quote.notes && quote.notes.trim().length > 0);

  let paymentWrapped: string[] = [];
  if (hasPayment && quote.paymentMethod) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    paymentWrapped = pdf.splitTextToSize(quote.paymentMethod.trim(), leftNotesW - 4) as string[];
  }

  let notesWrapped: string[] = [];
  if (hasNotes && quote.notes) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.3);
    notesWrapped = pdf.splitTextToSize(quote.notes.trim(), leftNotesW - 4) as string[];
  }

  let leftBlockH = 0;
  if (hasPayment) leftBlockH += 4.5 + paymentWrapped.length * 4.1 + 3;
  if (hasNotes) leftBlockH += 4.5 + notesWrapped.length * 4.0 + 3;

  const bottomSectionH = Math.max(summaryBoxH, leftBlockH);

  if (y + bottomSectionH > maxBodyY) {
    pdf.addPage();
    y = drawPageHeader(false);
  }

  // Render Left optional Payment & Notes
  let leftY = y + 1;
  if (hasPayment) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...colorMuted);
    pdf.text('MODALITÀ DI PAGAMENTO', marginX, leftY + 3);
    leftY += 6.5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.6);
    pdf.setTextColor(...colorInk);
    paymentWrapped.forEach((line) => {
      pdf.text(line, marginX, leftY);
      leftY += 4.1;
    });
    leftY += 3;
  }

  if (hasNotes) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...colorMuted);
    pdf.text('NOTE', marginX, leftY + 3);
    leftY += 6.5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.3);
    pdf.setTextColor(...colorInk);
    notesWrapped.forEach((line) => {
      pdf.text(line, marginX, leftY);
      leftY += 4.0;
    });
  }

  // Render Right Summary Box
  pdf.setFillColor(...colorSurface);
  pdf.setDrawColor(...colorBorder);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(summaryBoxX, y, summaryBoxW, summaryBoxH, 1.5, 1.5, 'FD');

  let sumY = y + 5.2;
  summaryRows.forEach((row) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...colorMuted);
    pdf.text(row.label, summaryBoxX + 3, sumY);

    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...colorInk);
    pdf.text(row.value, summaryBoxX + summaryBoxW - 3, sumY, { align: 'right' });
    sumY += 5.6;
  });

  // Grand Total strip inside summary box
  const totalStripY = y + summaryBoxH - 9.5;
  pdf.setFillColor(...colorAccentSoft);
  pdf.setDrawColor(...colorAccent);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(summaryBoxX + 1.5, totalStripY, summaryBoxW - 3, 8, 1, 1, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...colorAccent);
  pdf.text('TOTALE', summaryBoxX + 4, totalStripY + 5.3);
  pdf.setFontSize(10.5);
  pdf.text(`€ ${formatCurrencyIT(quote.totalAmount)}`, summaryBoxX + summaryBoxW - 4, totalStripY + 5.4, {
    align: 'right',
  });

  y += bottomSectionH + 8;

  // Optional Signature Box (only if enabled)
  if (quote.includeSignatureBox) {
    const sigBoxH = 24;
    if (y + sigBoxH > maxBodyY) {
      pdf.addPage();
      y = drawPageHeader(false);
    }

    pdf.setDrawColor(...colorBorder);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(marginX, y, contentWidth, sigBoxH, 1.5, 1.5, 'S');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...colorMuted);
    pdf.text('ACCETTAZIONE PREVENTIVO', marginX + 3.5, y + 5.2);

    const sigLineY = y + 18.5;
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.25);

    // Date line (left)
    pdf.line(marginX + 3.5, sigLineY, marginX + 55, sigLineY);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...colorMuted);
    pdf.text('Data', marginX + 3.5, sigLineY + 3.6);

    // Signature line (right)
    pdf.line(marginX + 75, sigLineY, pageWidth - marginX - 3.5, sigLineY);
    pdf.text('Firma del cliente per accettazione', marginX + 75, sigLineY + 3.6);
  }

  // Draw Footer on EVERY page: Company data bottom-left + Page numbers bottom-right
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);

    pdf.setDrawColor(...colorBorder);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, footerTopY, pageWidth - marginX, footerTopY);

    // Bottom-left company data (only user-provided fields)
    if (footerLines.length > 0) {
      let fy = footerTopY + 4.2;
      footerLines.forEach((line, idx) => {
        pdf.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
        pdf.setFontSize(7.3);
        pdf.setTextColor(...(idx === 0 ? colorInk : colorMuted));
        const clipped = pdf.splitTextToSize(line, contentWidth - 28)[0] as string;
        pdf.text(clipped, marginX, fy);
        fy += 3.5;
      });
    }

    // Bottom-right page number
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(...colorMuted);
    pdf.text(`Pagina ${p} di ${totalPages}`, pageWidth - marginX, footerTopY + 4.2, {
      align: 'right',
    });
  }

  const safeNum = sanitizeFilePart(quote.number || 'Preventivo');
  const safeClient = sanitizeFilePart(quote.clientName || 'Cliente');
  pdf.save(`Preventivo_${safeNum}_${safeClient}.pdf`);
}
