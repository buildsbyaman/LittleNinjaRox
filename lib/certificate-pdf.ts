import { PDFDocument, rgb } from "pdf-lib";
import { certificatePresentation, type CertificateDetails } from "./certificate-details";

const templateUrl = "/LittleNinjaRox_Certificate.pdf";
// Coordinates are measured against the supplied template at this reference size.
const width = 900;
const height = 637;
const scale = 3;

export async function generateCertificate(details: CertificateDetails) {
  const response = await fetch(templateUrl);
  if (!response.ok) throw new Error("Could not load the certificate template.");
  const pdf = await PDFDocument.load(await response.arrayBuffer());
  const [page] = pdf.getPages();
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Certificate rendering is unavailable.");
  const ctx = context;
  const fontFamily = getComputedStyle(document.body).fontFamily;

  ctx.scale(scale, scale);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  function cover(x: number, y: number, w: number, h: number, color = rgb(1, 1, 1)) {
    const xScale = page.getWidth() / width;
    const yScale = page.getHeight() / height;
    page.drawRectangle({
      x: x * xScale,
      y: (height - y - h) * yScale,
      width: w * xScale,
      height: h * yScale,
      color,
    });
  }

  function text(value: string, x: number, y: number, size: number, maxWidth: number, weight = 400, tracking = 0) {
    ctx.fillStyle = "#132541";
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    ctx.letterSpacing = `${size * tracking}px`;
    ctx.fillText(value, x, y, maxWidth);
  }

  function richText(parts: { text: string; bold?: boolean }[], x: number, y: number, size: number, maxWidth: number) {
    ctx.fillStyle = "#132541";
    ctx.letterSpacing = "0px";
    const measured = parts.map(part => {
      const weight = part.bold ? 700 : 400;
      ctx.font = `${weight} ${size}px ${fontFamily}`;
      return { ...part, weight, width: ctx.measureText(part.text).width };
    });
    const totalWidth = measured.reduce((sum, part) => sum + part.width, 0);
    const fitScale = totalWidth > maxWidth && totalWidth > 0 ? maxWidth / totalWidth : 1;
    let cursorX = x - (totalWidth * fitScale) / 2;
    ctx.save();
    ctx.textAlign = "left";
    for (const part of measured) {
      ctx.font = `${part.weight} ${size}px ${fontFamily}`;
      ctx.fillText(part.text, cursorX, y, part.width * fitScale);
      cursorX += part.width * fitScale;
    }
    ctx.restore();
  }

  const presentation = certificatePresentation(details);

  cover(180, 142, 540, 54);
  text(presentation.title, 450, 182, 42, 720, 500, -.045);
  text(details.participant, 450, 287, 46, 740, 500, -.045);
  if (details.school) text(details.school, 450, 311, 14, 720);

  cover(188, 332, 524, 40);
  richText(presentation.subtitleParts, 450, 347, 14, 520);
  text(presentation.activity, 450, 368, 14, 550, 600);

  const badgeBackground = rgb(242 / 255, 245 / 255, 248 / 255);
  function badge(value: string, x: number, badgeWidth: number) {
    const y = 385;
    const badgeHeight = 29;
    cover(x + 8, y + 6, badgeWidth - 16, badgeHeight - 12, badgeBackground);
    ctx.font = `600 10px ${fontFamily}`;
    ctx.letterSpacing = "0px";
    const { actualBoundingBoxAscent, actualBoundingBoxDescent } = ctx.measureText(value);
    const baseline = y + (badgeHeight + actualBoundingBoxAscent - actualBoundingBoxDescent) / 2;
    text(value, x + badgeWidth / 2, baseline, 10, badgeWidth - 18, 600);
  }

  const bib = details.bibNumber.trim().replace(/^(?:bib\b[\s:#-]*)+/i, "");
  const heat = details.heat.trim().replace(/^(?:heat\b[\s:#-]*)+/i, "");
  const course = details.course.trim().replace(/^(?:course\b[\s:#-]*)+/i, "");
  badge(`BIB ${bib || "—"}`, 319, 102);
  badge(`HEAT ${heat || "—"}  •  COURSE ${course || "—"}`, 432, 149);

  cover(315, 425, 270, 24);
  text(details.dates, 450, 442, 14, 400, 600);
  if (details.venue) text(details.venue, 450, 462, 13, 540);

  const overlay = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not draw certificate details.")), "image/png");
  });
  const image = await pdf.embedPng(await overlay.arrayBuffer());
  page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  return new Blob([new Uint8Array(await pdf.save()).buffer], { type: "application/pdf" });
}
