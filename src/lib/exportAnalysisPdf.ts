import { jsPDF } from 'jspdf';
import { AnalyzedDocument, FlaggedClause } from '../types/legal';

function normalizeSeverity(sev: string): 'High' | 'Medium' | 'Standard' {
  if (sev === 'High') return 'High';
  if (sev === 'Medium' || sev === 'Moderate') return 'Medium';
  return 'Standard';
}

function drawRiskBadge(
  pdf: jsPDF,
  label: string,
  severity: 'High' | 'Medium' | 'Standard',
  x: number,
  y: number
): number {
  const styles =
    severity === 'High'
      ? { bg: [254, 242, 242], border: [252, 165, 165], text: [185, 28, 28] }
      : severity === 'Medium'
        ? { bg: [255, 251, 235], border: [252, 211, 77], text: [146, 64, 14] }
        : { bg: [240, 253, 244], border: [134, 239, 172], text: [21, 128, 61] };

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  const w = Math.max(pdf.getTextWidth(label) + 14, 54);
  pdf.setFillColor(styles.bg[0], styles.bg[1], styles.bg[2]);
  pdf.setDrawColor(styles.border[0], styles.border[1], styles.border[2]);
  pdf.setLineWidth(0.6);
  pdf.roundedRect(x, y - 9.5, w, 13, 3, 3, 'FD');
  pdf.setTextColor(styles.text[0], styles.text[1], styles.text[2]);
  pdf.text(label, x + w / 2, y - 0.5, { align: 'center' });
  return w;
}

