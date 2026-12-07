
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fs from "fs";

async function createSamplePDF() {
  const pdfDoc = await PDFDocument.create();

  const page = pdfDoc.addPage([595, 842]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const lines = [
    "PRIVACYGUARD - SAMPLE TEST DOCUMENT",
    "",
    "PERSONAL PROFILE",
    "Name: Alex Morgan (Fictional)",
    "Email: alex.morgan@example.com",
    "Phone: +91 98765 43210",
    "Alternate Phone: 9123456789",
    "Address: 42 Example Street, Sample City",
    "",
    "IDENTITY DETAILS",
    "PAN-like ID: ABCDE1234F",
    "Aadhaar-like Number: 1234 5678 9012",
    "Reference ID: REF-2026-00421",
    "",
    "FINANCIAL DETAILS",
    "Account Reference: 000123456789",
    "Opening Balance: Rs. 25,000",
    "Closing Balance: Rs. 31,450",
    "",
    "This document contains fictional test data.",
    "Use it to test PrivacyGuard detection and masking."
  ];

  let y = 790;

  for (let i = 0; i < lines.length; i++) {
    const isHeading =
      i === 0 || lines[i] === "PERSONAL PROFILE" ||
      lines[i] === "IDENTITY DETAILS" ||
      lines[i] === "FINANCIAL DETAILS";

    if (isHeading) {
      page.drawText(lines[i], {
        x: 50,
        y,
        size: i === 0 ? 16 : 12,
        font: boldFont,
        color: rgb(0.09, 0.24, 0.20)
      });
    } else {
      page.drawText(lines[i], {
        x: 50,
        y,
        size: 10,
        font,
        color: rgb(0.15, 0.15, 0.15)
      });
    }

    y -= 28;
  }

  const pdfBytes = await pdfDoc.save();

  fs.writeFileSync("sample.pdf", pdfBytes);

  console.log("Sample PDF created successfully!");
  console.log("Location: PrivacyGuard/sample.pdf");
  console.log("Size:", pdfBytes.length, "bytes");
}

createSamplePDF().catch(console.error);
