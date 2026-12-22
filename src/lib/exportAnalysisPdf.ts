import { jsPDF } from 'jspdf';
import { AnalyzedDocument, FlaggedClause } from '../types/legal';

function normalizeSeverity(sev: string): 'High' | 'Medium' | 'Standard' {
  if (sev === 'High') return 'High';
  if (sev === 'Medium' || sev === 'Moderate') return 'Medium';
  return 'Standard';
}

export function exportAnalysisPdf(docData: AnalyzedDocument): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 54;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      pdf.addPage();
      y = 48;
    }
  };

  const drawWrapped = (
    text: string,
    x: number,
    maxWidth: number,
    fontSize: number,
    color: [number, number, number] = [30, 41, 59],
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal',
    lineGap = 1.38
  ) => {
    if (!text) return;
    pdf.setFont('helvetica', fontStyle);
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
    ensureSpace(34);
    y += 10;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.75);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 18;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(15, 23, 42);
    pdf.text(title, marginX, y);
    y += 14;
  };

  // Top dark slate header banner
  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, pageWidth, 94, 'F');
  pdf.setFillColor(201, 146, 43);
  pdf.rect(0, 94, pageWidth, 3, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(251, 191, 36);
  pdf.text('LEXCORE AI  ·  INDIAN LAW DOCUMENT REVIEW REPORT', marginX, 34);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(255, 255, 255);
  const titleLines = pdf.splitTextToSize(docData.title || 'Analyzed Legal Document', contentWidth) as string[];
  pdf.text(titleLines[0], marginX, 58);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(203, 213, 225);
  const generatedStr = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
  pdf.text(
    `File: ${docData.fileName}   |   Report generated: ${generatedStr}`,
    marginX,
    78
  );

  y = 118;

  // Disclaimer strip
  pdf.setFillColor(255, 251, 235);
  pdf.setDrawColor(253, 230, 138);
  pdf.rect(marginX, y, contentWidth, 24, 'FD');
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(8);
  pdf.setTextColor(146, 64, 14);
  pdf.text(
    'Informational purposes only. Not a substitute for a qualified Advocate.',
    marginX + 10,
    y + 15
  );
  y += 38;

  // 1. Classification & Jurisdiction
  drawSectionHeading('1. Document Classification & Summary');
  const overallLabel = normalizeSeverity(docData.overallRisk);
  const highCount = docData.flaggedClauses.filter((c) => normalizeSeverity(c.severity) === 'High').length;
  const medCount = docData.flaggedClauses.filter((c) => normalizeSeverity(c.severity) === 'Medium').length;
  const stdCount = docData.flaggedClauses.filter((c) => normalizeSeverity(c.severity) === 'Standard').length;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`Classification: ${docData.docType}`, marginX, y);
  pdf.text(`Overall Risk: ${overallLabel.toUpperCase()}`, pageWidth - marginX - 130, y);
  y += 14;
  pdf.setFont('helvetica', 'normal');
  pdf.text(`Governing Jurisdiction: ${docData.jurisdiction}`, marginX, y);
  pdf.text(`High: ${highCount}  |  Medium: ${medCount}  |  Standard: ${stdCount}`, pageWidth - marginX - 180, y);
  y += 14;
  if (docData.effectiveDate && docData.effectiveDate !== 'Not specified') {
    pdf.text(`Effective Date: ${docData.effectiveDate}`, marginX, y);
    y += 14;
  }
  y += 4;
  drawWrapped(docData.summary, marginX, contentWidth, 9.5, [51, 65, 85], 'normal', 1.42);

  // 2. Parties & Deadlines
  if ((docData.parties && docData.parties.length > 0) || (docData.deadlines && docData.deadlines.length > 0)) {
    drawSectionHeading('2. Key Parties, Effective Dates & Critical Deadlines');
    if (docData.parties && docData.parties.length > 0) {
      drawWrapped('Key Parties', marginX, contentWidth, 9.5, [15, 23, 42], 'bold');
      for (const p of docData.parties) {
        drawWrapped(`• ${p.name} — ${p.role}`, marginX + 10, contentWidth - 10, 9, [51, 65, 85]);
      }
      y += 6;
    }
    if (docData.deadlines && docData.deadlines.length > 0) {
      drawWrapped('Critical Dates & Deadlines', marginX, contentWidth, 9.5, [15, 23, 42], 'bold');
      for (const d of docData.deadlines) {
        drawWrapped(
          `• ${d.label} (${d.dateOrWindow}): ${d.significance}`,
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
    const sevColor: [number, number, number] =
      sev === 'High' ? [185, 28, 28] : sev === 'Medium' ? [180, 83, 9] : [21, 128, 61];

    ensureSpace(72);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(sevColor[0], sevColor[1], sevColor[2]);
    pdf.text(`[${sev.toUpperCase()}]`, marginX, y);
    pdf.setTextColor(15, 23, 42);
    const headingLines = pdf.splitTextToSize(clause.heading, contentWidth - 76) as string[];
    pdf.text(headingLines[0], marginX + 64, y);
    y += 14;

    if (clause.exactQuote) {
      drawWrapped(`Quote: "${clause.exactQuote}"`, marginX + 8, contentWidth - 12, 8.5, [71, 85, 105], 'italic', 1.35);
      y += 2;
    }
    drawWrapped(`Explanation: ${clause.issue}`, marginX + 8, contentWidth - 12, 9, [30, 41, 59], 'normal', 1.38);
    if (clause.recommendation) {
      drawWrapped(`Guidance: ${clause.recommendation}`, marginX + 8, contentWidth - 12, 9, [51, 65, 85], 'normal', 1.38);
    }
    drawWrapped(`Indian Law Ref: ${clause.indianLawRef}`, marginX + 8, contentWidth - 12, 8.5, [146, 64, 14], 'bold', 1.3);
    y += 10;
  }

  // 4. Missing Standard Protections
  if (docData.missingProtections && docData.missingProtections.length > 0) {
    drawSectionHeading('4. Missing Standard Protections');
    for (const item of docData.missingProtections) {
      ensureSpace(44);
      drawWrapped(`• ${item.clause}`, marginX + 4, contentWidth - 4, 9.5, [15, 23, 42], 'bold');
      drawWrapped(`Why it matters: ${item.importance}`, marginX + 14, contentWidth - 14, 9, [51, 65, 85]);
      drawWrapped(`Suggested inclusion: ${item.suggestedFix}`, marginX + 14, contentWidth - 14, 9, [30, 64, 175]);
      y += 5;
    }
  }

  // 5. Actionable Redline Suggestions (High-Risk Clauses)
  const highClauses = sortedClauses.filter(
    (c) => normalizeSeverity(c.severity) === 'High' && (c.redlineWording || c.recommendation)
  );
  if (highClauses.length > 0) {
    drawSectionHeading('5. Actionable Redline Suggestions (High-Risk Clauses)');
    for (const clause of highClauses) {
      ensureSpace(60);
      drawWrapped(clause.heading, marginX, contentWidth, 9.5, [185, 28, 28], 'bold');
      drawWrapped(
        clause.redlineWording || clause.recommendation,
        marginX + 10,
        contentWidth - 14,
        9,
        [15, 23, 42],
        'normal',
        1.42
      );
      y += 8;
    }
  }

  // Footer with page numbers across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      'LexCore AI — Informational purposes only. Not a substitute for a qualified Advocate.',
      marginX,
      pageHeight - 22
    );
    pdf.text(`Page ${i} of ${totalPages}`, pageWidth - marginX - 52, pageHeight - 22);
  }

  const safeFile = (docData.title || 'lexcore-analysis')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  pdf.save(`${safeFile || 'lexcore-report'}-review.pdf`);
}
