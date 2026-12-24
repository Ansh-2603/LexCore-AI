import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';

function slugifyFileName(title: string, fallback: string): string {
  const slug = (title || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || fallback;
}

function parseInlineRuns(text: string, sizeHalfPts = 22): TextRun[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return new TextRun({
        text: part.slice(2, -2),
        bold: true,
        font: 'Georgia',
        size: sizeHalfPts,
        color: '0F172A',
      });
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return new TextRun({
        text: part.slice(1, -1),
        italics: true,
        font: 'Georgia',
        size: sizeHalfPts,
        color: '1E293B',
      });
    }
    return new TextRun({
      text: part,
      font: 'Georgia',
      size: sizeHalfPts,
      color: '1E293B',
    });
  });
}

function stripMarkdownInline(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

export async function exportDraftAsDocx(params: {
  title: string;
  templateType: string;
  jurisdiction: string;
  content: string;
}): Promise<void> {
  const lines = params.content.replace(/\r\n/g, '\n').split('\n');
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: (params.title || params.templateType).toUpperCase(),
          bold: true,
          font: 'Georgia',
          size: 28,
          color: '0F172A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 280 },
      border: {
        bottom: {
          color: 'CBD5E1',
          space: 6,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
      children: [
        new TextRun({
          text: `${params.templateType}  |  ${params.jurisdiction || 'India'}`,
          italics: true,
          font: 'Georgia',
          size: 19,
          color: '475569',
        }),
      ],
    }),
  ];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          border: {
            bottom: {
              color: 'E2E8F0',
              space: 4,
              style: BorderStyle.SINGLE,
              size: 4,
            },
          },
          children: [],
        })
      );
      continue;
    }

    if (trimmed.startsWith('# ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 220, after: 100 },
          children: [
            new TextRun({
              text: stripMarkdownInline(trimmed.slice(2)),
              bold: true,
              font: 'Georgia',
              size: 26,
              color: '0F172A',
            }),
          ],
        })
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 80 },
          children: [
            new TextRun({
              text: stripMarkdownInline(trimmed.slice(3)),
              bold: true,
              font: 'Georgia',
              size: 24,
              color: '0F172A',
            }),
          ],
        })
      );
      continue;
    }

    if (trimmed.startsWith('### ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 60 },
          children: [
            new TextRun({
              text: stripMarkdownInline(trimmed.slice(4)),
              bold: true,
              font: 'Georgia',
              size: 22,
              color: '1E293B',
            }),
          ],
        })
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      children.push(
        new Paragraph({
          indent: { left: 420, hanging: 200 },
          spacing: { after: 70 },
          children: [
            new TextRun({ text: '•  ', bold: true, font: 'Georgia', size: 22, color: '0F172A' }),
            ...parseInlineRuns(trimmed.replace(/^[-*]\s+/, ''), 22),
          ],
        })
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const m = trimmed.match(/^(\d+\.\s+)(.*)$/);
      children.push(
        new Paragraph({
          indent: { left: 420, hanging: 260 },
          spacing: { after: 70 },
          children: [
            new TextRun({
              text: m ? m[1] : '',
              bold: true,
              font: 'Georgia',
              size: 22,
              color: '0F172A',
            }),
            ...parseInlineRuns(m ? m[2] : trimmed, 22),
          ],
        })
      );
      continue;
    }

    if (trimmed.startsWith('> ')) {
      children.push(
        new Paragraph({
          indent: { left: 420 },
          spacing: { before: 60, after: 100 },
          border: {
            left: {
              color: 'B45309',
              space: 8,
              style: BorderStyle.SINGLE,
              size: 12,
            },
          },
          children: parseInlineRuns(trimmed.slice(2), 20),
        })
      );
      continue;
    }

    children.push(
      new Paragraph({
        spacing: { after: 100, line: 276 },
        children: parseInlineRuns(trimmed, 22),
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1080,
              right: 1080,
              bottom: 1080,
              left: 1080,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'LexCore AI — Informational draft only. Review with a qualified Advocate before execution.   |   Page ',
                    size: 16,
                    color: '64748B',
                    font: 'Georgia',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '64748B',
                    font: 'Georgia',
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFileName(params.title, 'lexcore-draft')}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportDraftAsPdf(params: {
  title: string;
  templateType: string;
  jurisdiction: string;
  content: string;
}): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 54;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 58) {
      pdf.addPage();
      y = 58;
    }
  };

  // Top Header Band (Page 1)
  pdf.setFillColor(9, 14, 24);
  pdf.rect(0, 0, pageWidth, 44, 'F');
  pdf.setFillColor(201, 146, 43);
  pdf.rect(0, 44, pageWidth, 2.5, 'F');
  pdf.setTextColor(251, 191, 36);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.text('LEXCORE AI', margin, 27);
  pdf.setTextColor(226, 232, 240);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text('Indian Legal Draft', pageWidth - margin, 27, { align: 'right' });

  y = 74;
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(17);
  const titleLines = pdf.splitTextToSize(params.title || params.templateType, maxWidth);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 20 + 4;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`${params.templateType}  ·  ${params.jurisdiction || 'India'}`, margin, y);
  y += 12;
  pdf.setDrawColor(203, 213, 225);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 20;

  const lines = params.content.replace(/\r\n/g, '\n').split('\n');
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y += 6;
      continue;
    }
    if (/^---+$/.test(trimmed)) {
      ensureSpace(14);
      pdf.setDrawColor(226, 232, 240);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 10;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      ensureSpace(22);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(30, 41, 59);
      const wrapped = pdf.splitTextToSize(stripMarkdownInline(trimmed.slice(4)), maxWidth);
      pdf.text(wrapped, margin, y);
      y += wrapped.length * 14 + 5;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      ensureSpace(26);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(12.5);
      pdf.setTextColor(15, 23, 42);
      const wrapped = pdf.splitTextToSize(stripMarkdownInline(trimmed.slice(3)), maxWidth);
      pdf.text(wrapped, margin, y);
      y += wrapped.length * 15 + 6;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      ensureSpace(28);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(15, 23, 42);
      const wrapped = pdf.splitTextToSize(stripMarkdownInline(trimmed.slice(2)), maxWidth);
      pdf.text(wrapped, margin, y);
      y += wrapped.length * 17 + 7;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const clean = `• ${stripMarkdownInline(trimmed.replace(/^[-*]\s+/, ''))}`;
      pdf.setFont('times', 'normal');
      pdf.setFontSize(10.3);
      pdf.setTextColor(30, 41, 59);
      const wrapped = pdf.splitTextToSize(clean, maxWidth - 14);
      ensureSpace(wrapped.length * 14 + 4);
      pdf.text(wrapped, margin + 12, y);
      y += wrapped.length * 14 + 4;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const clean = stripMarkdownInline(trimmed.slice(2));
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9.6);
      pdf.setTextColor(120, 53, 15);
      const wrapped = pdf.splitTextToSize(clean, maxWidth - 18);
      ensureSpace(wrapped.length * 13.5 + 8);
      pdf.setDrawColor(180, 83, 9);
      pdf.line(margin + 4, y - 8, margin + 4, y + wrapped.length * 13.5 - 8);
      pdf.text(wrapped, margin + 14, y);
      y += wrapped.length * 13.5 + 6;
      continue;
    }

    const clean = stripMarkdownInline(trimmed);
    pdf.setFont('times', 'normal');
    pdf.setFontSize(10.3);
    pdf.setTextColor(30, 41, 59);
    const wrapped = pdf.splitTextToSize(clean, maxWidth);
    ensureSpace(wrapped.length * 14 + 5);
    pdf.text(wrapped, margin, y);
    y += wrapped.length * 14 + 5;
  }

  const pageCount = pdf.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    pdf.setPage(i);
    if (i > 1) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(180, 83, 9);
      pdf.text('LEXCORE AI', margin, 26);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        (params.title || params.templateType).slice(0, 68),
        pageWidth - margin,
        26,
        { align: 'right' }
      );
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.5);
      pdf.line(margin, 34, pageWidth - margin, 34);
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(margin, pageHeight - 38, pageWidth - margin, pageHeight - 38);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      'LexCore AI — Informational purposes only. Not a substitute for a qualified Advocate.',
      margin,
      pageHeight - 24
    );
    pdf.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 24, { align: 'right' });
  }

  pdf.save(`${slugifyFileName(params.title, 'lexcore-draft')}.pdf`);
}
