
import { PDFDocument } from "pdf-lib";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function validatePDF(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("The uploaded PDF is empty or invalid.");
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw new Error("PDF size must be 10 MB or less.");
  }

  const signature = buffer.subarray(0, 5).toString("ascii");

  if (signature !== "%PDF-") {
    throw new Error("Invalid PDF file signature.");
  }

  try {
    const pdf = await PDFDocument.load(buffer, {
      ignoreEncryption: false,
      updateMetadata: false,
    });

    const pageCount = pdf.getPageCount();

    if (pageCount < 1) {
      throw new Error("The PDF contains no pages.");
    }

    return {
      valid: true,
      pageCount,
      fileSize: buffer.length,
    };
  } catch (error) {
    if (error.message === "The PDF contains no pages.") {
      throw error;
    }

    throw new Error(
      "Unable to read this PDF. It may be damaged, encrypted, or unsupported."
    );
  }
}