export function exportAnalysisPdf(docData: AnalyzedDocument): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 48;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 58;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      pdf.addPage();
      y = 58;
    }
  };

  const drawWrapped = (
    text: string,
    x: number,
    maxWidth: number,
    fontSize: number,
    color: [number, number, number] = [30, 41, 59],
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal',
    lineGap = 1.42,
    family: 'helvetica' | 'times' = 'helvetica'
  ) => {
    if (!text) return;
    pdf.setFont(family, fontStyle);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(color[0], color[1], color[2]);
    const lines = pdf.splitTextToSize(text, maxWidth) as string[];
    const step = fontSize * lineGap;
    for (const line of lines) {
      ensureSpace(step);
      pdf.text(line, x, y);
      y += step;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(38);
    y += 12;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.75);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 19;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(15, 23, 42);
    pdf.text(title, marginX, y);
    y += 16;
  };

  // Page 1 Flagship Dark Slate Header Banner
  pdf.setFillColor(9, 14, 24);
  pdf.rect(0, 0, pageWidth, 102, 'F');
  pdf.setFillColor(201, 146, 43);
  pdf.rect(0, 102, pageWidth, 3, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(251, 191, 36);
  pdf.text('LEXCORE AI   ·   INDIAN LAW DOCUMENT RISK REPORT', marginX, 34);

  pdf.setFont('times', 'bold');
  pdf.setFontSize(19);
  pdf.setTextColor(255, 255, 255);
  const titleLines = pdf.splitTextToSize(docData.title || 'Analyzed Legal Document', contentWidth) as string[];
  pdf.text(titleLines[0], marginX, 60);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(203, 213, 225);
  const generatedStr = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
  pdf.text(
    `File: ${docData.fileName}   |   Jurisdiction: ${docData.jurisdiction}   |   Generated: ${generatedStr}`,
    marginX,
    82
  );

  y = 124;

  // Disclaimer strip
  pdf.setFillColor(255, 251, 235);
  pdf.setDrawColor(253, 230, 138);
  pdf.roundedRect(marginX, y, contentWidth, 24, 3, 3, 'FD');
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(8);
  pdf.setTextColor(146, 64, 14);
  pdf.text(
    'Informational purposes only. Not a substitute for a qualified Advocate enrolled with the Bar Council of India.',
    marginX + 10,
    y + 15
  );
  y += 38;

  // 1. Classification & Jurisdiction
  drawSectionHeading('1. Document Classification & Executive Summary');
  const overallLabel = normalizeSeverity(docData.overallRisk);
  const highCount = docData.flaggedClauses.filter((c) => normalizeSeverity(c.severity) === 'High').length;
  const medCount = docData.flaggedClauses.filter((c) => normalizeSeverity(c.severity) === 'Medium').length;
  const stdCount = docData.flaggedClauses.filter((c) => normalizeSeverity(c.severity) === 'Standard').length;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Classification: ${docData.docType}`, marginX, y);
  drawRiskBadge(pdf, `${overallLabel.toUpperCase()} RISK OVERALL`, overallLabel, pageWidth - marginX - 108, y);
  y += 15;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Governing Jurisdiction: ${docData.jurisdiction}`, marginX, y);
  pdf.text(`High: ${highCount}   ·   Medium: ${medCount}   ·   Standard: ${stdCount}`, pageWidth - marginX, y, {
    align: 'right',
  });
  y += 14;

  if (docData.effectiveDate && docData.effectiveDate !== 'Not specified') {
    pdf.text(`Effective Date: ${docData.effectiveDate}`, marginX, y);
    y += 14;
  }
  y += 4;
  drawWrapped(docData.summary, marginX, contentWidth, 9.5, [51, 65, 85], 'normal', 1.48);

  // 2. Parties & Deadlines
  if ((docData.parties && docData.parties.length > 0) || (docData.deadlines && docData.deadlines.length > 0)) {
    drawSectionHeading('2. Key Parties, Effective Dates & Critical Deadlines');
    if (docData.parties && docData.parties.length > 0) {
      drawWrapped('Key Parties', marginX, contentWidth, 9.5, [15, 23, 42], 'bold');
      for (const p of docData.parties) {
        drawWrapped(`•  ${p.name} — ${p.role}`, marginX + 10, contentWidth - 10, 9, [51, 65, 85]);
      }
      y += 6;
    }
    if (docData.deadlines && docData.deadlines.length > 0) {
      drawWrapped('Critical Dates & Notice Windows', marginX, contentWidth, 9.5, [15, 23, 42], 'bold');
      for (const d of docData.deadlines) {
        drawWrapped(
          `•  ${d.label} (${d.dateOrWindow}): ${d.significance}`,
          marginX + 10,
          contentWidth - 10,
          9,
          [51, 65, 85]
        );
      }
    }
  }

  // 3. Risk Assessment Matrix
  drawSectionHeading('3. Risk Assessment Matrix');
  const sortedClauses: FlaggedClause[] = [...docData.flaggedClauses].sort((a, b) => {
    const rank = { High: 0, Medium: 1, Standard: 2 };
    return rank[normalizeSeverity(a.severity)] - rank[normalizeSeverity(b.severity)];
  });

  for (const clause of sortedClauses) {
    const sev = normalizeSeverity(clause.severity);
    ensureSpace(80);
    const badgeW = drawRiskBadge(pdf, sev.toUpperCase(), sev, marginX, y);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    const headingLines = pdf.splitTextToSize(clause.heading, contentWidth - badgeW - 10) as string[];
    pdf.text(headingLines[0], marginX + badgeW + 10, y - 0.5);
    y += 14;

    if (clause.exactQuote) {
      drawWrapped(`Quote: “${clause.exactQuote}”`, marginX + 8, contentWidth - 12, 8.6, [71, 85, 105], 'italic', 1.38, 'times');
      y += 2;
    }
    drawWrapped(`Explanation: ${clause.issue}`, marginX + 8, contentWidth - 12, 9, [30, 41, 59], 'normal', 1.4);
    if (clause.recommendation) {
      drawWrapped(`Guidance: ${clause.recommendation}`, marginX + 8, contentWidth - 12, 9, [51, 65, 85], 'normal', 1.4);
    }
    drawWrapped(`Indian Law Ref: ${clause.indianLawRef}`, marginX + 8, contentWidth - 12, 8.4, [146, 64, 14], 'bold', 1.35);
    y += 12;
  }

  // 4. Missing Standard Protections
  if (docData.missingProtections && docData.missingProtections.length > 0) {
    drawSectionHeading('4. Missing Standard Protections');
    for (const item of docData.missingProtections) {
      ensureSpace(48);
      drawWrapped(`•  ${item.clause}`, marginX + 4, contentWidth - 4, 9.5, [15, 23, 42], 'bold');
      drawWrapped(`Why it matters: ${item.importance}`, marginX + 14, contentWidth - 14, 9, [51, 65, 85]);
      drawWrapped(`Suggested inclusion: ${item.suggestedFix}`, marginX + 14, contentWidth - 14, 9, [146, 64, 14]);
      y += 6;
    }
  }

  // 5. Actionable Redline Suggestions (High-Risk Clauses)
  const highClauses = sortedClauses.filter(
    (c) => normalizeSeverity(c.severity) === 'High' && (c.redlineWording || c.recommendation)
  );
  if (highClauses.length > 0) {
    drawSectionHeading('5. Actionable Redline Suggestions (High-Risk Clauses)');
    for (const clause of highClauses) {
      ensureSpace(64);
      const badgeW = drawRiskBadge(pdf, 'REDLINE', 'High', marginX, y);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(clause.heading, marginX + badgeW + 8, y - 0.5);
      y += 14;
      drawWrapped(
        clause.redlineWording || clause.recommendation,
        marginX + 10,
        contentWidth - 14,
        9.2,
        [15, 23, 42],
        'normal',
        1.45,
        'times'
      );
      y += 10;
    }
  }

  // Running Header (pages 2+) & Disclaimer Footer (all pages)
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    if (i > 1) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(180, 83, 9);
      pdf.text('LEXCORE AI', marginX, 26);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        (docData.title || 'Document Risk Report').slice(0, 72),
        pageWidth - marginX,
        26,
        { align: 'right' }
      );
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.5);
      pdf.line(marginX, 34, pageWidth - marginX, 34);
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(marginX, pageHeight - 38, pageWidth - marginX, pageHeight - 38);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      'LexCore AI — Informational purposes only. Not a substitute for a qualified Advocate.',
      marginX,
      pageHeight - 24
    );
    pdf.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 24, { align: 'right' });
  }

  const safeFile = (docData.title || 'lexcore-analysis')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  pdf.save(`${safeFile || 'lexcore-report'}-review.pdf`);
}
