
/**
 * PrivacyGuard - Sensitive Data Masking Service
 *
 * Creates a masked copy of extracted document text.
 * The original extracted text is never modified.
 */

// Mask individual detected values
export function maskSensitiveValue(value, type) {
  if (!value) return value;

  switch (type) {
    case "EMAIL": {
      const [username, domain] = value.split("@");

      if (!username || !domain) return "[MASKED EMAIL]";

      return `${username.charAt(0)}${"*".repeat(
        Math.max(username.length - 1, 1)
      )}@${domain}`;
    }

   
case "PHONE": {
  const digits = value.replace(/\D/g, "");

  if (digits.length < 4) return "****";

  let digitCount = 0;
  const totalDigits = digits.length;

  return value.replace(/\d/g, (digit) => {
    digitCount++;

    return digitCount <= totalDigits - 4 ? "*" : digit;
  });
}


    case "PAN":
      return "XXXXX" + value.slice(5, 9) + "X";

    case "AADHAAR": {
      const digits = value.replace(/\D/g, "");

      if (digits.length !== 12) return "[MASKED NUMBER]";

      return value.replace(/\d/g, (digit, index) => {
        const remainingDigits = value
          .slice(index)
          .replace(/\D/g, "").length;

        return remainingDigits <= 4 ? digit : "X";
      });
    }

    case "URL":
      return "[MASKED URL]";
    
    case "CUSTOM":
      return "*".repeat(value.length);  

    default:
      return "[MASKED]";
  }
}

/**
 * Mask all detected sensitive information in document text.
 *
 * @param {string} text - Original extracted text
 * @param {Array} detectedItems - Detection results
 * @returns {string} Masked document text
 */
export function maskSensitiveText(text, detectedItems = []) {
  if (!text || typeof text !== "string") {
    return "";
  }

  if (!Array.isArray(detectedItems) || detectedItems.length === 0) {
    return text;
  }

  // Work on a separate copy of the text.
  let maskedText = text;

  // Process from right to left so earlier indexes remain valid.
  const sortedItems = [...detectedItems].sort(
    (a, b) => b.start - a.start
  );

  let previousStart = text.length;

  sortedItems.forEach((item) => {
    const { start, end, type } = item;

    // Validate detection positions.
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > text.length ||
      start >= end ||
      end > previousStart
    ) {
      return;
    }

    const originalValue = text.slice(start, end);

    // Replace only the detected section.
    const maskedValue = maskSensitiveValue(
      originalValue,
      type
    );

    maskedText =
      maskedText.slice(0, start) +
      maskedValue +
      maskedText.slice(end);

    previousStart = start;
  });

  return maskedText;
}
