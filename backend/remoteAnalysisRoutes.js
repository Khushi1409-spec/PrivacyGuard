
import express from "express";

const router = express.Router();

const ALLOWED_KEYS = [
  "application",
  "dataType",
  "totalPages",
  "fileSizeBytes",
  "privacyScore",
  "categoryCounts",
  "totalDetections",
  "generatedAt",
];

const ALLOWED_CATEGORIES = [
  "EMAIL",
  "PHONE",
  "AADHAAR",
  "PAN",
  "URL",
  "ADDRESS",
  "CUSTOM",
  "OTHER",
];

const HIGH_RISK_CATEGORIES = [
  "AADHAAR",
  "PAN",
  "PHONE",
  "EMAIL",
];

router.post("/", (req, res) => {
  try {
    const payload = req.body;

    // 1. Validate request body.
    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body.",
      });
    }

    // 2. Reject unknown fields.
    const receivedKeys = Object.keys(payload);

    if (
      receivedKeys.length !== ALLOWED_KEYS.length ||
      receivedKeys.some((key) => !ALLOWED_KEYS.includes(key))
    ) {
      return res.status(400).json({
        success: false,
        message: "Request contains unapproved fields.",
      });
    }

    // 3. Validate application and request type.
    const {
      application,
      dataType,
      totalPages,
      fileSizeBytes,
      privacyScore,
      categoryCounts,
      totalDetections,
      generatedAt,
    } = payload;

    if (
      application !== "PrivacyGuard" ||
      dataType !== "AggregatedDocumentStatistics"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid analysis request.",
      });
    }

    // 4. Validate numeric values.
    if (
      !Number.isSafeInteger(totalPages) ||
      totalPages < 0 ||
      !Number.isSafeInteger(fileSizeBytes) ||
      fileSizeBytes < 0 ||
      !Number.isFinite(privacyScore) ||
      privacyScore < 0 ||
      privacyScore > 100 ||
      !Number.isSafeInteger(totalDetections) ||
      totalDetections < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid aggregate statistics.",
      });
    }

    // 5. Validate timestamp.
    if (
      typeof generatedAt !== "string" ||
      Number.isNaN(Date.parse(generatedAt))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid report timestamp.",
      });
    }

    // 6. Validate category summary.
    if (
      !categoryCounts ||
      typeof categoryCounts !== "object" ||
      Array.isArray(categoryCounts)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category summary.",
      });
    }

    const categoryEntries = Object.entries(categoryCounts);

    if (categoryEntries.length > ALLOWED_CATEGORIES.length) {
      return res.status(400).json({
        success: false,
        message: "Too many categories supplied.",
      });
    }

    const categories = {};

    for (const [category, count] of categoryEntries) {
      if (
        !ALLOWED_CATEGORIES.includes(category) ||
        !Number.isSafeInteger(count) ||
        count <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid category data.",
        });
      }

      categories[category] = count;
    }

    // 7. Verify total detection count.
    const calculatedTotal = Object.values(categories).reduce(
      (sum, count) => sum + count,
      0
    );

    if (
      !Number.isSafeInteger(calculatedTotal) ||
      calculatedTotal !== totalDetections
    ) {
      return res.status(400).json({
        success: false,
        message: "Detection count does not match category totals.",
      });
    }

    // 8. Perform aggregate privacy risk analysis.
    const highRiskCount = HIGH_RISK_CATEGORIES.reduce(
      (sum, category) => sum + (categories[category] || 0),
      0
    );

    const riskLevel =
      highRiskCount >= 5
        ? "High"
        : highRiskCount >= 2
        ? "Moderate"
        : "Low";

    // 9. Return aggregate results only.
    return res.status(200).json({
      success: true,
      analysisType: "Aggregate Privacy Risk Analysis",

      receivedData: {
        totalPages,
        fileSizeBytes,
        totalDetections,
        categoryCounts: categories,
      },

      analysis: {
        highRiskDetections: highRiskCount,
        riskLevel,
        submittedPrivacyScore: privacyScore,
        recommendation:
          highRiskCount > 0
            ? "Review and redact confirmed sensitive information."
            : "No high-risk categories were reported.",
      },

      privacy: {
        originalPDFReceived: false,
        rawSensitiveValuesReceived: false,
        coordinatesReceived: false,
        processingType: "Aggregate statistics only",
      },

      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Aggregate analysis error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to complete aggregate analysis.",
    });
  }
});

export default router;
