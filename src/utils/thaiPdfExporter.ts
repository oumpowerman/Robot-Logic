import {
  CODEBASE_AUDIT_REPORT,
  COMMAND_BUTTONS_REFERENCE,
  CURRICULUM_EXAM_QUESTIONS,
  CURRICULUM_STAGE_RANGES,
  PRACTICAL_CODING_RUBRICS,
  TILE_MECHANICS_REFERENCE,
} from '../game/teachingDocumentData.ts';

export type DocumentEdition = 'teacher' | 'student';

const A4_WIDTH_PX = 1240;
const A4_HEIGHT_PX = 1754;
const PAGE_MARGIN_X = 72;
const PAGE_TOP_Y = 128;
const PAGE_BOTTOM_Y = 1660;
const CONTENT_WIDTH = A4_WIDTH_PX - PAGE_MARGIN_X * 2;

const THAI_FONT_STACK =
  '"Plus Jakarta Sans", "Sarabun", "Prompt", "Noto Sans Thai", "Tahoma", sans-serif';
const MONO_FONT_STACK =
  '"JetBrains Mono", "IBM Plex Mono", monospace, "Tahoma"';

interface CanvasPageBuilder {
  pages: HTMLCanvasElement[];
  ctx: CanvasRenderingContext2D;
  cursorY: number;
  edition: DocumentEdition;
  newPage: () => void;
  ensureSpace: (neededHeight: number) => void;
}

function wrapThaiText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    // Use Intl.Segmenter for accurate Thai word boundaries when available
    let segments: string[] = [];
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter('th', { granularity: 'word' });
      segments = Array.from(seg.segment(trimmed), (s) => s.segment);
    } else {
      segments = trimmed.split(/(\s+)/);
    }

    let currentLine = '';
    for (const token of segments) {
      const testLine = currentLine + token;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine.trim().length > 0) {
          lines.push(currentLine.trimEnd());
          currentLine = token.trimStart();
        } else {
          // Single very long token fallback: character split
          let charLine = '';
          for (const ch of token) {
            if (ctx.measureText(charLine + ch).width <= maxWidth) {
              charLine += ch;
            } else {
              lines.push(charLine);
              charLine = ch;
            }
          }
          currentLine = charLine;
        }
      }
    }
    if (currentLine.trim().length > 0) {
      lines.push(currentLine.trimEnd());
    }
  }

  return lines.length > 0 ? lines : [''];
}

