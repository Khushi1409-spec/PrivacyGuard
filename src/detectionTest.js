
import {
  detectSensitiveData,
  getDetectionSummary,
} from "./services/detectionService";

const sampleText = `
Name: Khushi Kumari
Email: khushi@example.com
Phone: 9876543210
PAN: ABCDE1234F
Aadhaar: 1234 5678 9012
Website: https://example.com
`;

const results = detectSensitiveData(sampleText);

console.log("Detected Information:", results);
console.log("Detection Summary:", getDetectionSummary(results));
