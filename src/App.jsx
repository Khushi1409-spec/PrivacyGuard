
import {
  generateAuditReport,
  downloadAuditReport,
} from "./services/auditService";

import {
  redactPDFWithBackend,
  downloadProtectedPDF,
} from "./services/redactionService";

import { useRef, useState } from "react";
import "./App.css";

import { extractPDFText } from "./services/pdfService";
import { getPDFTextPositions } from "./services/pdfPositionService";
import { mapDetectionsToPDFItems } from "./services/pdfRedactionMapping";

import {
  detectSensitiveData,
  getDetectionSummary,
} from "./services/detectionService";

import {
  maskSensitiveText,
  maskSensitiveValue,
} from "./services/maskingService";

import { calculatePrivacyScore } from "./utils/privacyScore";
import { generateProtectedPDF } from "./services/protectedPDFService";

import {
  decideExecution,
  generateDataMinimizationReport,
  createMinimizedRemotePayload,
} from "./services/executionDecisionService";

import {
  classifySensitiveData,
  getClassificationSummary,
} from "./services/classificationService";

import { sendForRemoteAnalysis } from "./services/remoteAnalysisService";

function App() {
  const [documentType, setDocumentType] = useState("resume");
  const [selectedFile, setSelectedFile] = useState(null);

  const [extractedText, setExtractedText] = useState("");
  const [maskedText, setMaskedText] = useState("");

  const [pageCount, setPageCount] = useState(0);
  const [detectedItems, setDetectedItems] = useState([]);
  const [detectionSummary, setDetectionSummary] = useState(null);
  const [classificationSummary, setClassificationSummary] = useState(null);

  const [reviewStatuses, setReviewStatuses] = useState({});

  const [customLabel, setCustomLabel] = useState("Name");
  const [customValue, setCustomValue] = useState("");
  const [customEntries, setCustomEntries] = useState([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
  const [isRedacting, setIsRedacting] = useState(false);
  const [isRemoteAnalyzing, setIsRemoteAnalyzing] = useState(false);

  const [isMasked, setIsMasked] = useState(false);
  const [previewMode, setPreviewMode] = useState("masked");

  const [error, setError] = useState("");
  const [mappingResults, setMappingResults] = useState([]);
  const [redactionMessage, setRedactionMessage] = useState("");

  const [lastRedactionCount, setLastRedactionCount] = useState(0);
  const [auditMessage, setAuditMessage] = useState("");

  const [isDragging, setIsDragging] = useState(false);

  // Execution transparency state
  const [executionLogs, setExecutionLogs] = useState([]);
  const [dataReportMessage, setDataReportMessage] = useState("");

  // Aggregate analysis state
  const [remoteAnalysisResult, setRemoteAnalysisResult] = useState(null);
  const [remoteAnalysisMessage, setRemoteAnalysisMessage] = useState("");

  const fileInputRef = useRef(null);

  // Detection status
  const confirmedItems = detectedItems.filter(
    (item) => reviewStatuses[item.id] === "confirmed"
  );

  const ignoredItems = detectedItems.filter(
    (item) => reviewStatuses[item.id] === "ignored"
  );

  const pendingItems = detectedItems.filter(
    (item) => !reviewStatuses[item.id]
  );

  const privacyReport = calculatePrivacyScore(confirmedItems);

  const riskColor =
    privacyReport.riskLevel === "Low"
      ? "#285b49"
      : privacyReport.riskLevel === "Medium"
      ? "#b7791f"
      : "#c0392b";

  // Mask custom information before displaying it.
  const maskCustomDisplay = (value) => {
    if (!value) return "";

    if (value.length <= 2) return "**";

    return (
      value[0] +
      "*".repeat(Math.min(value.length - 2, 20)) +
      value[value.length - 1]
    );
  };

  
  // Decide whether an operation may start.
  // User-triggered operations must be called from their explicit UI action.
  const checkExecutionPermission = (
    operation,
    { userInitiated = false } = {}
  ) => {
    const decision = decideExecution(operation);

    if (!decision.success) {
      throw new Error(decision.reason);
    }

    if (decision.requiresUserAction && !userInitiated) {
      throw new Error(
        "This operation requires an explicit action from the user."
      );
    }

    return decision;
  };

  // Record only after the approved operation has actually succeeded.
  const recordExecution = (operation, approvedDecision) => {
    if (!approvedDecision || !approvedDecision.success) {
      throw new Error("A valid execution decision is required.");
    }

    const completedOperation = {
      ...approvedDecision,
      status: "Completed",
      completedAt: new Date().toISOString(),
    };

    setExecutionLogs((previous) => [
      ...previous,
      completedOperation,
    ]);

    console.log(
      "PrivacyGuard execution completed:",
      completedOperation
    );

    return completedOperation;
  };


  // Reset results after review changes.
  const updateReviewStatus = (id, status) => {
    setReviewStatuses((previous) => ({
      ...previous,
      [id]: status,
    }));

    setMaskedText("");
    setIsMasked(false);
    setPreviewMode("original");
    setError("");
    setRedactionMessage("");
    setAuditMessage("");
    setLastRedactionCount(0);
  };

  // Add custom sensitive information.
  const addCustomInformation = () => {
    const value = customValue.trim();

    if (!value) {
      setError("Please enter information you want to protect.");
      return;
    }

    if (value.length < 2) {
      setError("Please enter at least 2 characters.");
      return;
    }

    const alreadyExists = customEntries.some(
      (item) => item.value.toLowerCase() === value.toLowerCase()
    );

    if (alreadyExists) {
      setError("This information has already been added.");
      return;
    }

    setCustomEntries((previous) => [
      ...previous,
      {
        id: Date.now() + Math.random(),
        label: customLabel,
        value,
      },
    ]);

    setCustomValue("");
    setError("");
  };

  const removeCustomInformation = (id) => {
    setCustomEntries((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  // Clear previous document results.
  const clearDocumentResults = () => {
    setExtractedText("");
    setMaskedText("");
    setPageCount(0);
    setDetectedItems([]);
    setDetectionSummary(null);
    setClassificationSummary(null);
    setReviewStatuses({});
    setMappingResults([]);
    setIsMasked(false);
    setPreviewMode("original");
    setLastRedactionCount(0);
    setRedactionMessage("");
    setAuditMessage("");
    setExecutionLogs([]);
    setDataReportMessage("");
    setRemoteAnalysisResult(null);
    setRemoteAnalysisMessage("");
    setIsRemoteAnalyzing(false);
  };

  // Select and validate PDF locally.
  const handleFile = (event) => {
    if (isAnalyzing || isRedacting) return;

    const file = event.target.files?.[0];

    if (!file) return;

    clearDocumentResults();
    setError("");

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setSelectedFile(null);
      setError("Please select a valid PDF file.");

      if (event.target) event.target.value = "";

      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setError("The selected PDF file is empty.");

      if (event.target) event.target.value = "";

      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setSelectedFile(null);
      setError("File size must be 10 MB or less.");

      if (event.target) event.target.value = "";

      return;
    }

    setSelectedFile(file);
  };

  // Open file picker.
  const openFilePicker = () => {
    if (isAnalyzing || isRedacting) return;

    fileInputRef.current?.click();
  };

  // Drag and drop.
  const handleDragOver = (event) => {
    event.preventDefault();

    if (!isAnalyzing && !isRedacting) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();

    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);

    if (isAnalyzing || isRedacting) return;

    const file = event.dataTransfer.files?.[0];

    if (!file) return;

    handleFile({
      target: {
        files: [file],
        value: "",
      },
    });
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} Bytes`;

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(2)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // Analyze PDF entirely in the browser.
  const startAnalysis = async () => {
    if (!selectedFile) {
      setError("Please upload a PDF first.");
      return;
    }

    try {
      setIsAnalyzing(true);

      setError("");
      setRedactionMessage("");
      setAuditMessage("");
      setDataReportMessage("");
      setRemoteAnalysisMessage("");
      setRemoteAnalysisResult(null);
      setLastRedactionCount(0);

      setExecutionLogs([]);

      setExtractedText("");
      setMaskedText("");
      setDetectedItems([]);
      setDetectionSummary(null);
      setClassificationSummary(null);
      setReviewStatuses({});
      setMappingResults([]);
      setPageCount(0);
      setIsMasked(false);
      setPreviewMode("original");

      // STEP 1: Decide and perform local PDF validation.
      const validationDecision =
        checkExecutionPermission("pdf_validation");

      const isValidPdf =
        selectedFile.type === "application/pdf" ||
        selectedFile.name.toLowerCase().endsWith(".pdf");

      if (!isValidPdf || selectedFile.size === 0 || selectedFile.size > 10 * 1024 * 1024) {
        throw new Error("The selected PDF failed local file validation.");
      }

      recordExecution("pdf_validation", validationDecision);

      // STEP 2: Decide before extracting PDF text in the browser.
      const extractionDecision =
        checkExecutionPermission("pdf_extraction");

      const result = await extractPDFText(selectedFile);

      const positionResults =
        await getPDFTextPositions(selectedFile);

      if (!result || typeof result.text !== "string") {
        throw new Error(
          "PDF text extraction failed. Please try another PDF."
        );
      }

      recordExecution("pdf_extraction", extractionDecision);

      setExtractedText(result.text);
      setPageCount(result.totalPages || 0);

      if (!result.text.trim()) {
        setError(
          "No selectable text was found. This PDF may be scanned or image-based. OCR is not supported yet."
        );

        return;
      }

      // STEP 3: Decide before detecting sensitive information locally.
      const detectionDecision =
        checkExecutionPermission("sensitive_detection");

      const detections = detectSensitiveData(
        result.text,
        customEntries
      );

      recordExecution("sensitive_detection", detectionDecision);

      // STEP 4: Decide before classifying detections locally.
      const classificationDecision =
        checkExecutionPermission("data_classification");

      const classifiedDetections =
        classifySensitiveData(detections);

      recordExecution("data_classification", classificationDecision);

      // STEP 5: Map detections to PDF positions.
      const newMappingResults = mapDetectionsToPDFItems(
        classifiedDetections,
        positionResults
      );

      setMappingResults(newMappingResults);
      setDetectedItems(classifiedDetections);

      // Detection summary.
      setDetectionSummary(
        getDetectionSummary(detections)
      );

      // Classification summary.
      setClassificationSummary(
        getClassificationSummary(classifiedDetections)
      );

      // IMPORTANT:
      // Aggregate analysis is NOT automatically called here.
      // It requires a separate user click.

      console.log("PrivacyGuard analysis completed.");
      console.log("Total pages:", result.totalPages);
      console.log("Detections:", detections.length);
      console.log("Classified detections:", classifiedDetections);
      console.log("Mapped detections:", newMappingResults.length);

    } catch (err) {
      console.error("Document analysis error:", err);

      setError(
        err.message || "Unable to analyze this document."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Run aggregate analysis only after explicit user action.
  const handleRemoteAggregateAnalysis = async () => {
    if (!selectedFile || detectedItems.length === 0) {
      setRemoteAnalysisMessage(
        "Please analyze a PDF before aggregate analysis."
      );

      return;
    }

    try {
      // This handler is invoked by the user's explicit button click.
      const executionDecision = checkExecutionPermission(
        "remote_aggregate_analysis",
        { userInitiated: true }
      );

      setIsRemoteAnalyzing(true);
      setRemoteAnalysisMessage(
        "Sending minimized statistics to the local analysis backend..."
      );

      setRemoteAnalysisResult(null);

      const payload = createMinimizedRemotePayload({
        detections: detectedItems,
        totalPages: pageCount,
        fileSizeBytes: selectedFile.size,
        privacyScore: privacyReport.score,
      });

      const result = await sendForRemoteAnalysis(payload);

      // Record only after the backend responds successfully.
      recordExecution("remote_aggregate_analysis", executionDecision);

      setRemoteAnalysisResult(result);

      setRemoteAnalysisMessage(
        "Aggregate analysis completed. Only approved document statistics were sent to the local backend."
      );

    } catch (err) {
      console.error("Aggregate analysis error:", err);

      setRemoteAnalysisResult(null);

      setRemoteAnalysisMessage(
        err.message || "Aggregate analysis failed."
      );

    } finally {
      setIsRemoteAnalyzing(false);
    }
  };

  // Mask confirmed information.
  const handleMaskData = () => {
    if (!extractedText) {
      setError("Please analyze a document first.");
      return;
    }

    if (confirmedItems.length === 0) {
      setError(
        "Please confirm at least one detection before masking."
      );

      return;
    }

    try {
      const executionDecision =
        checkExecutionPermission("data_masking");

      const result = maskSensitiveText(
        extractedText,
        confirmedItems
      );

      if (result === extractedText) {
        setError(
          "Masking could not change the text. Please check your confirmed detections."
        );

        return;
      }

      recordExecution("data_masking", executionDecision);

      setMaskedText(result);
      setIsMasked(true);
      setPreviewMode("masked");

      setError("");
      setRedactionMessage("");
      setAuditMessage("");
      setLastRedactionCount(0);

    } catch (err) {
      console.error("Masking error:", err);

      setError(
        err.message || "Unable to mask the sensitive information."
      );
    }
  };

  // Download masked text.
  const downloadMaskedDocument = () => {
    if (!maskedText || !isMasked) {
      setError("Please mask the document before downloading.");
      return;
    }

    try {
      const blob = new Blob(
        [maskedText],
        { type: "text/plain;charset=utf-8" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const originalName = selectedFile?.name
        ? selectedFile.name.replace(/\.pdf$/i, "")
        : "document";

      link.href = url;
      link.download = `${originalName}_protected.txt`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      setError("");

    } catch (err) {
      console.error("Download error:", err);

      setError("Unable to download the protected text.");
    }
  };

  // Download generated PDF from masked text.
  const handleDownloadProtectedPDF = async () => {
    if (!maskedText || !isMasked) {
      setError("Please mask the document before downloading.");
      return;
    }

    try {
      setIsDownloadingPDF(true);
      setError("");

      const originalName = selectedFile?.name
        ? selectedFile.name.replace(/\.pdf$/i, "")
        : "PrivacyGuard-document";

      await generateProtectedPDF(maskedText, originalName);

    } catch (err) {
      console.error("Protected PDF generation failed:", err);

      setError(
        err.message ||
        "Unable to generate the protected PDF. Please try again."
      );

    } finally {
      setIsDownloadingPDF(false);
    }
  };

  
// Actual original PDF redaction.
const handleSecureRedaction = async () => {
  if (!selectedFile) {
    setRedactionMessage("Please select a PDF first.");
    return;
  }

  if (confirmedItems.length === 0) {
    setRedactionMessage(
      "Please confirm at least one detection before redaction."
    );
    return;
  }

  const confirmedIds = new Set(
    confirmedItems.map((item) => item.id)
  );

  const confirmedMappings = mappingResults.filter(
    (mapping) => confirmedIds.has(mapping.detectionId)
  );

  if (confirmedMappings.length === 0) {
    setRedactionMessage(
      "No PDF coordinates were found for your confirmed detections."
    );
    return;
  }

  let executionDecision;

  try {
    // User explicitly requested original PDF redaction.
    executionDecision = checkExecutionPermission(
      "original_pdf_redaction",
      { userInitiated: true }
    );

    setIsRedacting(true);
    setRedactionMessage("Applying PDF redactions...");
    setAuditMessage("");

    // Send the original PDF and selected coordinates
    // to the local backend only for this user-requested action.
    const result = await redactPDFWithBackend(
      selectedFile,
      confirmedMappings
    );

    // Verify the backend returned a usable PDF.
    if (!result || !(result.blob instanceof Blob)) {
      throw new Error(
        "The backend did not return a valid protected PDF."
      );
    }

    // Trigger download after receiving a valid PDF.
    downloadProtectedPDF(
      result.blob,
      selectedFile.name
    );

    // Record execution only after successful response.
    recordExecution(
      "original_pdf_redaction",
      executionDecision
    );

    setLastRedactionCount(result.redactionCount);

    setRedactionMessage(
      `Redaction completed. ${result.redactionCount} redaction areas were processed.`
    );

  } catch (err) {
    console.error("Secure PDF redaction failed:", err);

    setRedactionMessage(
      err.message || "Unable to redact the PDF."
    );

    setLastRedactionCount(0);

  } finally {
    setIsRedacting(false);
  }
};

  // Download audit report.
  const handleDownloadAuditReport = () => {
    try {
      if (!selectedFile || detectedItems.length === 0) {
        setAuditMessage(
          "Please analyze a document before generating an audit report."
        );

        return;
      }

      const executionDecision =
        checkExecutionPermission("audit_generation");

      const report = generateAuditReport({
        fileName: selectedFile.name,
        totalPages: pageCount,
        detections: confirmedItems,
        redactionCount: lastRedactionCount,
        privacyScore: privacyReport.score,
      });

      downloadAuditReport(report);

      recordExecution("audit_generation", executionDecision);

      setAuditMessage(
        "Audit report generated and downloaded successfully."
      );

    } catch (err) {
      console.error("Audit report generation failed:", err);

      setAuditMessage(
        err.message || "Unable to generate the audit report."
      );
    }
  };

  // Download data minimization report.
  const handleDownloadDataMinimizationReport = () => {
    try {
      if (executionLogs.length === 0) {
        setDataReportMessage(
          "No completed execution operations are available."
        );

        return;
      }

      const report = generateDataMinimizationReport(
        executionLogs
      );

      const blob = new Blob(
        [JSON.stringify(report, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        "PrivacyGuard_Data_Minimization_Report.json";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      setDataReportMessage(
        "Data minimization report downloaded successfully."
      );

    } catch (err) {
      console.error("Data minimization report error:", err);

      setDataReportMessage(
        err.message || "Unable to generate the data report."
      );
    }
  };

  // Reset entire application document state.
  const resetDocument = () => {
    if (isAnalyzing || isRedacting || isDownloadingPDF) return;

    setSelectedFile(null);

    clearDocumentResults();

    setCustomEntries([]);
    setCustomValue("");
    setCustomLabel("Name");

    setIsDragging(false);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const currentPreview =
    previewMode === "masked" && isMasked
      ? maskedText
      : extractedText;

  // Dashboard calculations.
  const localOperations = executionLogs.filter(
    (item) => item.location === "Browser"
  );

  const backendOperations = executionLogs.filter(
    (item) => item.location === "Backend"
  );

  const rawPDFTransmissions = executionLogs.filter(
    (item) => item.transmitsRawPDF === true
  );

  return (
    <div className="app">

      <div className="background-glow glow-one"></div>
      <div className="background-glow glow-two"></div>

      <div className="particle particle-one"></div>
      <div className="particle particle-two"></div>
      <div className="particle particle-three"></div>
      <div className="particle particle-four"></div>

      <nav className="navbar">

        <a href="#home" className="brand">
          <div className="brand-icon">
            <i className="fa-solid fa-shield-halved"></i>
          </div>

          <span>
            Privacy<span className="brand-highlight">Guard</span>
          </span>
        </a>

        <div className="nav-links">
          <a href="#how-it-works">How it works</a>
          <a href="#features">Features</a>
          <a href="#privacy">Our approach</a>
        </div>

        <a href="#upload" className="nav-button">
          Get started <i className="fa-solid fa-arrow-right"></i>
        </a>

      </nav>

      <main id="home">

        {/* HERO */}

        <section className="hero">

          <div className="hero-content">

            <div className="eyebrow">
              <span className="status-dot"></span>
              YOUR DOCUMENTS. YOUR CONTROL.
            </div>

            <h1>
              Your documents
              <br />
              deserve <span>privacy.</span>
            </h1>

            <p className="hero-description">
              Understand what your documents reveal. Detect sensitive
              information, protect personal details, and stay in control
              of what you share.
            </p>

            <div className="hero-actions">

              <a href="#upload" className="primary-button">
                Protect a document
                <i className="fa-solid fa-arrow-up-right-from-square"></i>
              </a>

              <a href="#how-it-works" className="secondary-button">
                Explore how it works
              </a>

            </div>

            <div className="trust-note">
              <i className="fa-solid fa-lock"></i>
              Browser-first analysis with local backend processing.
            </div>

          </div>

          <div className="hero-visual">

            <div className="visual-orbit orbit-one"></div>
            <div className="visual-orbit orbit-two"></div>

            <div className="document-card">

              <div className="document-top">

                <div className="document-icon">
                  <i className="fa-solid fa-file-pdf"></i>
                </div>

                <span className="document-label">
                  DOCUMENT PREVIEW
                </span>

                <i className="fa-solid fa-ellipsis"></i>

              </div>

              <div className="document-lines">
                <div className="line line-title"></div>
                <div className="line line-short"></div>
                <div className="line"></div>
                <div className="line line-medium"></div>
                <div className="line line-heading"></div>
                <div className="line"></div>
                <div className="line line-short"></div>
              </div>

              <div className="privacy-overlay">

                <i className="fa-solid fa-shield-halved"></i>

                <div>
                  <strong>Privacy protection</strong>
                  <span>Personal details can be masked</span>
                </div>

              </div>

            </div>

            <div className="floating-tag tag-top">
              <i className="fa-solid fa-fingerprint"></i>
              Sensitive data detection
            </div>

            <div className="floating-tag tag-bottom">
              <i className="fa-solid fa-eye-slash"></i>
              Data masking
            </div>

          </div>

        </section>

        {/* UPLOAD */}

        <section className="upload-section" id="upload">

          <div className="section-heading">
            <span className="section-kicker">GET STARTED</span>
            <h2>Give your document a privacy check.</h2>
            <p>Choose a document type and upload a PDF to begin.</p>
          </div>

          <div className="upload-card">

            <div className="document-options">

              <button
                type="button"
                className={`document-option ${
                  documentType === "resume" ? "active" : ""
                }`}
                onClick={() => setDocumentType("resume")}
              >
                <i className="fa-solid fa-file-lines"></i>

                <span>
                  <strong>Resume</strong>
                  <small>CVs and professional profiles</small>
                </span>

                {documentType === "resume" && (
                  <i className="fa-solid fa-circle-check option-check"></i>
                )}

              </button>

              <button
                type="button"
                className={`document-option ${
                  documentType === "general" ? "active" : ""
                }`}
                onClick={() => setDocumentType("general")}
              >
                <i className="fa-solid fa-folder-open"></i>

                <span>
                  <strong>Other document</strong>
                  <small>Reports and personal PDFs</small>
                </span>

                {documentType === "general" && (
                  <i className="fa-solid fa-circle-check option-check"></i>
                )}

              </button>

            </div>

            {/* CUSTOM INFORMATION */}

            <div
              style={{
                margin: "24px 0",
                padding: "24px",
                background: "#f5f0e6",
                border: "1px solid #e0e3d8",
                borderRadius: "14px",
              }}
            >

              <span
                style={{
                  color: "#66876c",
                  fontSize: "12px",
                  fontWeight: "700",
                  letterSpacing: "1.4px",
                }}
              >
                PERSONALIZED PROTECTION
              </span>

              <h3 style={{ color: "#173d32", margin: "10px 0" }}>
                Add your own sensitive information
              </h3>

              <p
                style={{
                  color: "#829087",
                  fontSize: "14px",
                  lineHeight: 1.6,
                }}
              >
                Enter names, addresses or other details you want
                PrivacyGuard to find and mask in your document.
              </p>

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginTop: "18px",
                }}
              >

                <select
                  value={customLabel}
                  onChange={(event) => setCustomLabel(event.target.value)}
                  style={{
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e0e3d8",
                    background: "#fffdf7",
                    color: "#173d32",
                    minWidth: "130px",
                  }}
                >
                  <option value="Name">Name</option>
                  <option value="Address">Address</option>
                  <option value="Custom Information">Other</option>
                </select>

                <input
                  type="text"
                  value={customValue}
                  onChange={(event) => setCustomValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      addCustomInformation();
                    }
                  }}
                  placeholder="Enter information to protect"
                  style={{
                    flex: "1",
                    minWidth: "180px",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e0e3d8",
                    background: "#fffdf7",
                    color: "#173d32",
                  }}
                />

                <button
                  type="button"
                  className="browse-button"
                  onClick={addCustomInformation}
                  disabled={isAnalyzing || isRedacting}
                >
                  <i className="fa-solid fa-plus"></i> Add
                </button>

              </div>

              {customEntries.length > 0 && (

                <div style={{ marginTop: "18px" }}>

                  <strong
                    style={{
                      color: "#173d32",
                      fontSize: "13px",
                    }}
                  >
                    Information to protect ({customEntries.length})
                  </strong>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginTop: "12px",
                    }}
                  >

                    {customEntries.map((item) => (

                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "9px 12px",
                          background: "#fffdf7",
                          border: "1px solid #e0e3d8",
                          borderRadius: "8px",
                          color: "#173d32",
                          fontSize: "13px",
                        }}
                      >

                        <span>
                          <strong>{item.label}:</strong>{" "}
                          {maskCustomDisplay(item.value)}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeCustomInformation(item.id)}
                          aria-label={`Remove ${item.label}`}
                          disabled={isAnalyzing || isRedacting}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "#c0392b",
                            cursor: "pointer",
                          }}
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>

                      </div>

                    ))}

                  </div>

                </div>

              )}

              <p
                style={{
                  fontSize: "11px",
                  color: "#829087",
                  marginTop: "14px",
                  lineHeight: 1.5,
                }}
              >
                Your entered values are used for matching in this browser.
                They are not separately sent to the backend by this feature.
              </p>

            </div>

            {/* FILE UPLOAD */}

            <div
              className={`drop-zone ${isDragging ? "dragging" : ""}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFile}
                disabled={isAnalyzing || isRedacting}
                hidden
              />

              <div className="upload-icon">
                <i className="fa-solid fa-cloud-arrow-up"></i>
              </div>

              <h3>
                {selectedFile
                  ? selectedFile.name
                  : "Drag and drop your PDF here"}
              </h3>

              <p>
                {selectedFile
                  ? `${formatFileSize(selectedFile.size)} · Your file is selected and ready.`
                  : "Or choose a file from your device to get started."}
              </p>

              <button
                type="button"
                className="browse-button"
                onClick={openFilePicker}
                disabled={isAnalyzing || isRedacting}
              >
                {selectedFile ? "Choose another file" : "Browse files"}
              </button>

              <span className="file-note">
                PDF files only · Maximum 10 MB
              </span>

            </div>

            <div className="upload-footer">

              <div className="local-note">
                <i className="fa-solid fa-lock"></i>

                <span>
                  Text extraction, detection, classification and masking
                  run in your browser. Aggregate analysis and original PDF
                  redaction use your local backend only when you request them.
                </span>
              </div>

              <button
                type="button"
                className="analyze-button"
                onClick={startAnalysis}
                disabled={!selectedFile || isAnalyzing || isRedacting}
              >
                {isAnalyzing ? (
                  <>
                    Analyzing...
                    <i className="fa-solid fa-spinner fa-spin"></i>
                  </>
                ) : (
                  <>
                    Analyze document
                    <i className="fa-solid fa-arrow-right"></i>
                  </>
                )}
              </button>

            </div>

          </div>

        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="error-message" role="alert">
            <i className="fa-solid fa-circle-exclamation"></i>
            {error}
          </div>
        )}

        {/* RESULTS */}

        {extractedText && (

          <section className="result-section">

            <div className="section-heading">
              <span className="section-kicker">ANALYSIS COMPLETE</span>
              <h2>Your document privacy report</h2>
              <p>
                Review and protect the sensitive information found in
                your document.
              </p>
            </div>

            <div className="result-card">

              {/* DOCUMENT HEADER */}

              <div className="result-header">

                <div>
                  <h3>
                    <i className="fa-solid fa-file-pdf"></i>
                    {selectedFile?.name}
                  </h3>

                  <p>
                    {pageCount} page(s) ·{" "}
                    {formatFileSize(selectedFile?.size || 0)}
                  </p>
                </div>

                <span className="result-status">
                  <i className="fa-solid fa-circle-check"></i>
                  Analysis complete
                </span>

              </div>

              {/* DETECTION SUMMARY */}

              <div className="detection-dashboard">

                <div className="detection-total">
                  <span>Total detections</span>
                  <strong>{detectionSummary?.total ?? 0}</strong>
                </div>

                <div className="detection-count">
                  <span>Email addresses</span>
                  <strong>{detectionSummary?.email ?? 0}</strong>
                </div>

                <div className="detection-count">
                  <span>Phone numbers</span>
                  <strong>{detectionSummary?.phone ?? 0}</strong>
                </div>

                <div className="detection-count">
                  <span>PAN-like numbers</span>
                  <strong>{detectionSummary?.pan ?? 0}</strong>
                </div>

                <div className="detection-count">
                  <span>Aadhaar-like numbers</span>
                  <strong>{detectionSummary?.aadhaar ?? 0}</strong>
                </div>

                <div className="detection-count">
                  <span>Website URLs</span>
                  <strong>{detectionSummary?.url ?? 0}</strong>
                </div>

                <div className="detection-count">
                  <span>Custom information</span>
                  <strong>{detectionSummary?.custom ?? 0}</strong>
                </div>

              </div>

              {/* EXECUTION TRANSPARENCY DASHBOARD */}

              <div
                style={{
                  marginTop: "24px",
                  padding: "24px",
                  background: "#f5f0e6",
                  border: "1px solid #e0e3d8",
                  borderRadius: "14px",
                }}
              >

                <span
                  style={{
                    color: "#66876c",
                    fontSize: "12px",
                    fontWeight: "700",
                    letterSpacing: "1.4px",
                  }}
                >
                  PRIVACY INTELLIGENCE
                </span>

                <h3 style={{ color: "#173d32", margin: "10px 0" }}>
                  <i className="fa-solid fa-route"></i>{" "}
                  Execution Transparency
                </h3>

                <p
                  style={{
                    color: "#829087",
                    fontSize: "13px",
                    lineHeight: 1.6,
                  }}
                >
                  See where each completed processing operation takes place
                  and whether the original PDF was transmitted.
                </p>

                {/* CLASSIFICATION SUMMARY */}

                {classificationSummary && (
                  <div
                    style={{
                      marginTop: "18px",
                      padding: "18px",
                      background: "#fffdf7",
                      border: "1px solid #e0e3d8",
                      borderRadius: "10px",
                    }}
                  >

                    <strong style={{ color: "#173d32" }}>
                      <i className="fa-solid fa-tags"></i>{" "}
                      Data Classification Summary
                    </strong>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(120px, 1fr))",
                        gap: "12px",
                        marginTop: "14px",
                      }}
                    >

                      <div>
                        <span style={{ color: "#829087", fontSize: "12px" }}>
                          Total classified
                        </span>
                        <strong
                          style={{
                            display: "block",
                            color: "#173d32",
                            fontSize: "24px",
                          }}
                        >
                          {classificationSummary.total}
                        </strong>
                      </div>

                      <div>
                        <span style={{ color: "#829087", fontSize: "12px" }}>
                          High sensitivity
                        </span>
                        <strong
                          style={{
                            display: "block",
                            color: "#c0392b",
                            fontSize: "24px",
                          }}
                        >
                          {classificationSummary.high}
                        </strong>
                      </div>

                      <div>
                        <span style={{ color: "#829087", fontSize: "12px" }}>
                          Moderate sensitivity
                        </span>
                        <strong
                          style={{
                            display: "block",
                            color: "#946318",
                            fontSize: "24px",
                          }}
                        >
                          {classificationSummary.moderate}
                        </strong>
                      </div>

                    </div>

                    <p
                      style={{
                        color: "#829087",
                        fontSize: "11px",
                        marginBottom: 0,
                        lineHeight: 1.5,
                      }}
                    >
                      Classification is performed locally in the browser.
                    </p>

                  </div>
                )}

                {/* MANUAL AGGREGATE ANALYSIS */}

                <div
                  style={{
                    marginTop: "18px",
                    padding: "18px",
                    background: "#fffdf7",
                    border: "1px solid #e0e3d8",
                    borderRadius: "10px",
                  }}
                >

                  <strong style={{ color: "#173d32" }}>
                    <i className="fa-solid fa-chart-pie"></i>{" "}
                    Aggregate Analysis (Local Backend)
                  </strong>

                  <p
                    style={{
                      color: "#829087",
                      fontSize: "12px",
                      lineHeight: 1.6,
                    }}
                  >
                    Send only approved document statistics and category
                    counts to the local analysis backend. The original
                    PDF text and detected sensitive values are excluded.
                  </p>

                  <button
                    type="button"
                    className="analyze-button"
                    onClick={handleRemoteAggregateAnalysis}
                    disabled={
                      isRemoteAnalyzing ||
                      detectedItems.length === 0
                    }
                  >
                    {isRemoteAnalyzing ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin"></i>
                        Analyzing aggregates...
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-chart-column"></i>
                        Run Aggregate Analysis
                      </>
                    )}
                  </button>

                  {remoteAnalysisMessage && (
                    <p
                      role="status"
                      style={{
                        marginTop: "12px",
                        color: remoteAnalysisResult ? "#285b49" : "#946318",
                        fontSize: "12px",
                        lineHeight: 1.6,
                      }}
                    >
                      {remoteAnalysisMessage}
                    </p>
                  )}

                  {remoteAnalysisResult && (
                    <div
                      style={{
                        marginTop: "12px",
                        padding: "12px",
                        background: "#f5f0e6",
                        borderRadius: "8px",
                      }}
                    >
                      <strong style={{ color: "#173d32", fontSize: "13px" }}>
                        Analysis result
                      </strong>

                      <pre
                        style={{
                          whiteSpace: "pre-wrap",
                          overflowWrap: "anywhere",
                          fontSize: "11px",
                          color: "#52665a",
                          marginBottom: 0,
                        }}
                      >
                        {JSON.stringify(remoteAnalysisResult, null, 2)}
                      </pre>
                    </div>
                  )}

                  <span
                    style={{
                      display: "block",
                      marginTop: "10px",
                      color: "#829087",
                      fontSize: "11px",
                    }}
                  >
                    Processing location: 127.0.0.1 local backend.
                    This is not cloud processing.
                  </span>

                </div>

                {/* EXECUTION COUNTS */}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(145px, 1fr))",
                    gap: "12px",
                    marginTop: "20px",
                  }}
                >

                  <div className="detection-count">
                    <span>Browser operations</span>
                    <strong>{localOperations.length}</strong>
                  </div>

                  <div className="detection-count">
                    <span>Backend operations</span>
                    <strong>{backendOperations.length}</strong>
                  </div>

                  <div className="detection-count">
                    <span>PDF transmissions</span>
                    <strong>{rawPDFTransmissions.length}</strong>
                  </div>

                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    marginTop: "24px",
                    marginBottom: "12px",
                  }}
                >

                  <h4 style={{ color: "#173d32", margin: 0 }}>
                    Completed execution history
                  </h4>

                  <span
                    style={{
                      fontSize: "11px",
                      color: "#285b49",
                      fontWeight: "700",
                    }}
                  >
                    {executionLogs.length} operation(s)
                  </span>

                </div>

                {executionLogs.length === 0 ? (

                  <p style={{ color: "#829087", fontSize: "13px" }}>
                    No completed operations recorded yet.
                  </p>

                ) : (

                  executionLogs.map((item, index) => (

                    <div
                      key={`${item.operation}-${index}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "12px",
                        padding: "14px",
                        marginTop: "10px",
                        background: "#fffdf7",
                        border: "1px solid #e0e3d8",
                        borderRadius: "9px",
                      }}
                    >

                      <div style={{ flex: "1", minWidth: "180px" }}>

                        <strong
                          style={{
                            color: "#173d32",
                            fontSize: "13px",
                          }}
                        >
                          {item.label}
                        </strong>

                        <p
                          style={{
                            color: "#829087",
                            fontSize: "11px",
                            lineHeight: 1.5,
                            margin: "5px 0",
                          }}
                        >
                          {item.reason}
                        </p>

                        <span
                          style={{
                            color: "#829087",
                            fontSize: "10px",
                          }}
                        >
                          Data: {item.transmittedData}
                        </span>

                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >

                        <span
                          style={{
                            padding: "7px 10px",
                            borderRadius: "20px",
                            background:
                              item.location === "Browser"
                                ? "#dce8d9"
                                : "#f5e8ce",
                            color:
                              item.location === "Browser"
                                ? "#285b49"
                                : "#946318",
                            fontSize: "11px",
                            fontWeight: "700",
                          }}
                        >
                          {item.location}
                          {item.backendType ? ` (${item.backendType})` : ""}
                        </span>

                        <span
                          style={{
                            color: "#285b49",
                            fontSize: "11px",
                            fontWeight: "700",
                          }}
                        >
                          <i className="fa-solid fa-circle-check"></i>{" "}
                          {item.status}
                        </span>

                      </div>

                    </div>

                  ))

                )}

                <div
                  style={{
                    marginTop: "20px",
                    padding: "15px",
                    background: "#fffdf7",
                    border: "1px solid #e0e3d8",
                    borderRadius: "9px",
                  }}
                >

                  <strong
                    style={{
                      color: "#173d32",
                      fontSize: "13px",
                    }}
                  >
                    Data minimization summary
                  </strong>

                  <p
                    style={{
                      color: "#52665a",
                      fontSize: "12px",
                      lineHeight: 1.7,
                      margin: "8px 0 0",
                    }}
                  >
                    PDF text extraction, sensitive-data detection,
                    classification and masking run in the browser.
                    Aggregate statistics are sent to the local backend
                    only when requested. The original PDF and selected
                    coordinates are sent to the local backend only when
                    original PDF redaction is explicitly requested.
                  </p>

                </div>

                <button
                  type="button"
                  className="analyze-button"
                  style={{ marginTop: "18px" }}
                  onClick={handleDownloadDataMinimizationReport}
                  disabled={executionLogs.length === 0}
                >
                  <i className="fa-solid fa-file-arrow-down"></i>
                  Download Data Minimization Report
                </button>

                {dataReportMessage && (
                  <p
                    role="status"
                    style={{
                      marginTop: "12px",
                      color: "#285b49",
                      fontSize: "12px",
                    }}
                  >
                    <i className="fa-solid fa-circle-check"></i>{" "}
                    {dataReportMessage}
                  </p>
                )}

              </div>

              {/* MANUAL REVIEW */}

              <div
                style={{
                  marginTop: "24px",
                  padding: "20px",
                  background: "#f5f0e6",
                  border: "1px solid #e0e3d8",
                  borderRadius: "14px",
                }}
              >

                <h3 style={{ color: "#173d32", marginBottom: "14px" }}>
                  <i className="fa-solid fa-clipboard-check"></i>{" "}
                  Manual review progress
                </h3>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >

                  <span
                    style={{
                      padding: "9px 13px",
                      borderRadius: "8px",
                      background: "#dce8d9",
                      color: "#285b49",
                      fontSize: "12px",
                      fontWeight: "700",
                    }}
                  >
                    Confirmed: {confirmedItems.length}
                  </span>

                  <span
                    style={{
                      padding: "9px 13px",
                      borderRadius: "8px",
                      background: "#f5e8ce",
                      color: "#946318",
                      fontSize: "12px",
                      fontWeight: "700",
                    }}
                  >
                    Pending: {pendingItems.length}
                  </span>

                  <span
                    style={{
                      padding: "9px 13px",
                      borderRadius: "8px",
                      background: "#f4dddd",
                      color: "#a33b36",
                      fontSize: "12px",
                      fontWeight: "700",
                    }}
                  >
                    Ignored: {ignoredItems.length}
                  </span>

                </div>

                <p
                  style={{
                    color: "#829087",
                    fontSize: "12px",
                    lineHeight: 1.6,
                    marginTop: "12px",
                    marginBottom: 0,
                  }}
                >
                  Review each result below. Only confirmed detections
                  are included in the masking operation and privacy score.
                </p>

              </div>

              {/* PRIVACY SCORE */}

              <div
                style={{
                  marginTop: "28px",
                  marginBottom: "28px",
                  padding: "26px",
                  background: "#f5f0e6",
                  border: "1px solid #e0e3d8",
                  borderRadius: "16px",
                }}
              >

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "16px",
                    marginBottom: "22px",
                  }}
                >

                  <div>

                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: "700",
                        letterSpacing: "1.5px",
                        color: "#66876c",
                      }}
                    >
                      PRIVACY INTELLIGENCE
                    </span>

                    <h3
                      style={{
                        color: "#173d32",
                        fontSize: "22px",
                        margin: "8px 0",
                      }}
                    >
                      Privacy Risk Score
                    </h3>

                    <p
                      style={{
                        color: "#829087",
                        fontSize: "14px",
                        margin: 0,
                      }}
                    >
                      Based on user-confirmed sensitive information
                    </p>

                  </div>

                  <div
                    style={{
                      padding: "9px 16px",
                      borderRadius: "30px",
                      background: "#fffdf7",
                      border: `1px solid ${riskColor}`,
                      color: riskColor,
                      fontSize: "13px",
                      fontWeight: "700",
                    }}
                  >
                    <i className="fa-solid fa-circle"></i>{" "}
                    {privacyReport.riskLevel} Risk
                  </div>

                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "28px",
                  }}
                >

                  <div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: "6px",
                      }}
                    >

                      <strong
                        style={{
                          fontSize: "54px",
                          lineHeight: 1,
                          color: riskColor,
                        }}
                      >
                        {privacyReport.score}
                      </strong>

                      <span
                        style={{
                          fontSize: "18px",
                          color: "#829087",
                        }}
                      >
                        /100
                      </span>

                    </div>

                    <span
                      style={{
                        display: "block",
                        color: "#829087",
                        fontSize: "12px",
                        marginTop: "8px",
                      }}
                    >
                      Privacy score
                    </span>

                  </div>

                  <div style={{ flex: "1", minWidth: "180px" }}>

                    <div
                      style={{
                        height: "12px",
                        width: "100%",
                        background: "#dce8d9",
                        borderRadius: "20px",
                        overflow: "hidden",
                      }}
                    >

                      <div
                        style={{
                          height: "100%",
                          width: `${privacyReport.score}%`,
                          background: riskColor,
                          borderRadius: "20px",
                          transition: "width 0.7s ease",
                        }}
                      ></div>

                    </div>

                    <p
                      style={{
                        color: "#52665a",
                        fontSize: "14px",
                        lineHeight: 1.6,
                        marginTop: "13px",
                      }}
                    >
                      {privacyReport.description}
                    </p>

                  </div>

                </div>

                <p
                  style={{
                    fontSize: "11px",
                    color: "#829087",
                    lineHeight: 1.6,
                    margin: "16px 0 0",
                  }}
                >
                  This is an experimental, rule-based estimate based on
                  confirmed detections. It is not a formal security assessment.
                </p>

              </div>

              {/* DETECTION LIST */}

              <div className="detected-list">

                <h3>
                  <i className="fa-solid fa-shield-halved"></i>
                  Review detected information
                </h3>

                <p
                  style={{
                    color: "#829087",
                    fontSize: "13px",
                    lineHeight: 1.6,
                    marginBottom: "18px",
                  }}
                >
                  Check each detection carefully. Confirm information
                  that should be protected, or ignore incorrect detections.
                </p>

                {detectedItems.length > 0 ? (

                  detectedItems.map((item) => {

                    const status =
                      reviewStatuses[item.id] || "pending";

                    return (

                      <div
                        className="detected-item"
                        key={item.id}
                        style={{
                          flexWrap: "wrap",
                          gap: "12px",
                          padding: "16px",
                          marginBottom: "12px",
                          borderRadius: "12px",
                          border:
                            status === "confirmed"
                              ? "1px solid #66876c"
                              : status === "ignored"
                              ? "1px solid #d9a4a0"
                              : "1px solid #e0e3d8",
                          background:
                            status === "confirmed"
                              ? "#f0f6ee"
                              : status === "ignored"
                              ? "#fbf0ef"
                              : "#fffdf7",
                        }}
                      >

                        <div
                          style={{
                            flex: "1",
                            minWidth: "150px",
                          }}
                        >

                          <strong>{item.label}</strong>

                          <span
                            style={{
                              display: "block",
                              fontSize: "11px",
                              marginTop: "4px",
                              color: "#829087",
                            }}
                          >
                            {item.categoryLabel || item.type} ·{" "}
                            {item.sensitivity || "Unclassified"} Sensitivity
                          </span>

                        </div>

                        <code style={{ wordBreak: "break-all" }}>
                          {maskSensitiveValue(item.value, item.type)}
                        </code>

                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: "700",
                            color:
                              status === "confirmed"
                                ? "#285b49"
                                : status === "ignored"
                                ? "#c0392b"
                                : "#946318",
                          }}
                        >
                          {status === "confirmed"
                            ? "Confirmed"
                            : status === "ignored"
                            ? "Ignored"
                            : "Needs review"}
                        </span>

                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                            flexWrap: "wrap",
                          }}
                        >

                          <button
                            type="button"
                            onClick={() =>
                              updateReviewStatus(item.id, "confirmed")
                            }
                            style={{
                              padding: "8px 11px",
                              border: "none",
                              borderRadius: "7px",
                              background:
                                status === "confirmed"
                                  ? "#173d32"
                                  : "#dce8d9",
                              color:
                                status === "confirmed"
                                  ? "#ffffff"
                                  : "#285b49",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: "700",
                            }}
                          >
                            <i className="fa-solid fa-check"></i> Confirm
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateReviewStatus(item.id, "ignored")
                            }
                            style={{
                              padding: "8px 11px",
                              border: "1px solid #e0e3d8",
                              borderRadius: "7px",
                              background:
                                status === "ignored"
                                  ? "#c0392b"
                                  : "#fffdf7",
                              color:
                                status === "ignored"
                                  ? "#ffffff"
                                  : "#a33b36",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: "700",
                            }}
                          >
                            <i className="fa-solid fa-xmark"></i> Ignore
                          </button>

                        </div>

                      </div>

                    );

                  })

                ) : (

                  <p className="no-detections">
                    No information matching the current detection
                    rules was found.
                  </p>

                )}

              </div>

              {/* MASK ACTION */}

              <div className="mask-action">

                <div>
                  <h3>Protect your information</h3>

                  <p>
                    Only your confirmed sensitive information will be
                    included in the masked preview.
                  </p>
                </div>

                <button
                  type="button"
                  className="analyze-button"
                  onClick={handleMaskData}
                  disabled={
                    confirmedItems.length === 0 ||
                    isMasked ||
                    isRedacting
                  }
                >
                  {isMasked ? (
                    <>
                      <i className="fa-solid fa-check"></i>
                      Data masked
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-eye-slash"></i>
                      Mask Sensitive Data
                    </>
                  )}
                </button>

              </div>

              {/* PREVIEW */}

              <div className="preview-section">

                <div className="preview-heading">

                  <div>
                    <h3>Document preview</h3>

                    <p>
                      {isMasked
                        ? "Switch between the original text and masked preview."
                        : "Confirm detections and create a masked version of your document."}
                    </p>
                  </div>

                  {isMasked && (
                    <span className="result-status">
                      <i className="fa-solid fa-shield-halved"></i>
                      Masking applied
                    </span>
                  )}

                </div>

                <div className="preview-tabs">

                  <button
                    type="button"
                    className={
                      previewMode === "masked"
                        ? "preview-tab active"
                        : "preview-tab"
                    }
                    onClick={() => setPreviewMode("masked")}
                  >
                    <i className="fa-solid fa-eye-slash"></i>
                    Masked preview
                  </button>

                  <button
                    type="button"
                    className={
                      previewMode === "original"
                        ? "preview-tab active"
                        : "preview-tab"
                    }
                    onClick={() => setPreviewMode("original")}
                  >
                    <i className="fa-solid fa-file-lines"></i>
                    Original text
                  </button>

                </div>

                <pre className="extracted-text">
                  {currentPreview}
                </pre>

                {previewMode === "original" && (
                  <p className="original-warning">
                    <i className="fa-solid fa-triangle-exclamation"></i>
                    Original text may contain unmasked personal information.
                  </p>
                )}

                {isMasked && (

                  <div>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "12px",
                        marginTop: "18px",
                      }}
                    >

                      <button
                        type="button"
                        className="analyze-button"
                        onClick={downloadMaskedDocument}
                      >
                        <i className="fa-solid fa-file-lines"></i>
                        Download Protected Text
                      </button>

                      <button
                        type="button"
                        className="analyze-button"
                        onClick={handleDownloadProtectedPDF}
                        disabled={isDownloadingPDF}
                      >
                        {isDownloadingPDF ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin"></i>
                            Generating PDF...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-file-pdf"></i>
                            Download Masked-Text PDF
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        className="analyze-button"
                        onClick={handleSecureRedaction}
                        disabled={
                          isRedacting ||
                          confirmedItems.length === 0 ||
                          mappingResults.length === 0
                        }
                      >
                        {isRedacting ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin"></i>
                            Redacting Original PDF...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-shield-halved"></i>
                            Download Redacted Original PDF
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        className="analyze-button"
                        onClick={handleDownloadAuditReport}
                      >
                        <i className="fa-solid fa-file-circle-check"></i>
                        Download Audit Report
                      </button>

                    </div>

                    {redactionMessage && (
                      <p
                        role="status"
                        style={{
                          marginTop: "14px",
                          color: "#285b49",
                          fontSize: "13px",
                          lineHeight: 1.6,
                        }}
                      >
                        {redactionMessage}
                      </p>
                    )}

                    {auditMessage && (
                      <p
                        role="status"
                        style={{
                          marginTop: "10px",
                          color: "#285b49",
                          fontSize: "13px",
                          lineHeight: 1.6,
                        }}
                      >
                        <i className="fa-solid fa-circle-check"></i>{" "}
                        {auditMessage}
                      </p>
                    )}

                    <p
                      style={{
                        marginTop: "10px",
                        fontSize: "11px",
                        color: "#829087",
                        lineHeight: 1.5,
                      }}
                    >
                      The audit report contains detection categories and
                      processing counts, not the detected sensitive values.
                      Its redaction count reflects the last successful
                      backend redaction operation. This count does not
                      independently prove that every sensitive value
                      was removed.
                    </p>

                  </div>

                )}

              </div>

              <button
                type="button"
                className="browse-button"
                onClick={resetDocument}
                disabled={
                  isAnalyzing ||
                  isRedacting ||
                  isDownloadingPDF
                }
              >
                Clear document
              </button>

            </div>

          </section>

        )}

        {/* FEATURES */}

        <section className="features-section" id="features">

          <div className="section-heading">
            <span className="section-kicker">
              WHAT PRIVACYGUARD DOES
            </span>

            <h2>More awareness. More control.</h2>

            <p>
              Three essential steps towards safer document sharing.
            </p>
          </div>

          <div className="feature-grid">

            <article className="feature-card">

              <div className="feature-icon">
                <i className="fa-solid fa-magnifying-glass"></i>
              </div>

              <span className="feature-number">01 / DETECT</span>

              <h3>Find sensitive details</h3>

              <p>
                Identify personal information such as email addresses,
                phone numbers and user-provided sensitive details.
              </p>

            </article>

            <article className="feature-card">

              <div className="feature-icon">
                <i className="fa-solid fa-eye-slash"></i>
              </div>

              <span className="feature-number">02 / PROTECT</span>

              <h3>Mask what matters</h3>

              <p>
                Review detected information and prepare a masked
                text version before sharing.
              </p>

            </article>

            <article className="feature-card">

              <div className="feature-icon">
                <i className="fa-solid fa-route"></i>
              </div>

              <span className="feature-number">03 / CONTROL</span>

              <h3>Understand data flow</h3>

              <p>
                See what information is processed in your browser
                and what is transmitted to your local backend.
              </p>

            </article>

          </div>

        </section>

        {/* PRIVACY BANNER */}

        <section className="privacy-banner" id="privacy">

          <div className="banner-icon">
            <i className="fa-solid fa-shield-heart"></i>
          </div>

          <div>

            <span className="section-kicker">
              BUILT AROUND PRIVACY
            </span>

            <h2>
              Your personal information should not travel unnecessarily.
            </h2>

            <p>
              PrivacyGuard is designed around browser-first processing,
              data minimization and user consent. Aggregate statistics
              are sent to the local backend only when requested. The
              original PDF is transmitted to the local backend only when
              the user requests original PDF redaction.
            </p>

          </div>

        </section>

      </main>

      {/* FOOTER */}

      <footer className="footer" id="how-it-works">

        <a href="#home" className="brand footer-brand">

          <div className="brand-icon">
            <i className="fa-solid fa-shield-halved"></i>
          </div>

          <span>
            Privacy<span className="brand-highlight">Guard</span>
          </span>

        </a>

        <p>
          Privacy should be a choice, not a compromise.
        </p>

        <span className="copyright">
          © 2026 PrivacyGuard · Hackathon Project
        </span>

      </footer>

    </div>
  );
}

export default App;
