
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export async function generateProtectedPDF(
  maskedText,
  fileName = "protected-document"
) {
  if (!maskedText || typeof maskedText !== "string" || !maskedText.trim()) {
    throw new Error("No masked content available to generate PDF.");
  }

  try {
    const pdfDoc = await PDFDocument.create();

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const fontSize = 10;
    const margin = 50;
    const lineHeight = 15;

    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const maxWidth = pageWidth - margin * 2;

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    // Add document heading
    page.drawText("PrivacyGuard - Protected Document", {
      x: margin,
      y,
      size: 16,
      font: boldFont,
      color: rgb(0.09, 0.24, 0.20),
    });

    y -= 30;

    page.drawText(
      "Sensitive information has been masked in this generated copy.",
      {
        x: margin,
        y,
        size: 9,
        font,
        color: rgb(0.35, 0.40, 0.36),
      }
    );

    y -= 30;

    // Create a new page when required
    const addNewPage = () => {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    };

    // Split long text into printable lines
    const paragraphs = maskedText.replace(/\r/g, "").split("\n");

    for (const paragraph of paragraphs) {
      const words = paragraph.split(/\s+/);
      let currentLine = "";

      for (const word of words) {
        // Split unusually long words so they fit on the page.
        const pieces = [];

        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let piece = "";

          for (const character of word) {
            const testPiece = piece + character;

            if (
              font.widthOfTextAtSize(testPiece, fontSize) > maxWidth &&
              piece
            ) {
              pieces.push(piece);
              piece = character;
            } else {
              piece = testPiece;
            }
          }

          if (piece) pieces.push(piece);
        } else {
          pieces.push(word);
        }

        for (const part of pieces) {
          const testLine = currentLine
            ? `${currentLine} ${part}`
            : part;

          if (
            font.widthOfTextAtSize(testLine, fontSize) > maxWidth &&
            currentLine
          ) {
            if (y < margin + lineHeight) {
              addNewPage();
            }

            page.drawText(currentLine, {
              x: margin,
              y,
              size: fontSize,
              font,
              color: rgb(0.12, 0.15, 0.13),
            });

            y -= lineHeight;
            currentLine = part;
          } else {
            currentLine = testLine;
          }
        }
      }

      if (currentLine) {
        if (y < margin + lineHeight) {
          addNewPage();
        }

        page.drawText(currentLine, {
          x: margin,
          y,
          size: fontSize,
          font,
          color: rgb(0.12, 0.15, 0.13),
        });

        y -= lineHeight;
      }

      y -= 5;
    }

    // Generate PDF bytes
    const pdfBytes = await pdfDoc.save();

    if (!pdfBytes || pdfBytes.length === 0) {
      throw new Error("Generated PDF is empty.");
    }

    // Create downloadable PDF
    const blob = new Blob([pdfBytes], {
      type: "application/pdf",
    });

    const url = URL.createObjectURL(blob);

    const safeFileName = fileName
      .replace(/\.pdf$/i, "")
      .replace(/[<>:"/\\|?*]/g, "_");

    const link = document.createElement("a");

    link.href = url;
    link.download = `${safeFileName}_protected.pdf`;
    link.style.display = "none";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Do not revoke the URL immediately.
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 2000);

    return true;
  } catch (error) {
    console.error("PDF generation error:", error);
    throw new Error(
      error.message || "Unable to generate the protected PDF."
    );
  }
}
