
const CATEGORY_LABELS = {
  EMAIL: "Email Address",
  PHONE: "Phone Number",
  AADHAAR: "Aadhaar-like Identifier",
  PAN: "PAN-like Identifier",
  URL: "Website URL",
  ADDRESS: "Address",
  CUSTOM: "Custom Sensitive Information",
  OTHER: "Other Sensitive Information",
};

export function classifySensitiveData(detections = []) {
  if (!Array.isArray(detections)) {
    throw new Error("Detections must be an array.");
  }

  return detections.map((item, index) => {
    const type = String(
      item.type || item.category || "OTHER"
    ).toUpperCase();

    return {
      ...item,

      id: item.id || `CLASS-${index + 1}`,

      type,

      category: CATEGORY_LABELS[type]
        ? type
        : "OTHER",

      categoryLabel:
        CATEGORY_LABELS[type] ||
        CATEGORY_LABELS.OTHER,

      classificationStatus: "Classified",

      sensitivity:
        ["AADHAAR", "PAN", "PHONE", "EMAIL"].includes(type)
          ? "High"
          : "Moderate",
    };
  });
}

export function getClassificationSummary(classifiedItems = []) {
  const summary = {
    total: classifiedItems.length,
    high: 0,
    moderate: 0,
    low: 0,
    categories: {},
  };

  for (const item of classifiedItems) {
    const level = String(
      item.sensitivity || "Moderate"
    ).toLowerCase();

    if (level === "high") summary.high++;
    else if (level === "low") summary.low++;
    else summary.moderate++;

    const category = item.category || "OTHER";

    summary.categories[category] =
      (summary.categories[category] || 0) + 1;
  }

  return summary;
}
