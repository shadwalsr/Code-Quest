import { PDFDocument, PageSizes, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

const INDIGO_DARK = rgb(49 / 255, 46 / 255, 129 / 255); // #312E81
const INDIGO_PRIMARY = rgb(67 / 255, 56 / 255, 202 / 255); // #4338CA
const INDIGO_SOFT = rgb(165 / 255, 180 / 255, 252 / 255); // #A5B4FC
const SLATE_DARK = rgb(15 / 255, 23 / 255, 42 / 255); // #0F172A
const SLATE_BODY = rgb(51 / 255, 65 / 255, 85 / 255); // #334155
const SLATE_MUTED = rgb(100 / 255, 116 / 255, 139 / 255); // #64748B
const LINE_LIGHT = rgb(203 / 255, 213 / 255, 225 / 255); // #CBD5E1

/**
 * Shrink font size until the measured text fits inside maxWidth.
 */
function fitFontSize(text, font, maxWidth, startSize, minSize = 10) {
  let size = startSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 0.5;
  }
  return size;
}

/**
 * Draw horizontally centered text at y.
 */
function drawCenteredText(page, text, { y, font, size, color, maxWidth, minSize = 9 }) {
  const fittedSize = maxWidth ? fitFontSize(text, font, maxWidth, size, minSize) : size;
  const pageWidth = page.getWidth();
  const textWidth = font.widthOfTextAtSize(text, fittedSize);
  page.drawText(text, {
    x: (pageWidth - textWidth) / 2,
    y,
    size: fittedSize,
    font,
    color,
  });
}

/**
 * Parse YYYY-MM-DD into a deterministic UTC Date so PDF metadata never depends on wall-clock time.
 */
function deterministicIssueDate(issueDate) {
  if (typeof issueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(issueDate)) {
    const parsed = new Date(`${issueDate}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(0);
}

/**
 * Generate a deterministic, print-friendly A4 landscape PDF certificate with an embedded QR code.
 * The QR encodes ONLY verifyUrl (no hash or signature) so verification always checks live status.
 */
export async function makeCertificatePdf({
  certId,
  recipientName,
  title,
  eventName,
  role,
  issueDate,
  issuerName,
  verifyUrl,
}) {
  const pdfDoc = await PDFDocument.create();
  const fixedDate = deterministicIssueDate(issueDate);
  pdfDoc.setTitle(`${title} - ${recipientName}`);
  pdfDoc.setCreator("Real Paper");
  pdfDoc.setProducer("Real Paper");
  pdfDoc.setCreationDate(fixedDate);
  pdfDoc.setModificationDate(fixedDate);

  // A4 landscape: 841.89pt wide x 595.28pt tall
  const [a4Short, a4Long] = PageSizes.A4;
  const page = pdfDoc.addPage([a4Long, a4Short]);
  const { width, height } = page.getSize();

  const timesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const timesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const helv = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helvBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Double indigo border with generous white space
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    borderColor: INDIGO_PRIMARY,
    borderWidth: 2.5,
  });
  page.drawRectangle({
    x: 33,
    y: 33,
    width: width - 66,
    height: height - 66,
    borderColor: INDIGO_SOFT,
    borderWidth: 0.9,
  });

  // Top header: small caps label + certificate title
  drawCenteredText(page, "C E R T I F I C A T E", {
    y: height - 82,
    font: helvBold,
    size: 12,
    color: INDIGO_PRIMARY,
  });

  drawCenteredText(page, title, {
    y: height - 122,
    font: timesBold,
    size: 30,
    color: INDIGO_DARK,
    maxWidth: width - 160,
    minSize: 16,
  });

  // Short accent divider
  page.drawLine({
    start: { x: width / 2 - 90, y: height - 142 },
    end: { x: width / 2 + 90, y: height - 142 },
    thickness: 1.5,
    color: INDIGO_SOFT,
  });

  // Recipient section
  drawCenteredText(page, "This is to certify that", {
    y: height - 182,
    font: timesItalic,
    size: 16,
    color: SLATE_BODY,
  });

  drawCenteredText(page, recipientName, {
    y: height - 242,
    font: timesBold,
    size: 38,
    color: SLATE_DARK,
    maxWidth: width - 140,
    minSize: 16,
  });

  page.drawLine({
    start: { x: width / 2 - 190, y: height - 260 },
    end: { x: width / 2 + 190, y: height - 260 },
    thickness: 0.8,
    color: LINE_LIGHT,
  });

  // Role & event section
  drawCenteredText(page, `has successfully participated as ${role} in`, {
    y: height - 296,
    font: helv,
    size: 14,
    color: SLATE_BODY,
    maxWidth: width - 160,
    minSize: 10,
  });

  drawCenteredText(page, eventName, {
    y: height - 334,
    font: timesBold,
    size: 22,
    color: INDIGO_DARK,
    maxWidth: width - 150,
    minSize: 13,
  });

  // Bottom-left: Issue date and Issuer name
  const leftX = 72;
  page.drawText("ISSUED ON", {
    x: leftX,
    y: 164,
    size: 8.5,
    font: helvBold,
    color: SLATE_MUTED,
  });
  page.drawText(issueDate, {
    x: leftX,
    y: 148,
    size: 13,
    font: helvBold,
    color: SLATE_DARK,
  });

  page.drawText("ISSUED BY", {
    x: leftX,
    y: 118,
    size: 8.5,
    font: helvBold,
    color: SLATE_MUTED,
  });
  const issuerFontSize = fitFontSize(issuerName, helvBold, 440, 13, 9.5);
  page.drawText(issuerName, {
    x: leftX,
    y: 102,
    size: issuerFontSize,
    font: helvBold,
    color: SLATE_DARK,
  });

  // Bottom-right: QR code (~90pt square) + label
  const qrSize = 90;
  const qrX = width - 72 - qrSize;
  const qrY = 98;
  const qrPngBuffer = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 300,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#1E1B4B",
      light: "#FFFFFF",
    },
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);
  page.drawRectangle({
    x: qrX - 4,
    y: qrY - 4,
    width: qrSize + 8,
    height: qrSize + 8,
    borderColor: LINE_LIGHT,
    borderWidth: 0.75,
  });
  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const scanLabel = "Scan to verify";
  const scanLabelWidth = helv.widthOfTextAtSize(scanLabel, 9);
  page.drawText(scanLabel, {
    x: qrX + (qrSize - scanLabelWidth) / 2,
    y: qrY - 16,
    size: 9,
    font: helv,
    color: SLATE_BODY,
  });

  // Footer center: Certificate ID and Verify URL
  drawCenteredText(page, `Certificate ID: ${certId}`, {
    y: 57,
    font: helvBold,
    size: 9,
    color: SLATE_MUTED,
    maxWidth: width - 140,
    minSize: 7.5,
  });

  drawCenteredText(page, `Verify at ${verifyUrl}`, {
    y: 44,
    font: helv,
    size: 8.5,
    color: SLATE_MUTED,
    maxWidth: width - 140,
    minSize: 7,
  });

  return pdfDoc.save();
}
