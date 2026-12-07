
const OPERATION_POLICIES = {
  pdf_validation: {
    label: "PDF validation",
    location: "Browser",
    reason: "Basic file checks are performed locally in the browser.",
    transmitsRawPDF: false,
    transmittedData: "None",
  },

  pdf_validation_backend: {
    label: "PDF validation",
    location: "Backend",
    backendType: "Local",
    reason: "The original PDF is sent to the local backend for validation.",
    transmitsRawPDF: true,
    transmittedData: "Original PDF",
    requiresUserAction: true,
  },

  pdf_extraction: {
    label: "PDF text extraction",
    location: "Browser",
    reason: "Document text is extracted locally.",
    transmitsRawPDF: false,
    transmittedData: "None",
  },

  sensitive_detection: {
    label: "Sensitive-data detection",
    location: "Browser",
    reason: "Sensitive information is detected locally.",
    transmitsRawPDF: false,
    transmittedData: "None",
  },

  data_classification: {
    label: "Sensitive-data classification",
    location: "Browser",
    reason: "Detected information is classified locally.",
    transmitsRawPDF: false,
    transmittedData: "None",
  },

  data_masking: {
    label: "Sensitive-data masking",
    location: "Browser",
    reason: "Masking is performed locally.",
    transmitsRawPDF: false,
    transmittedData: "None",
  },

  original_pdf_redaction: {
    label: "Original PDF redaction",
    location: "Backend",
    backendType: "Local",
    reason:
      "The original PDF and selected redaction coordinates are sent to the local backend for PyMuPDF redaction.",
    transmitsRawPDF: true,
    transmittedData: "Original PDF and selected coordinates",
    requiresUserAction: true,
  },

  remote_aggregate_analysis: {
    label: "Aggregate statistics analysis",
    location: "Backend",
    backendType: "Local",
    reason:
      "Only approved aggregate statistics are sent to the local analysis endpoint. No original PDF or detected values are included.",
    transmitsRawPDF: false,
    transmittedData: "Approved aggregate statistics only",
    requiresUserAction: true,
  },

  audit_generation: {
    label: "Audit report generation",
    location: "Browser",
    reason: "The audit report is generated locally.",
    transmitsRawPDF: false,
    transmittedData: "None",
  },
};


// Decide where an operation should execute.
export function decideExecution(operation) {
  const policy = OPERATION_POLICIES[operation];

  if (!policy) {
    return {
      success: false,
      operation,
      location: "Blocked",
      decision: "Blocked",
      reason: "Unknown operation. Execution was not allowed.",
      transmitsRawPDF: false,
      transmittedData: "None",
      timestamp: new Date().toISOString(),
    };
  }

  return {
    success: true,
    operation,
    ...policy,
    decision: policy.requiresUserAction
      ? "Requires explicit user action"
      : "Automatically selected",
    timestamp: new Date().toISOString(),
  };
}


// Create an execution plan for all available operations.
export function createExecutionPlan() {
  return Object.keys(OPERATION_POLICIES).map((operation) =>
    decideExecution(operation)
  );
}


// Create a minimized payload for aggregate analysis.
// Never include document text, file contents, or detected values.
export function createMinimizedRemotePayload({
  detections = [],
  totalPages = 0,
  fileSizeBytes = 0,
  privacyScore = 0,
} = {}) {
  if (!Array.isArray(detections)) {
    throw new Error("Detections must be an array.");
  }

  const allowedCategories = [
    "EMAIL",
    "PHONE",
    "AADHAAR",
    "PAN",
    "URL",
    "ADDRESS",
    "CUSTOM",
    "OTHER",
  ];

  const categoryCounts = {};

  for (const detection of detections) {
    const category = String(
      detection?.type || detection?.category || "OTHER"
    ).toUpperCase();

    if (!allowedCategories.includes(category)) {
      continue;
    }

    categoryCounts[category] =
      (categoryCounts[category] || 0) + 1;
  }

  const safePages = Number(totalPages);
  const safeFileSize = Number(fileSizeBytes);
  const safeScore = Number(privacyScore);

  return {
    application: "PrivacyGuard",
    dataType: "AggregatedDocumentStatistics",

    totalPages:
      Number.isSafeInteger(safePages) && safePages >= 0
        ? safePages
        : 0,

    fileSizeBytes:
      Number.isSafeInteger(safeFileSize) && safeFileSize >= 0
        ? safeFileSize
        : 0,

    privacyScore:
      Number.isFinite(safeScore)
        ? Math.max(0, Math.min(100, safeScore))
        : 0,

    categoryCounts,

    totalDetections: Object.values(categoryCounts).reduce(
      (total, count) => total + count,
      0
    ),

    generatedAt: new Date().toISOString(),
  };
}


