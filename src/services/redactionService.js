
const API_URL = "https://privacyguard-9ywg.onrender.com/api";

export async function redactPDFWithBackend(
  file,
  mappingResults
) {
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  if (
    !Array.isArray(mappingResults) ||
    mappingResults.length === 0
  ) {
    throw new Error("No sensitive information was mapped.");
  }

  // Convert mapped PDF items into redaction coordinates.
  const redactions = mappingResults.flatMap((mapping) => {
    if (
      !Number.isInteger(mapping.pageNumber) ||
      mapping.pageNumber < 1 ||
      !Array.isArray(mapping.items)
    ) {
      return [];
    }

    return mapping.items.map((item) => ({
      pageNumber: mapping.pageNumber,
      x: Number(item.x),
      y: Number(item.y),
      width: Number(item.width),
      height: Number(item.height),
    }));
  });

  if (redactions.length === 0) {
    throw new Error("No valid redaction coordinates found.");
  }

  // Validate and remove duplicate coordinates.
  const uniqueRedactions = [];
  const seen = new Set();

  for (const item of redactions) {
    const valid =
      Number.isInteger(item.pageNumber) &&
      item.pageNumber >= 1 &&
      Number.isFinite(item.x) &&
      Number.isFinite(item.y) &&
      Number.isFinite(item.width) &&
      Number.isFinite(item.height) &&
      item.width > 0 &&
      item.height > 0;

    if (!valid) {
      throw new Error("Invalid PDF redaction coordinates.");
    }

    const key = [
      item.pageNumber,
      item.x.toFixed(3),
      item.y.toFixed(3),
      item.width.toFixed(3),
      item.height.toFixed(3),
    ].join("|");

    if (!seen.has(key)) {
      seen.add(key);
      uniqueRedactions.push(item);
    }
  }

  // Prepare PDF and coordinates for backend.
  const formData = new FormData();

  formData.append("pdf", file);

  formData.append(
    "redactions",
    JSON.stringify(uniqueRedactions)
  );

  try {
    // Send PDF to the backend redaction endpoint.
    const response = await fetch(`${API_URL}/redact`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      let message = "PDF redaction failed.";

      try {
        const result = await response.json();
        message = result.message || message;
      } catch {}

      throw new Error(message);
    }

    // Check response type.
    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.includes("application/pdf")) {
      throw new Error(
        "Backend did not return a valid PDF."
      );
    }

    // Receive protected PDF.
    const protectedBlob = await response.blob();

    if (protectedBlob.size === 0) {
      throw new Error(
        "Generated protected PDF is empty."
      );
    }

    return {
      blob: protectedBlob,
      redactionCount: Number(
        response.headers.get("X-Redaction-Count") ||
        uniqueRedactions.length
      ),
    };

  } catch (error) {
    console.error("Redaction Error:", error);

    throw new Error(
      error.message ||
      "Unable to connect to the PrivacyGuard backend."
    );
  }
}

// Download protected PDF.
export function downloadProtectedPDF(
  blob,
  originalFileName
) {
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error(
      "No protected PDF is available to download."
    );
  }

  const url = URL.createObjectURL(blob);

  const safeName = (originalFileName || "document")
    .replace(/\.pdf$/i, "")
    .replace(/[<>:"/\\|?*]/g, "_");

  const link = document.createElement("a");

  link.href = url;
  link.download = `${safeName}_protected.pdf`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
