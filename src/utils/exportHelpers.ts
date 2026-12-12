import type { DrawState, ExchangeDetails, Participant, RevealPayload } from '../types/secretSanta';
import { buildRevealUrl } from './secretSantaCrypto';

function csvEscape(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function downloadOrganizerCsv(
  participants: Participant[],
  draw: DrawState,
  exchange: ExchangeDetails,
  includeSpoilers: boolean
): void {
  const byId = new Map(participants.map((p) => [p.id, p]));
  const headers = [
    'Giver Name',
    'Sent Status',
    ...(includeSpoilers ? ['Assigned Recipient'] : []),
    'Personalized Reveal URL',
  ];

  const rows = draw.assignments.map((assignment) => {
    const giver = byId.get(assignment.giverId);
    const receiver = byId.get(assignment.receiverId);
    const url = buildRevealUrl(assignment.token);

    const cols = [
      giver?.name ?? '',
      assignment.sent ? 'Sent' : 'Not Sent',
      ...(includeSpoilers ? [receiver?.name ?? ''] : []),
      url,
    ];
    return cols.map(csvEscape).join(',');
  });

  const csvContent = [headers.map(csvEscape).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const slug = (exchange.eventTitle || 'secret-santa')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.href = URL.createObjectURL(blob);
  link.download = `${slug}-links${includeSpoilers ? '-spoilers' : ''}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

export async function downloadOrganizerPdf(
  participants: Participant[],
  draw: DrawState,
  exchange: ExchangeDetails,
  includeSpoilers: boolean
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const byId = new Map(participants.map((p) => [p.id, p]));

  // Winter sky header banner
  doc.setFillColor(230, 244, 254);
  doc.rect(0, 0, pageWidth, 118, 'F');
  doc.setFillColor(240, 84, 79);
  doc.rect(0, 0, pageWidth, 6, 'F');

  doc.setTextColor(15, 36, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(exchange.eventTitle || 'Secret Santa Exchange', margin, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  const subtitleParts = [exchange.companyName, exchange.date, exchange.budget, exchange.location].filter(Boolean);
  doc.text(subtitleParts.join('  ·  '), margin, 68, { maxWidth: contentWidth });

  doc.setFontSize(9.5);
  doc.setTextColor(225, 71, 66);
  doc.text(
    includeSpoilers
      ? 'Organizer Packet (Includes Secret Match Assignments)'
      : 'Spoiler-Free Organizer Packet (Assignments Masked)',
    margin,
    92
  );

  let y = 144;

  doc.setTextColor(15, 36, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Personalized Reveal Links', margin, y);
  y += 18;

  draw.assignments.forEach((assignment, index) => {
    const giver = byId.get(assignment.giverId);
    const receiver = byId.get(assignment.receiverId);
    if (!giver) return;

    const url = buildRevealUrl(assignment.token);

    if (y > pageHeight - 90) {
      doc.addPage();
      y = 52;
    }

    // Subtle row card
    doc.setFillColor(248, 251, 255);
    doc.setDrawColor(214, 232, 247);
    doc.roundedRect(margin, y, contentWidth, includeSpoilers ? 62 : 48, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 36, 56);
    doc.text(`${index + 1}. ${giver.name}`, margin + 12, y + 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    const statusText = assignment.sent ? 'Sent' : 'Not Sent';
    doc.text(statusText, pageWidth - margin - 12, y + 18, { align: 'right' });

    if (includeSpoilers && receiver) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(225, 71, 66);
      doc.text(`Buys gift for: ${receiver.name}`, margin + 12, y + 34);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(45, 143, 213);
    const linkY = includeSpoilers ? y + 50 : y + 36;
    const truncatedUrl = url.length > 94 ? `${url.slice(0, 91)}...` : url;
    doc.textWithLink(truncatedUrl, margin + 12, linkY, { url });

    y += includeSpoilers ? 72 : 58;
  });

  const slug = (exchange.eventTitle || 'secret-santa')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${slug}-organizer-packet.pdf`);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function wrapLabelValueLines(
  ctx: CanvasRenderingContext2D,
  value: string,
  firstLineMaxWidth: number,
  continuationMaxWidth: number
): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines: string[] = [];
  let current = words[0];
  let limit = firstLineMaxWidth;

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= limit) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      limit = continuationMaxWidth;
    }
  }
  lines.push(current);
  return lines;
}

