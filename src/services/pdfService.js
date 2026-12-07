
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function extractPDFText(file) {
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  const isPDF =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");

  if (!isPDF) {
    throw new Error("Please select a valid PDF file.");
  }

  if (file.size === 0) {
    throw new Error("The selected PDF file is empty.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File size must be 10 MB or less.");
  }

  let loadingTask;

  try {
    const arrayBuffer = await file.arrayBuffer();

    loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),

      // Configure PDF.js standard fonts
      standardFontDataUrl: "/standard_fonts/",
    });

    const pdf = await loadingTask.promise;

    let extractedText = "";

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);

      const textContent = await page.getTextContent();

      const pageText = textContent.items
        .map((item) => {
          if (!("str" in item)) return "";

          return item.str + (item.hasEOL ? "\n" : " ");
        })
        .join("");

      extractedText +=
        `\n\n--- Page ${pageNumber} ---\n${pageText}`;
    }

    const cleanText = extractedText
      .replace(/--- Page \d+ ---/g, "")
      .trim();

    if (!cleanText) {
      throw new Error(
        "No readable text found. This may be a scanned PDF. OCR support will be added later."
      );
    }

    return {
      text: extractedText.trim(),
      totalPages: pdf.numPages,
      fileName: file.name,
      fileSize: file.size,
    };
  } catch (error) {
    console.error("PDF extraction error:", error);

    throw new Error(
      error.message || "Unable to read this PDF."
    );
  } finally {
    // Clean up PDF.js loading task safely
    if (
      loadingTask &&
      typeof loadingTask.destroy === "function"
    ) {
      try {
        await loadingTask.destroy();
      } catch (cleanupError) {
        console.warn("PDF cleanup warning:", cleanupError);
      }
    }
  }
}
