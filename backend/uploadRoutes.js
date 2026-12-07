
import express from "express";
import multer from "multer";
import path from "path";

import { validatePDF } from "./utils/pdfValidation.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const allowedMimeTypes = [
      "application/pdf",
      "application/octet-stream",
    ];

    if (
      extension === ".pdf" &&
      allowedMimeTypes.includes(file.mimetype)
    ) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed."));
    }
  },
});

router.post("/upload", upload.single("pdf"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a PDF file.",
      });
    }

    const validation = await validatePDF(req.file.buffer);

    return res.status(200).json({
      success: true,
      message: "PDF uploaded and validated successfully!",
      file: {
        originalName: req.file.originalname,
        size: validation.fileSize,
        pageCount: validation.pageCount,
        storage: "Temporary memory",
        validated: true,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
