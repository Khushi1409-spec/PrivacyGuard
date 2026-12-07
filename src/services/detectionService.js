
// PrivacyGuard - Improved Sensitive Information Detection

// Convert phone number into digits only and remove country code.
function normalizeDigits(value) {
  let digits = value.replace(/\D/g, "");

  if (digits.startsWith("0091") && digits.length === 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = digits.slice(1);
  }

  return digits;
}

// Validate Indian mobile-number format.
function isValidIndianPhone(value) {
  return /^[6-9]\d{9}$/.test(normalizeDigits(value));
}

// Get the text on the same line as the candidate.
function getNearbyText(text, start, end) {
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const nextNewLine = text.indexOf("\n", end);
  const lineEnd = nextNewLine === -1 ? text.length : nextNewLine;

  return text.slice(lineStart, lineEnd);
}

// Check whether the candidate has a phone-related label.
function hasPhoneLabel(context) {
  return /\b(mobile|phone|telephone|contact|whatsapp|call|cell)\b/i.test(
    context
  );
}

// Reject a number when an ID-related label is immediately before it.
function hasNonPhoneLabel(text, start) {
  const precedingText = text.slice(Math.max(0, start - 50), start);

  return /\b(patient\s*(?:id|no|number)?|registration\s*(?:id|no|number)?|reg\s*(?:id|no|number)?|report\s*(?:id|no|number)?|reference\s*(?:id|no|number)?|ref\s*(?:id|no|number)?|invoice\s*(?:no|number)?|bill\s*(?:no|number)?|serial\s*(?:no|number)?|case\s*(?:id|no|number)?|uhid|opd\s*(?:no|number)?|ipd\s*(?:no|number)?|dob|date\s*of\s*birth|pin\s*code|postal\s*code)\s*[:#-]?\s*$/i.test(
    precedingText
  );
}

export function detectSensitiveData(text, customValues = []) {
  if (!text || typeof text !== "string") {
    return [];
  }

  const patterns = [
    {
      type: "EMAIL",
      label: "Email Address",
      regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    },
    {
      type: "PHONE",
      label: "Phone Number",

      // Supports:
      // 9876543210
      // 98765 43210
      // 98765-43210
      // +91 98765 43210
      // 0091-9876543210
      // (98765) 43210
      // 09876543210
      //
      // Decimal points are not accepted as separators.

      regex:
        /(^|[^\dA-Za-z.])((?:(?:\+?91|0091)[\s()-]*)?(?:0[\s()-]*)?[6-9](?:[\s()-]*\d){9})(?![\dA-Za-z.])/gm,
    },
    {
      type: "PAN",
      label: "PAN-like Number",
      regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    },
    {
      type: "AADHAAR",
      label: "Aadhaar-like Number",
      regex:
        /(?<!\d)\d{4}(?:[\s-]+\d{4}){2}(?!\d)|(?<!\d)\d{12}(?!\d)/g,
    },
    {
      type: "URL",
      label: "Website URL",
      regex: /\b(?:https?:\/\/|www\.)[^\s]+/gi,
    },
  ];

  const detectedItems = [];

  // Detect standard sensitive information.
  patterns.forEach((pattern) => {
    for (const match of text.matchAll(pattern.regex)) {
      let value;
      let start;

      if (pattern.type === "PHONE") {
        // Group 1 contains the character before the number.
        // Group 2 contains the actual candidate number.
        value = match[2];
        start = match.index + match[1].length;

        // Validate Indian mobile-number format.
        if (!isValidIndianPhone(value)) {
          continue;
        }

        // Reject IDs and similar values.
        if (hasNonPhoneLabel(text, start)) {
          continue;
        }
      } else {
        value = match[0];
        start = match.index;
      }

      const end = start + value.length;

      let confidence = "High";

      if (pattern.type === "PHONE") {
        const context = getNearbyText(text, start, end);

        confidence = hasPhoneLabel(context)
          ? "High"
          : "Needs Review";
      }

      detectedItems.push({
        id: `${pattern.type}-${start}`,
        type: pattern.type,
        label: pattern.label,
        value,
        start,
        end,
        confidence,
      });
    }
  });

  // Detect custom user-provided sensitive information.
  if (Array.isArray(customValues)) {
    customValues.forEach((item, index) => {
      const value =
        typeof item === "string"
          ? item.trim()
          : item.value?.trim();

      const label =
        typeof item === "string"
          ? "Custom Sensitive Information"
          : item.label?.trim() || "Custom Sensitive Information";

      if (!value || value.length < 2) {
        return;
      }

      let searchFrom = 0;

      while (searchFrom < text.length) {
        const start = text
          .toLowerCase()
          .indexOf(value.toLowerCase(), searchFrom);

        if (start === -1) {
          break;
        }

        detectedItems.push({
          id: `CUSTOM-${index}-${start}`,
          type: "CUSTOM",
          label,
          value: text.slice(start, start + value.length),
          start,
          end: start + value.length,
          confidence: "User supplied",
        });

        searchFrom = start + value.length;
      }
    });
  }

  // Sort by position and prefer longer matches.
  detectedItems.sort((a, b) => {
    if (a.start !== b.start) {
      return a.start - b.start;
    }

    return b.end - a.end;
  });

  // Remove overlapping detections.
  const filteredItems = [];
  let lastEnd = -1;

  detectedItems.forEach((item) => {
    if (item.start >= lastEnd) {
      filteredItems.push(item);
      lastEnd = item.end;
    }
  });

  return filteredItems;
}

// Generate detection summary.
export function getDetectionSummary(detectedItems = []) {
  if (!Array.isArray(detectedItems)) {
    detectedItems = [];
  }

  return {
    total: detectedItems.length,
    email: detectedItems.filter(
      (item) => item.type === "EMAIL"
    ).length,
    phone: detectedItems.filter(
      (item) => item.type === "PHONE"
    ).length,
    pan: detectedItems.filter(
      (item) => item.type === "PAN"
    ).length,
    aadhaar: detectedItems.filter(
      (item) => item.type === "AADHAAR"
    ).length,
    url: detectedItems.filter(
      (item) => item.type === "URL"
    ).length,
    custom: detectedItems.filter(
      (item) => item.type === "CUSTOM"
    ).length,
    needsReview: detectedItems.filter(
      (item) => item.confidence === "Needs Review"
    ).length,
  };
}
