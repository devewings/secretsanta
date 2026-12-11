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
    'Giver Role',
    'Sent Status',
    ...(includeSpoilers ? ['Assigned Recipient', 'Recipient Role'] : []),
    'Personalized Reveal URL',
  ];

  const rows = draw.assignments.map((assignment) => {
    const giver = byId.get(assignment.giverId);
    const receiver = byId.get(assignment.receiverId);
    const url = buildRevealUrl(assignment.token);

    const cols = [
      giver?.name ?? '',
      giver?.role ?? '',
      assignment.sent ? 'Sent' : 'Not Sent',
      ...(includeSpoilers ? [receiver?.name ?? '', receiver?.role ?? ''] : []),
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
    const statusText = `${giver.role ? `${giver.role} · ` : ''}${assignment.sent ? 'Sent' : 'Not Sent'}`;
    doc.text(statusText, pageWidth - margin - 12, y + 18, { align: 'right' });

    if (includeSpoilers && receiver) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(225, 71, 66);
      doc.text(`Buys gift for: ${receiver.name}${receiver.role ? ` (${receiver.role})` : ''}`, margin + 12, y + 34);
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

export async function downloadKeepsakePdf(payload: RevealPayload): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 32;
  const contentWidth = pageWidth - margin * 2;

  // Soft winter sky canvas
  doc.setFillColor(235, 245, 253);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Top coral stripe
  doc.setFillColor(240, 84, 79);
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Snow-white keepsake card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(207, 229, 245);
  doc.roundedRect(margin, 32, contentWidth, pageHeight - 64, 12, 12, 'FD');

  // Card header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(240, 84, 79);
  doc.text(
    (payload.exchange.companyName || 'SECRET SANTA EXCHANGE').toUpperCase(),
    pageWidth / 2,
    66,
    { align: 'center' }
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 36, 56);
  doc.text(payload.exchange.eventTitle || 'Secret Santa Reveal', pageWidth / 2, 92, {
    align: 'center',
    maxWidth: contentWidth - 40,
  });

  // Divider
  doc.setDrawColor(226, 239, 249);
  doc.line(margin + 28, 112, pageWidth - margin - 28, 112);

  // Giver greeting
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Prepared privately for ${payload.giverName}`, pageWidth / 2, 136, { align: 'center' });

  // Match highlight box
  doc.setFillColor(244, 249, 254);
  doc.setDrawColor(207, 229, 245);
  doc.roundedRect(margin + 22, 154, contentWidth - 44, 108, 10, 10, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(45, 143, 213);
  doc.text('YOU ARE BUYING A GIFT FOR', pageWidth / 2, 178, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(15, 36, 56);
  doc.text(payload.receiverName, pageWidth / 2, 212, {
    align: 'center',
    maxWidth: contentWidth - 64,
  });

  if (payload.receiverRole) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    doc.text(payload.receiverRole, pageWidth / 2, 234, { align: 'center' });
  }

  let y = 290;

  // Wishlist hints
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 36, 56);
  doc.text('Wishlist Hints', margin + 24, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  const wishlistText = payload.receiverWishlist
    ? payload.receiverWishlist
    : 'No specific wishlist hints added — surprise them with something thoughtful!';
  const wishlistLines = doc.splitTextToSize(wishlistText, contentWidth - 48);
  doc.text(wishlistLines, margin + 24, y);
  y += wishlistLines.length * 15 + 22;

  // Exchange details
  doc.setDrawColor(226, 239, 249);
  doc.line(margin + 24, y - 8, pageWidth - margin - 24, y - 8);
  y += 10;

  const details: [string, string][] = [
    ['Budget', payload.exchange.budget || 'Not specified'],
    ['Date', payload.exchange.date || 'Not specified'],
    ['Location', payload.exchange.location || 'Not specified'],
  ];

  details.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, margin + 24, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(15, 36, 56);
    doc.text(val, margin + 96, y, { maxWidth: contentWidth - 120 });
    y += 20;
  });

  if (payload.exchange.organizerNote) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Organizer Note', margin + 24, y);
    y += 14;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(payload.exchange.organizerNote, contentWidth - 48);
    doc.text(noteLines, margin + 24, y);
  }

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Keep this Secret Santa match private until the exchange!', pageWidth / 2, pageHeight - 48, {
    align: 'center',
  });

  const slug = payload.receiverName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`secret-santa-keepsake-${slug}.pdf`);
}
