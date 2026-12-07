
export function generateAuditReport({
  fileName,
  totalPages,
  detections = [],
  redactionCount = 0,
  privacyScore = 0,
}) {
  const report = {
    application: "PrivacyGuard",
    reportType: "Document Privacy Audit",
    generatedAt: new Date().toISOString(),

    document: {
      fileName: fileName || "Unknown document",
      totalPages: totalPages || 0,
    },

    summary: {
      totalConfirmedDetections: detections.length,
      successfulRedactionAreas: redactionCount,
      privacyScore: privacyScore,
    },

    detections: detections.map((item) => ({
      detectionId: item.id,
      category: item.type,
      status: "Confirmed",
    })),

    privacy: {
      textExtraction: "Browser",
      sensitiveDataDetection: "Browser",
      sensitiveDataClassification: "Browser",
      originalPDFRedaction: "Local backend",
    },

    notes: [
      "Only confirmed detections are included in this report.",
      "Sensitive detected values are not included.",
      "Redaction area counts do not independently verify permanent removal.",
    ],
  };

  return report;
}

export function downloadAuditReport(report) {
  if (!report || typeof report !== "object") {
    throw new Error("Invalid audit report.");
  }

  const jsonContent = JSON.stringify(report, null, 2);

  const blob = new Blob(
    [jsonContent],
    { type: "application/json;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "PrivacyGuard_Audit_Report.json";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
