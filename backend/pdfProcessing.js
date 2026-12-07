
import { PDFDocument } from "pdf-lib";

// Validate and inspect an uploaded PDF
export async function processPDF(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error("Invalid PDF data.");
  }

  if (buffer.length === 0) {
    throw new Error("The uploaded PDF is empty.");
  }

  try {
    const pdfDocument = await PDFDocument.load(buffer, {
      ignoreEncryption: false,
      updateMetadata: false,
    });

    const pageCount = pdfDocument.getPageCount();

    if (pageCount === 0) {
      throw new Error("The PDF contains no pages.");
    }

    return {
      valid: true,
      pageCount,
      fileSize: buffer.length,
      message: "PDF processed successfully.",
    };
  } catch (error) {
    if (error.message === "The PDF contains no pages.") {
      throw error;
    }

    throw new Error(
      "Unable to process this PDF. It may be damaged, encrypted, or unsupported."
    );
  }
}
