
import * as pdfjsLib from "pdfjs-dist";

// Find the position of each text item in the PDF.
export async function getPDFTextPositions(file) {
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    standardFontDataUrl: "/standard_fonts/",
  });

  try {
    const pdf = await loadingTask.promise;
    const pages = [];
    let globalPosition = 0;

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();

      const viewport = page.getViewport({ scale: 1 });

      const items = [];
      let pageText = "";

      for (const item of textContent.items) {
        if (!("str" in item)) continue;

        const text = item.str;

        const start = globalPosition;
        const end = start + text.length;

        const transform = pdfjsLib.Util.transform(
          viewport.transform,
          item.transform
        );

        const height = Math.hypot(
          transform[2],
          transform[3]
        );

        items.push({
          text,
          start,
          end,
          x: transform[4],
          y: transform[5] - height,
          width: item.width,
          height,
        });

        pageText += text;

        globalPosition += text.length;

        if (item.hasEOL) {
          pageText += "\n";
          globalPosition += 1;
        } else {
          pageText += " ";
          globalPosition += 1;
        }
      }

      pages.push({
        pageNumber,
        width: viewport.width,
        height: viewport.height,
        text: pageText,
        items,
      });
    }

    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
