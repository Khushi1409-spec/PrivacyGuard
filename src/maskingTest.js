
import {
  maskSensitiveValue,
  maskSensitiveText,
} from "./services/maskingService";

const sampleText = `
Email: khushi@example.com
Phone: 9876543210
PAN: ABCDE1234F
Aadhaar: 1234 5678 9012
`;

const detectedItems = [
  {
    type: "EMAIL",
    start: sampleText.indexOf("khushi@example.com"),
    end: sampleText.indexOf("khushi@example.com") +
      "khushi@example.com".length,
  },
  {
    type: "PHONE",
    start: sampleText.indexOf("9876543210"),
    end: sampleText.indexOf("9876543210") + 10,
  },
  {
    type: "PAN",
    start: sampleText.indexOf("ABCDE1234F"),
    end: sampleText.indexOf("ABCDE1234F") + 10,
  },
  {
    type: "AADHAAR",
    start: sampleText.indexOf("1234 5678 9012"),
    end: sampleText.indexOf("1234 5678 9012") + 14,
  },
];

const maskedText = maskSensitiveText(
  sampleText,
  detectedItems
);

console.log("Original text:", sampleText);
console.log("Masked text:", maskedText);
