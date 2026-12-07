
import { PDFDocument } from "pdf-lib";

export async function validatePDF(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Invalid PDF: File is empty.");
  }

  // Check the PDF signature.
  const signature = buffer.subarray(0, 5).toString("ascii");

  if (signature !== "%PDF-") {
    throw new Error("Invalid PDF: PDF signature not found.");
  }

  try {
    // Parse the actual PDF structure.
    const pdfDocument = await PDFDocument.load(buffer, {
      ignoreEncryption: false,
    });

    const pageCount = pdfDocument.getPageCount();

    if (pageCount < 1) {
      throw new Error("Invalid PDF: Document has no pages.");
    }

    return {
      valid: true,
      fileSize: buffer.length,
      pageCount,
    };
  } catch (error) {
    if (error.message.includes("Invalid PDF")) {
      throw error;
    }

    throw new Error(
      "Unable to read this PDF. It may be corrupted or encrypted."
    );
  }
}