function loadSvgAsImage(svgEl: SVGSVGElement, pixelSize: number): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    try {
      const clone = svgEl.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', String(pixelSize));
      clone.setAttribute('height', String(pixelSize));
      if (!clone.getAttribute('viewBox')) {
        const rect = svgEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          clone.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
        }
      }

      const serialized = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

function drawDetailIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'wallet' | 'calendar' | 'pin',
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'wallet') {
    ctx.beginPath();
    ctx.moveTo(19, 7);
    ctx.lineTo(19, 4);
    ctx.arcTo(19, 3, 18, 3, 1);
    ctx.lineTo(5, 3);
    ctx.arc(5, 5, 2, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(20, 7);
    ctx.arcTo(21, 7, 21, 8, 1);
    ctx.lineTo(21, 11);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3, 5);
    ctx.lineTo(3, 19);
    ctx.arc(5, 19, 2, Math.PI, Math.PI / 2, true);
    ctx.lineTo(20, 21);
    ctx.arcTo(21, 21, 21, 20, 1);
    ctx.lineTo(21, 16);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(22, 12);
    ctx.lineTo(22, 15);
    ctx.arcTo(22, 16, 21, 16, 1);
    ctx.lineTo(18, 16);
    ctx.arc(18, 14, 2, Math.PI / 2, -Math.PI / 2, false);
    ctx.lineTo(21, 12);
    ctx.closePath();
    ctx.stroke();
  } else if (kind === 'calendar') {
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(8, 6);
    ctx.moveTo(16, 2);
    ctx.lineTo(16, 6);
    ctx.stroke();

    drawRoundedRectPath(ctx, 3, 4, 18, 18, 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3, 10);
    ctx.lineTo(21, 10);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(20, 10);
    ctx.bezierCurveTo(20, 14.993, 14.461, 20.193, 12.601, 21.799);
    ctx.bezierCurveTo(12.255, 22.067, 11.745, 22.067, 11.399, 21.799);
    ctx.bezierCurveTo(9.539, 20.193, 4, 14.993, 4, 10);
    ctx.arc(12, 10, 8, Math.PI, 0, false);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 10, 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export async function downloadKeepsakePdf(
  payload: RevealPayload,
  avatarSvg?: SVGSVGElement | null
): Promise<void> {
  if ('fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts if browser rejects readiness check
    }
  }

  const displayFont = '"Fraunces", Georgia, "Times New Roman", serif';
  const bodyFont = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const outerPad = 24;
  const cardWidth = 512;
  const cardPadX = 32;
  const cardRadius = 24;
  const ribbonHeight = 8;
  const contentWidth = cardWidth - cardPadX * 2;
  const scale = 3;

  const eventTitle =
    !payload.exchange.eventTitle || payload.exchange.eventTitle === 'Ewings Secret Santa'
      ? 'Ewings Secret Santa is Here!'
      : payload.exchange.eventTitle;
  const giverFirstName = payload.giverName.trim().split(/\s+/)[0] || payload.giverName;
  const promptText = `${giverFirstName}, you are buying a gift for`;
  const wishlistText = payload.receiverWishlist
    ? payload.receiverWishlist
    : 'No specific hints listed — feel free to surprise them with something thoughtful!';

  const detailItems: Array<{ kind: 'wallet' | 'calendar' | 'pin'; color: string; label: string; value: string }> = [];
  if (payload.exchange.budget) {
    detailItems.push({ kind: 'wallet', color: '#F0544F', label: 'Budget: ', value: payload.exchange.budget });
  }
  if (payload.exchange.date) {
    detailItems.push({ kind: 'calendar', color: '#2D8FD5', label: 'Date: ', value: payload.exchange.date });
  }
  if (payload.exchange.location) {
    detailItems.push({ kind: 'pin', color: '#2D8FD5', label: 'Location: ', value: payload.exchange.location });
  }

  const organizerNote = payload.exchange.organizerNote?.trim() || '';

  // Measure layout using a scratch canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return;

  mctx.font = `600 30px ${displayFont}`;
  const titleLines = wrapCanvasText(mctx, eventTitle, contentWidth);
  const titleLineHeight = 36;

  mctx.font = `700 36px ${displayFont}`;
  const receiverLines = wrapCanvasText(mctx, payload.receiverName, contentWidth);
  const receiverLineHeight = 42;

  mctx.font = `400 14px ${bodyFont}`;
  const wishlistLines = wrapCanvasText(mctx, wishlistText, contentWidth);
  const wishlistLineHeight = 22.75;

  const detailTextWidth = contentWidth - 28;
  const detailLineHeight = 20;
  const measuredDetails = detailItems.map((item) => {
    mctx.font = `400 14px ${bodyFont}`;
    const labelWidth = mctx.measureText(item.label).width;
    mctx.font = `600 14px ${bodyFont}`;
    const valueLines = wrapLabelValueLines(
      mctx,
      item.value,
      Math.max(80, detailTextWidth - labelWidth),
      detailTextWidth
    );
    return { ...item, labelWidth, valueLines };
  });

  mctx.font = `400 14px ${bodyFont}`;
  const notePadX = 16;
  const notePadY = 13;
  const noteLineHeight = 22.5;
  const noteLines = organizerNote ? wrapCanvasText(mctx, organizerNote, contentWidth - notePadX * 2) : [];
  const noteBoxHeight = organizerNote ? noteLines.length * noteLineHeight + notePadY * 2 : 0;

  // Compute exact vertical coordinates matching RevealEnvelopeView card proportions
  const cardX = outerPad;
  const cardY = outerPad;
  const leftX = cardX + cardPadX;
  const rightX = cardX + cardWidth - cardPadX;
  const centerX = cardX + cardWidth / 2;

  let cursorY = cardY + ribbonHeight + 32;
  const titleStartY = cursorY;
  cursorY += titleLines.length * titleLineHeight + 20;
  const divider1Y = cursorY;

  cursorY += 24;
  const avatarDiameter = 88;
  const avatarInnerPad = 4;
  const avatarRingWidth = 4;
  const avatarOuterRadius = avatarDiameter / 2 + avatarInnerPad + avatarRingWidth;
  const avatarCenterY = cursorY + avatarOuterRadius;
  cursorY += avatarOuterRadius * 2 + 16;

  const promptY = cursorY;
  cursorY += 20 + 4;

  const receiverStartY = cursorY;
  cursorY += receiverLines.length * receiverLineHeight + 24;
  const divider2Y = cursorY;

  cursorY += 20;
  const wishlistHeadingY = cursorY;
  cursorY += 16 + 6;
  const wishlistStartY = cursorY;
  cursorY += wishlistLines.length * wishlistLineHeight + 20;
  const divider3Y = cursorY;

  const hasMetadata = measuredDetails.length > 0 || Boolean(organizerNote);
  let detailsStartY = cursorY;
  if (hasMetadata) {
    cursorY += 20;
    detailsStartY = cursorY;
    measuredDetails.forEach((item, idx) => {
      cursorY += item.valueLines.length * detailLineHeight;
      if (idx < measuredDetails.length - 1) {
        cursorY += 12;
      }
    });
    if (organizerNote) {
      cursorY += measuredDetails.length > 0 ? 16 : 0;
    }
  }
  const noteBoxY = cursorY;
  if (organizerNote) {
    cursorY += noteBoxHeight;
  }

  const cardBottomPad = 32;
  const cardHeight = cursorY - cardY + cardBottomPad;
  const canvasWidth = cardWidth + outerPad * 2;
  const canvasHeight = Math.ceil(cardHeight + outerPad * 2);

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.textBaseline = 'top';

  // Winter sky backdrop
  ctx.fillStyle = '#EBF5FD';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Soft elevation shadow behind the white card
  ctx.save();
  ctx.shadowColor = 'rgba(15, 36, 56, 0.10)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Clip inside rounded card for coral top ribbon
  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  ctx.clip();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardWidth, cardHeight);
  ctx.fillStyle = '#F0544F';
  ctx.fillRect(cardX, cardY, cardWidth, ribbonHeight);
  ctx.restore();

  // Crisp card border
  drawRoundedRectPath(ctx, cardX + 0.5, cardY + 0.5, cardWidth - 1, cardHeight - 1, cardRadius);
  ctx.strokeStyle = '#CDE3F5';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Event title
  ctx.fillStyle = '#0F2438';
  ctx.font = `600 30px ${displayFont}`;
  ctx.textAlign = 'center';
  titleLines.forEach((line, i) => {
    ctx.fillText(line, centerX, titleStartY + i * titleLineHeight);
  });

  // Divider 1
  ctx.strokeStyle = '#E6F1FA';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, divider1Y + 0.5);
  ctx.lineTo(rightX, divider1Y + 0.5);
  ctx.stroke();

  // Avatar outer ring (#EAF5FD) + white inner frame
  ctx.beginPath();
  ctx.arc(centerX, avatarCenterY, avatarOuterRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#EAF5FD';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(centerX, avatarCenterY, avatarDiameter / 2 + avatarInnerPad, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const avatarImg = avatarSvg ? await loadSvgAsImage(avatarSvg, avatarDiameter * scale) : null;
  if (avatarImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, avatarCenterY, avatarDiameter / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      avatarImg,
      centerX - avatarDiameter / 2,
      avatarCenterY - avatarDiameter / 2,
      avatarDiameter,
      avatarDiameter
    );
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(centerX, avatarCenterY, avatarDiameter / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#F4EFEA';
    ctx.fill();
    const initial = (payload.receiverName.trim()[0] || '?').toUpperCase();
    ctx.fillStyle = '#0F2438';
    ctx.font = `700 34px ${displayFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, centerX, avatarCenterY + 1);
    ctx.textBaseline = 'top';
  }

  // Giver prompt line
  ctx.fillStyle = '#2D8FD5';
  ctx.font = `600 14px ${bodyFont}`;
  ctx.textAlign = 'center';
  ctx.fillText(promptText, centerX, promptY);

  // Recipient name
  ctx.fillStyle = '#0F2438';
  ctx.font = `700 36px ${displayFont}`;
  ctx.textAlign = 'center';
  receiverLines.forEach((line, i) => {
    ctx.fillText(line, centerX, receiverStartY + i * receiverLineHeight);
  });

  // Divider 2
  ctx.strokeStyle = '#E6F1FA';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, divider2Y + 0.5);
  ctx.lineTo(rightX, divider2Y + 0.5);
  ctx.stroke();

  // Wishlist hints
  ctx.textAlign = 'left';
  ctx.fillStyle = '#546E85';
  ctx.font = `600 12px ${bodyFont}`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0.6px';
  }
  ctx.fillText('WISHLIST HINTS', leftX, wishlistHeadingY);
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  }

  ctx.fillStyle = '#0F2438';
  ctx.font = `400 14px ${bodyFont}`;
  wishlistLines.forEach((line, i) => {
    ctx.fillText(line, leftX, wishlistStartY + i * wishlistLineHeight);
  });

  // Divider 3 & Metadata section
  if (hasMetadata) {
    ctx.strokeStyle = '#E6F1FA';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX, divider3Y + 0.5);
    ctx.lineTo(rightX, divider3Y + 0.5);
    ctx.stroke();

    let rowY = detailsStartY;
    const textX = leftX + 28;
    measuredDetails.forEach((item) => {
      drawDetailIcon(ctx, item.kind, leftX, rowY + 1, 16, item.color);

      ctx.font = `400 14px ${bodyFont}`;
      ctx.fillStyle = '#546E85';
      ctx.fillText(item.label, textX, rowY);

      ctx.font = `600 14px ${bodyFont}`;
      ctx.fillStyle = '#0F2438';
      item.valueLines.forEach((line, lineIdx) => {
        const lineX = lineIdx === 0 ? textX + item.labelWidth : textX;
        ctx.fillText(line, lineX, rowY + lineIdx * detailLineHeight);
      });

      rowY += item.valueLines.length * detailLineHeight + 12;
    });

    if (organizerNote) {
      drawRoundedRectPath(ctx, leftX, noteBoxY, contentWidth, noteBoxHeight, 12);
      ctx.fillStyle = '#F4FAFF';
      ctx.fill();
      ctx.strokeStyle = '#DCEEFB';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `400 14px ${bodyFont}`;
      ctx.fillStyle = '#334155';
      noteLines.forEach((line, i) => {
        ctx.fillText(line, leftX + notePadX, noteBoxY + notePadY + i * noteLineHeight);
      });
    }
  }

  const { jsPDF } = await import('jspdf');
  const pdfWidth = canvasWidth * 0.75;
  const pdfHeight = canvasHeight * 0.75;
  const doc = new jsPDF({
    unit: 'pt',
    orientation: pdfHeight >= pdfWidth ? 'portrait' : 'landscape',
    format: [pdfWidth, pdfHeight],
  });

  const imgData = canvas.toDataURL('image/png');
  doc.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');

  const slug = payload.receiverName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'match';
  doc.save(`secret-santa-keepsake-${slug}.pdf`);
}
