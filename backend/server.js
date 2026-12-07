
import express from "express";
import cors from "cors";

import uploadRoutes from "./uploadRoutes.js";
import redactionRoutes from "./redactionRoutes.js";
import remoteAnalysisRoutes from "./remoteAnalysisRoutes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Allow the local Vite frontend.
app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type"],
  })
);

// JSON payload limit for aggregate analysis.
app.use(express.json({ limit: "1mb" }));

// Backend health check.
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PrivacyGuard Backend is running!",
    status: "healthy",
  });
});

// PDF upload and validation API.
app.use("/api", uploadRoutes);

// Original PDF redaction API.
app.use("/api", redactionRoutes);

// Aggregate statistics analysis API.
app.use("/api/remote-analysis", remoteAnalysisRoutes);

// Unknown route handler.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// Centralized error handler.
app.use((err, req, res, next) => {
  console.error("Backend Error:", err.message);

  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: "PDF size must be 10 MB or less.",
    });
  }

  if (err.code === "LIMIT_FILE_COUNT") {
    return res.status(400).json({
      success: false,
      message: "Only one PDF can be uploaded at a time.",
    });
  }

  if (err.message === "Only PDF files are allowed.") {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  if (
    typeof err.message === "string" &&
    (
      err.message.includes("Invalid PDF") ||
      err.message.includes("Unable to read this PDF") ||
      err.message.includes("empty")
    )
  ) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  return res.status(500).json({
    success: false,
    message: "An unexpected backend error occurred.",
  });
});

// Start backend.
app.listen(PORT, "127.0.0.1", () => {
  console.log(
    `PrivacyGuard Backend running at http://127.0.0.1:${PORT}`
  );
});
