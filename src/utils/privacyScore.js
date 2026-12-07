
const RISK_WEIGHTS = {
  EMAIL: 10,
  PHONE: 15,
  PAN: 25,
  AADHAAR: 30,
  URL: 3,
  CUSTOM: 15,
};

export function calculatePrivacyScore(detectedItems = []) {
  if (!Array.isArray(detectedItems)) {
    detectedItems = [];
  }

  // Calculate total privacy risk
  const totalRisk = detectedItems.reduce((total, item) => {
    return total + (RISK_WEIGHTS[item.type] || 0);
  }, 0);

  // Higher score means better privacy
  const score = Math.max(0, 100 - totalRisk);

  let riskLevel = "Low";
  let description =
    "Your document has relatively low detected privacy exposure.";

  if (score < 50) {
    riskLevel = "High";
    description =
      "Your document contains several or highly sensitive information items.";
  } else if (score < 80) {
    riskLevel = "Medium";
    description =
      "Your document contains some sensitive information that should be protected.";
  }

  return {
    score,
    riskLevel,
    description,
    totalDetected: detectedItems.length,
    totalRisk,
  };
}
