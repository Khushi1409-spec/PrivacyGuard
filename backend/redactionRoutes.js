
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import os from "os";
import crypto from "crypto";
import { spawn } from "child_process";
import { fileURLToPath } from "url";

import { validatePDF } from "./utils/pdfValidation.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (
      path.extname(file.originalname).toLowerCase() === ".pdf" &&
      ["application/pdf", "application/octet-stream"].includes(file.mimetype)
    ) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed."));
    }
  },
});

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const pythonScript = path.join(currentDirectory, "redact_pdf.py");

function runPython(inputPath, outputPath, redactions) {
  return new Promise((resolve, reject) => {
    const pythonCommand = process.env.PYTHON_PATH || "python";

    const child = spawn(pythonCommand, [
      pythonScript,
      inputPath,
      outputPath,
    ]);

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("error", (error) => {
      reject(
        new Error(
          `Unable to start Python. Check Python installation. ${error.message}`
        )
      );
    });

    child.on("close", (code) => {
      if (code !== 0) {
        return reject(
          new Error(stderr || stdout || "PDF redaction failed.")
        );
      }

      try {
        const result = JSON.parse(stdout);

        if (!result.success) {
          return reject(new Error(result.message));
        }

        resolve(result);
      } catch {
        reject(new Error("Invalid response from Python redaction script."));
      }
    });

    child.stdin.on("error", (error) => {
      reject(error);
    });

    child.stdin.end(JSON.stringify(redactions));
  });
}

// POST /api/redact
router.post(
  "/redact",
  upload.single("pdf"),
  async (req, res, next) => {
    let tempDirectory;

    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please upload a PDF file.",
        });
      }

      await validatePDF(req.file.buffer);

      let redactions;

      try {
        redactions = JSON.parse(req.body.redactions || "[]");
      } catch {
        return res.status(400).json({
          success: false,
          message: "Invalid redaction coordinates.",
        });
      }

      if (!Array.isArray(redactions) || redactions.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No redaction coordinates were provided.",
        });
      }

      if (redactions.length > 1000) {
        return res.status(400).json({
          success: false,
          message: "Too many redaction areas.",
        });
      }

      for (const item of redactions) {
        const valid =
          item &&
          Number.isInteger(item.pageNumber) &&
          ["x", "y", "width", "height"].every(
            (key) =>
              Number.isFinite(Number(item[key]))
          ) &&
          Number(item.width) > 0 &&
          Number(item.height) > 0;

        if (!valid) {
          return res.status(400).json({
            success: false,
            message: "One or more redaction coordinates are invalid.",
          });
        }
      }

      tempDirectory = await fs.mkdtemp(
        path.join(os.tmpdir(), "privacyguard-")
      );

      const inputPath = path.join(tempDirectory, "original.pdf");
      const outputPath = path.join(tempDirectory, "protected.pdf");

      await fs.writeFile(inputPath, req.file.buffer);

      const result = await runPython(
        inputPath,
        outputPath,
        redactions
      );

      const protectedPDF = await fs.readFile(outputPath);

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="PrivacyGuard_Protected.pdf"'
      );
      res.setHeader("X-Redaction-Count", String(result.redactionCount));

      return res.send(protectedPDF);
    } catch (error) {
      next(error);
    } finally {
      if (tempDirectory) {
        await fs.rm(tempDirectory, {
          recursive: true,
          force: true,
        }).catch((cleanupError) => {
          console.error("Temporary file cleanup failed:", cleanupError);
        });
      }
    }
  }
);

export default router;