function createPageHeaderAndFooter(
  canvas: HTMLCanvasElement,
  edition: DocumentEdition
) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, A4_WIDTH_PX, A4_HEIGHT_PX);

  // Top Header Strip
  ctx.fillStyle = edition === 'teacher' ? '#3730A3' : '#065F46';
  ctx.fillRect(0, 0, A4_WIDTH_PX, 84);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 24px ${THAI_FONT_STACK}`;
  ctx.fillText(
    edition === 'teacher'
      ? 'RoboLogic Studio • คู่มือการสอน โครงสร้างโค้ด และคลังข้อสอบพร้อมเฉลย (ฉบับครูผู้สอน)'
      : 'RoboLogic Studio • ใบความรู้วิทยาการคำนวณ และแบบทดสอบวัดผล (ฉบับนักเรียน)',
    PAGE_MARGIN_X,
    52
  );

  // Subtle bottom divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAGE_MARGIN_X, A4_HEIGHT_PX - 68);
  ctx.lineTo(A4_WIDTH_PX - PAGE_MARGIN_X, A4_HEIGHT_PX - 68);
  ctx.stroke();
}

function finalizePageNumbers(pages: HTMLCanvasElement[], edition: DocumentEdition) {
  const total = pages.length;
  pages.forEach((canvas, idx) => {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#64748B';
    ctx.font = `600 18px ${THAI_FONT_STACK}`;
    ctx.fillText(
      edition === 'teacher'
        ? 'เอกสารประกอบการสอนและตรวจสอบโครงสร้างระบบ RoboLogic Studio (ม.1–ม.5)'
        : 'เอกสารใบความรู้และกระดาษคำถามวิชาวิทยาการคำนวณ RoboLogic Studio',
      PAGE_MARGIN_X,
      A4_HEIGHT_PX - 34
    );

    const pageText = `หน้า ${idx + 1} / ${total}`;
    const w = ctx.measureText(pageText).width;
    ctx.fillText(pageText, A4_WIDTH_PX - PAGE_MARGIN_X - w, A4_HEIGHT_PX - 34);
  });
}

function drawSectionHeading(
  builder: CanvasPageBuilder,
  numberLabel: string,
  title: string,
  subtitle: string
) {
  builder.ensureSpace(120);
  const { ctx } = builder;
  const accent = builder.edition === 'teacher' ? '#4338CA' : '#047857';
  const softBg = builder.edition === 'teacher' ? '#EEF2FF' : '#ECFDF5';

  ctx.fillStyle = softBg;
  ctx.fillRect(PAGE_MARGIN_X, builder.cursorY, CONTENT_WIDTH, 86);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(PAGE_MARGIN_X, builder.cursorY, CONTENT_WIDTH, 86);

  ctx.fillStyle = accent;
  ctx.font = `700 26px ${THAI_FONT_STACK}`;
  ctx.fillText(`${numberLabel}  ${title}`, PAGE_MARGIN_X + 22, builder.cursorY + 38);

  ctx.fillStyle = '#334155';
  ctx.font = `500 19px ${THAI_FONT_STACK}`;
  ctx.fillText(subtitle, PAGE_MARGIN_X + 22, builder.cursorY + 68);

  builder.cursorY += 108;
}

function drawBoxedCard(
  builder: CanvasPageBuilder,
  options: {
    title: string;
    tagText?: string;
    lines: Array<{ label?: string; text: string; highlight?: boolean; mono?: boolean }>;
    borderColor?: string;
    bgColor?: string;
  }
) {
  const { ctx } = builder;
  const innerWidth = CONTENT_WIDTH - 44;
  const lineSpacing = 28;

  // Measure total height first
  let estimatedHeight = 62;
  const preparedLines: Array<{
    wrapped: string[];
    highlight?: boolean;
    mono?: boolean;
  }> = [];

  for (const item of options.lines) {
    ctx.font = item.mono
      ? `600 18px ${MONO_FONT_STACK}`
      : item.highlight
        ? `700 19px ${THAI_FONT_STACK}`
        : `500 19px ${THAI_FONT_STACK}`;
    const fullText = item.label ? `${item.label} ${item.text}` : item.text;
    const wrapped = wrapThaiText(ctx, fullText, innerWidth);
    preparedLines.push({
      wrapped,
      highlight: item.highlight,
      mono: item.mono,
    });
    estimatedHeight += wrapped.length * lineSpacing + 8;
  }

  builder.ensureSpace(estimatedHeight + 20);

  const startY = builder.cursorY;
  ctx.fillStyle = options.bgColor ?? '#F8FAFC';
  ctx.fillRect(PAGE_MARGIN_X, startY, CONTENT_WIDTH, estimatedHeight);
  ctx.strokeStyle = options.borderColor ?? '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PAGE_MARGIN_X, startY, CONTENT_WIDTH, estimatedHeight);

  // Title Row
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 22px ${THAI_FONT_STACK}`;
  ctx.fillText(options.title, PAGE_MARGIN_X + 22, startY + 36);

  if (options.tagText) {
    ctx.font = `700 17px ${THAI_FONT_STACK}`;
    const tagW = ctx.measureText(options.tagText).width;
    ctx.fillStyle = builder.edition === 'teacher' ? '#4338CA' : '#047857';
    ctx.fillText(
      options.tagText,
      PAGE_MARGIN_X + CONTENT_WIDTH - 22 - tagW,
      startY + 36
    );
  }

  let y = startY + 72;
  for (const p of preparedLines) {
    ctx.font = p.mono
      ? `600 18px ${MONO_FONT_STACK}`
      : p.highlight
        ? `700 19px ${THAI_FONT_STACK}`
        : `500 19px ${THAI_FONT_STACK}`;
    ctx.fillStyle = p.highlight ? '#1E3A8A' : '#334155';
    for (const line of p.wrapped) {
      ctx.fillText(line, PAGE_MARGIN_X + 22, y);
      y += lineSpacing;
    }
    y += 8;
  }

  builder.cursorY = startY + estimatedHeight + 18;
}