// Validate the minimized payload before transmission.
export function validateMinimizedRemotePayload(payload) {
  const allowedKeys = [
    "application",
    "dataType",
    "totalPages",
    "fileSizeBytes",
    "privacyScore",
    "categoryCounts",
    "totalDetections",
    "generatedAt",
  ];

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return false;
  }

  if (Object.keys(payload).some((key) => !allowedKeys.includes(key))) {
    return false;
  }

  if (
    payload.application !== "PrivacyGuard" ||
    payload.dataType !== "AggregatedDocumentStatistics"
  ) {
    return false;
  }

  if (
    !Number.isSafeInteger(payload.totalPages) ||
    payload.totalPages < 0 ||
    !Number.isSafeInteger(payload.fileSizeBytes) ||
    payload.fileSizeBytes < 0 ||
    !Number.isFinite(payload.privacyScore) ||
    payload.privacyScore < 0 ||
    payload.privacyScore > 100 ||
    !Number.isSafeInteger(payload.totalDetections) ||
    payload.totalDetections < 0
  ) {
    return false;
  }

  if (
    !payload.categoryCounts ||
    typeof payload.categoryCounts !== "object" ||
    Array.isArray(payload.categoryCounts)
  ) {
    return false;
  }

  const allowedCategories = [
    "EMAIL",
    "PHONE",
    "AADHAAR",
    "PAN",
    "URL",
    "ADDRESS",
    "CUSTOM",
    "OTHER",
  ];

  let countTotal = 0;

  for (const [category, count] of Object.entries(payload.categoryCounts)) {
    if (
      !allowedCategories.includes(category) ||
      !Number.isSafeInteger(count) ||
      count <= 0
    ) {
      return false;
    }

    countTotal += count;
  }

  if (countTotal !== payload.totalDetections) {
    return false;
  }

  if (
    typeof payload.generatedAt !== "string" ||
    Number.isNaN(Date.parse(payload.generatedAt))
  ) {
    return false;
  }

  return true;
}


// Generate a data minimization and execution report.
export function generateDataMinimizationReport(executionLogs = []) {
  if (!Array.isArray(executionLogs)) {
    throw new Error("Execution logs must be an array.");
  }

  const browserOperations = executionLogs.filter(
    (item) => item.location === "Browser"
  );

  const localBackendOperations = executionLogs.filter(
    (item) =>
      item.location === "Backend" &&
      item.backendType === "Local"
  );

  const remoteOperations = executionLogs.filter(
    (item) =>
      item.location === "Remote" ||
      (item.location === "Backend" && item.backendType === "Remote")
  );

  // All original PDF transmissions.
  const rawPDFTransmissions = executionLogs.filter(
    (item) => item.transmitsRawPDF === true
  );

  // Original PDF transmissions to the local backend.
  const localRawPDFTransmissions = executionLogs.filter(
    (item) =>
      item.transmitsRawPDF === true &&
      item.location === "Backend" &&
      item.backendType === "Local"
  );

  // Original PDF transmissions to remote servers.
  const remoteRawPDFTransmissions = executionLogs.filter(
    (item) =>
      item.transmitsRawPDF === true &&
      (
        item.location === "Remote" ||
        (item.location === "Backend" && item.backendType === "Remote")
      )
  );

  return {
    application: "PrivacyGuard",

    reportType: "Data Minimization and Execution Report",

    generatedAt: new Date().toISOString(),

    summary: {
      totalOperations: executionLogs.length,

      browserOperations: browserOperations.length,

      localBackendOperations: localBackendOperations.length,

      remoteOperations: remoteOperations.length,

      originalPDFTransmissions: rawPDFTransmissions.length,

      localOriginalPDFTransmissions:
        localRawPDFTransmissions.length,

      remoteRawPDFTransmissions:
        remoteRawPDFTransmissions.length,
    },

    dataMinimization: {
      originalPDFSentToRemote:
        remoteRawPDFTransmissions.length > 0,

      originalPDFSentToLocalBackend:
        localRawPDFTransmissions.length > 0,

      sensitiveValuesSentSeparately: false,

      remoteDataPolicy:
        "Only allowlisted aggregate statistics may be sent to an external analysis service.",

      localRedactionNote:
        "The local PyMuPDF redaction operation receives the original PDF and selected coordinates only when explicitly initiated by the user.",

      explanation:
        "PDF extraction, detection, classification, masking and audit generation run in the browser. The current aggregate analysis endpoint is hosted locally. Original PDF transmission to a backend is counted separately and is not treated as remote transmission.",
    },

    executionDetails: executionLogs.map((item) => ({
      operation:
        item.label || item.operation || "Unknown operation",

      location: item.location || "Unknown",

      backendType: item.backendType || null,

      decision: item.decision || "Unknown",

      status: item.status || "Unknown",

      reason: item.reason || "",

      transmittedData:
        item.transmittedData || "Unknown",

      rawPDFTransmitted:
        item.transmitsRawPDF === true,

      timestamp: item.timestamp || null,

      completedAt: item.completedAt || null,
    })),
  };
}
