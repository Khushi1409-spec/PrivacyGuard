
import multer from "multer";

function errorHandler(error, req, res, next) {
  console.error("Backend error:", error.message);

  if (error instanceof multer.MulterError) {
    const statusCode =
      error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

    return res.status(statusCode).json({
      success: false,
      message:
        error.code === "LIMIT_FILE_SIZE"
          ? "PDF size must be 10 MB or less."
          : "Invalid file upload.",
    });
  }

  const validationMessages = [
    "Only PDF files are allowed.",
    "The uploaded PDF is empty.",
    "Invalid PDF file signature.",
    "The PDF contains no pages.",
    "Unable to read this PDF. It may be damaged or encrypted.",
  ];

  if (validationMessages.includes(error.message)) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  return res.status(500).json({
    success: false,
    message: "An unexpected backend error occurred.",
  });
}

export default errorHandler;