function renderAllPagesToCanvases(edition: DocumentEdition): HTMLCanvasElement[] {
  const pages: HTMLCanvasElement[] = [];

  const createCanvas = () => {
    const c = document.createElement('canvas');
    c.width = A4_WIDTH_PX;
    c.height = A4_HEIGHT_PX;
    createPageHeaderAndFooter(c, edition);
    pages.push(c);
    return c;
  };

  let currentCanvas = createCanvas();
  const builder: CanvasPageBuilder = {
    pages,
    ctx: currentCanvas.getContext('2d')!,
    cursorY: PAGE_TOP_Y,
    edition,
    newPage() {
      currentCanvas = createCanvas();
      this.ctx = currentCanvas.getContext('2d')!;
      this.cursorY = PAGE_TOP_Y;
    },
    ensureSpace(neededHeight: number) {
      if (this.cursorY + neededHeight > PAGE_BOTTOM_Y) {
        this.newPage();
      }
    },
  };

  // Document Cover / Student Info Header Box
  if (edition === 'student') {
    drawBoxedCard(builder, {
      title: 'ข้อมูลผู้เรียน (กรอกชื่อ-นามสกุล ก่อนทำแบบทดสอบ)',
      tagText: 'วิชาวิทยาการคำนวณ (ม.1–ม.5)',
      bgColor: '#F0FDF4',
      borderColor: '#86EFAC',
      lines: [
        {
          text: 'ชื่อ-นามสกุล: ____________________________________________  ชั้น: __________  เลขที่: __________',
          highlight: true,
        },
        {
          text: 'คำชี้แจง: เอกสารชุดนี้ประกอบด้วย ใบความรู้โครงสร้าง 7 บทเรียน, ตารางปุ่มคำสั่งหุ่นยนต์ 11 ปุ่ม, สัญลักษณ์กระดาน และข้อสอบปรนัย 15 ข้อ',
        },
      ],
    });
  } else {
    // Teacher Edition Part 1: Codebase Architecture Audit Report
    drawSectionHeading(
      builder,
      'ส่วนที่ 1',
      CODEBASE_AUDIT_REPORT.title,
      CODEBASE_AUDIT_REPORT.subtitle
    );

    drawBoxedCard(builder, {
      title: 'ผลการตรวจสอบภาพรวมโครงสร้างระบบ (Executive Code Audit Summary)',
      tagText: 'สถานะ: ผ่านเกณฑ์ Production-Ready',
      bgColor: '#EEF2FF',
      borderColor: '#A5B4FC',
      lines: [
        { text: CODEBASE_AUDIT_REPORT.overallVerdict, highlight: true },
        ...CODEBASE_AUDIT_REPORT.highlights.map((h) => ({ text: `• ${h}` })),
      ],
    });

    for (const layer of CODEBASE_AUDIT_REPORT.layers) {
      drawBoxedCard(builder, {
        title: layer.layerName,
        tagText: layer.modulesSummary,
        lines: [
          { label: 'หน้าที่หลัก:', text: layer.responsibility },
          { label: 'จุดแข็งเชิงโครงสร้าง:', text: layer.architecturalStrength, highlight: true },
          { label: 'แนวทางขยายระบบ:', text: layer.extensionGuideline },
        ],
      });
    }

    drawBoxedCard(builder, {
      title: 'ขั้นตอนมาตรฐานในการสร้างด่านใหม่โดยไม่กระทบระบบหลัก',
      tagText: 'Isolated Stage Creation Workflow',
      bgColor: '#FFFBEB',
      borderColor: '#FCD34D',
      lines: CODEBASE_AUDIT_REPORT.howToCreateNewStageSteps.map((step) => ({
        text: step,
      })),
    });
  }

  // Part 2: 7 Curriculum Chapters (Stages 1-100)
  drawSectionHeading(
    builder,
    edition === 'teacher' ? 'ส่วนที่ 2' : 'ส่วนที่ 1',
    'โครงสร้างเนื้อหาการสอน 7 บทเรียน (ด่าน 1–100 แยกตามระดับชั้น ม.1–ม.5)',
    'สรุปแนวคิดเชิงคำนวณ (Computational Thinking) และปุ่มคำสั่งที่ใช้ในแต่ละช่วงด่าน'
  );

  for (const ch of CURRICULUM_STAGE_RANGES) {
    drawBoxedCard(builder, {
      title: `${ch.rangeLabel} (${ch.gradeTag}) • ${ch.title}`,
      tagText: `ปุ่มที่ใช้: ${ch.unlockedBlocks.length} ปุ่ม`,
      lines: [
        { label: 'แนวคิดหลัก:', text: ch.coreConcept, highlight: true },
        ...ch.whatItTeaches.map((w) => ({ text: `• ${w}` })),
        {
          label: 'รหัสปุ่มคำสั่งที่เปิดใช้:',
          text: ch.unlockedBlocks.join(', '),
          mono: true,
        },
        ...(edition === 'teacher'
          ? [{ label: 'แนวทางออกแบบโจทย์/สร้างด่าน:', text: ch.designGuide }]
          : []),
      ],
    });
  }

  // Part 3: Complete 11 Command Buttons & 11 Board Mechanics Reference
  drawSectionHeading(
    builder,
    edition === 'teacher' ? 'ส่วนที่ 3' : 'ส่วนที่ 2',
    'คู่มือปุ่มฟังก์ชันคำสั่งหุ่นยนต์ (11 ปุ่ม) และสัญลักษณ์กลไกบนกระดาน (11 ชนิด)',
    'ตารางอ้างอิงการทำงานของบล็อกคำสั่งและรหัสแผนที่ ASCII สำหรับการเรียนและออกแบบด่าน'
  );

  for (const cmd of COMMAND_BUTTONS_REFERENCE) {
    drawBoxedCard(builder, {
      title: `ปุ่ม "${cmd.shortLabel}" — ${cmd.name}`,
      tagText: `${cmd.unlockRange} | หมวด${cmd.category}`,
      lines: [
        { label: 'รหัสในระบบ:', text: cmd.type, mono: true },
        { label: 'การทำงาน:', text: cmd.behavior },
        ...(edition === 'teacher'
          ? [{ label: 'ทริคการออกข้อสอบ/สร้างด่าน:', text: cmd.tipWhenDesigningStage, highlight: true }]
          : []),
      ],
    });
  }

  drawBoxedCard(builder, {
    title: 'ตารางสัญลักษณ์ช่องกระดานและรหัสแผนที่ ASCII ทั้ง 11 ชนิด',
    tagText: 'Board Mechanics & ASCII Blueprint Codes',
    lines: TILE_MECHANICS_REFERENCE.map((t) => ({
      text: `[ '${t.asciiChar}' = ${t.tile} ]  ${t.name}: ${t.ruleSummary}`,
    })),
  });

  // Part 4: 15-Question 4-Choice Multiple-Choice Exam Bank
  drawSectionHeading(
    builder,
    edition === 'teacher' ? 'ส่วนที่ 4' : 'ส่วนที่ 3',
    edition === 'teacher'
      ? 'คลังข้อสอบวัดผลปรนัย 4 ตัวเลือก (15 ข้อ ม.1–ม.5) พร้อมเฉลยและคำอธิบายละเอียด'
      : 'แบบทดสอบวัดผลวิชาวิทยาการคำนวณ (ปรนัย 4 ตัวเลือก จำนวน 15 ข้อ)',
    edition === 'teacher'
      ? 'ครอบคลุมครบทุกบทเรียน ตั้งแต่ลำดับคำสั่ง ลูป เซนเซอร์ ผังงาน Fn1 พอร์ทัล สวิตช์ และกฎประตูคำถาม'
      : 'ให้นักเรียนทำเครื่องหมาย X ลงในช่อง [ ] หน้าตัวเลือก ก, ข, ค หรือ ง ที่ถูกต้องที่สุดเพียงข้อเดียว'
  );

  const CHOICE_LABELS = ['ก', 'ข', 'ค', 'ง'];
  for (const q of CURRICULUM_EXAM_QUESTIONS) {
    const optionLines = q.options.map((opt, idx) => {
      const isCorrect = idx === q.correctIndex;
      const prefix =
        edition === 'teacher'
          ? isCorrect
            ? `[✓] ${CHOICE_LABELS[idx]}.`
            : `[ ] ${CHOICE_LABELS[idx]}.`
          : `[   ] ${CHOICE_LABELS[idx]}.`;
      return {
        text: `${prefix} ${opt}`,
        highlight: edition === 'teacher' && isCorrect,
      };
    });

    drawBoxedCard(builder, {
      title: `ข้อที่ ${q.number}. (${q.topic})`,
      tagText: `${q.chapterRange} • ระดับ ${q.gradeLevel}`,
      bgColor: '#FFFFFF',
      borderColor: '#CBD5E1',
      lines: [
        { text: q.question, highlight: true },
        ...optionLines,
        ...(edition === 'teacher'
          ? [
              {
                label: `เฉลย: ข้อ ${CHOICE_LABELS[q.correctIndex]} —`,
                text: q.explanation,
                highlight: true,
              },
            ]
          : []),
      ],
    });
  }

  // Part 5: 100-Point Practical Coding Assessment Rubric
  drawSectionHeading(
    builder,
    edition === 'teacher' ? 'ส่วนที่ 5' : 'ส่วนที่ 4',
    'เกณฑ์การให้คะแนนสอบปฏิบัติเขียนโปรแกรมหุ่นยนต์ (3-Star Practical Rubric 100 คะแนน)',
    'ใช้ประเมินผลการลงมือต่อบล็อกคำสั่งแก้โจทย์ด่านปฏิบัติหรือการบ้านในระบบ RoboLogic Studio'
  );

  for (const rub of PRACTICAL_CODING_RUBRICS) {
    drawBoxedCard(builder, {
      title: rub.criterion,
      tagText: `คะแนนเต็ม ${rub.weightPoints} คะแนน`,
      lines: [
        { label: 'ระดับดีเยี่ยม (3 ดาว):', text: rub.excellent3Star, highlight: true },
        { label: 'ระดับดี (2 ดาว):', text: rub.good2Star },
        { label: 'ระดับพอใช้ (1 ดาว):', text: rub.fair1Star },
        { label: 'ระดับต้องปรับปรุง:', text: rub.needsImprovement },
      ],
    });
  }

  finalizePageNumbers(pages, edition);
  return pages;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

/**
 * Packages an array of A4 JPEG byte buffers into a standard-compliant multi-page PDF 1.4 binary Blob.
 */
function buildMultiPageJpegPdfBlob(
  jpegPages: Uint8Array[],
  pixelWidth: number,
  pixelHeight: number
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;
  const offsets: number[] = [0]; // object 0 free entry

  const writeStr = (str: string) => {
    const buf = encoder.encode(str);
    chunks.push(buf);
    byteOffset += buf.byteLength;
  };

  const writeBytes = (buf: Uint8Array) => {
    chunks.push(buf);
    byteOffset += buf.byteLength;
  };

  // PDF Header + binary marker comment
  writeStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Object 1: Catalog
  offsets[1] = byteOffset;
  writeStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages root
  const pageCount = jpegPages.length;
  const kidsRefs = jpegPages
    .map((_, idx) => `${3 + idx * 3} 0 R`)
    .join(' ');
  offsets[2] = byteOffset;
  writeStr(
    `2 0 obj\n<< /Type /Pages /Count ${pageCount} /Kids [ ${kidsRefs} ] >>\nendobj\n`
  );

  // Standard A4 dimensions in PDF points (72 pt/inch): 595.28 x 841.89
  const pdfW = '595.28';
  const pdfH = '841.89';

  jpegPages.forEach((jpegBytes, idx) => {
    const pageObjId = 3 + idx * 3;
    const contentObjId = pageObjId + 1;
    const imgObjId = pageObjId + 2;
    const imgName = `/Im${idx + 1}`;

    // Page object
    offsets[pageObjId] = byteOffset;
    writeStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${pdfW} ${pdfH} ] /Resources << /XObject << ${imgName} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    // Content stream drawing the full-page A4 image
    const contentStream = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n${imgName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    offsets[contentObjId] = byteOffset;
    writeStr(
      `${contentObjId} 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`
    );
    writeBytes(contentBytes);
    writeStr('\nendstream\nendobj\n');

    // Image XObject (DCTDecode JPEG)
    offsets[imgObjId] = byteOffset;
    writeStr(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
    );
    writeBytes(jpegBytes);
    writeStr('\nendstream\nendobj\n');
  });

  const totalObjects = 2 + pageCount * 3;
  const xrefStart = byteOffset;

  writeStr(`xref\n0 ${totalObjects + 1}\n`);
  writeStr('0000000000 65535 f \n');
  for (let i = 1; i <= totalObjects; i++) {
    const padded = String(offsets[i] ?? 0).padStart(10, '0');
    writeStr(`${padded} 00000 n \n`);
  }

  writeStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

export async function downloadCurriculumPdfFile(
  edition: DocumentEdition
): Promise<{ pageCount: number; fileName: string }> {
  // Yield one animation frame so loading state renders immediately
  await new Promise((r) => window.setTimeout(r, 40));

  const canvases = renderAllPagesToCanvases(edition);
  const jpegPages = canvases.map((c) =>
    dataUrlToUint8Array(c.toDataURL('image/jpeg', 0.92))
  );

  const pdfBlob = buildMultiPageJpegPdfBlob(jpegPages, A4_WIDTH_PX, A4_HEIGHT_PX);
  const fileName =
    edition === 'teacher'
      ? 'RoboLogic-Teacher-Curriculum-And-Exam-Key.pdf'
      : 'RoboLogic-Student-Workbook-And-Exam.pdf';

  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);

  return { pageCount: canvases.length, fileName };
}
