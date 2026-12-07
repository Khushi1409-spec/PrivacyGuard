
const API_URL = "https://privacyguard-9ywg.onrender.com/api";

// Upload PDF to the local backend
export async function uploadPDFToBackend(file) {
  // Check whether a file is selected
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  // Log file information for debugging
  console.log("========== FILE UPLOAD DETAILS ==========");

  console.log("Uploading file:", {
    name: file.name,
    type: file.type,
    size: file.size,
  });

  // Validate file extension
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Please select a PDF file.");
  }

  // Validate file size (10 MB)
  const MAX_FILE_SIZE = 10 * 1024 * 1024;

  if (file.size === 0) {
    throw new Error("The selected PDF file is empty.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File size must be 10 MB or less.");
  }

  // Prepare form data
  const formData = new FormData();
  formData.append("pdf", file);

  try {
    // Send PDF to backend
    const response = await fetch(`${API_URL}/upload`, {
      method: "POST",
      body: formData,
    });

    // Read backend response
    const result = await response.json();

    console.log("========== BACKEND RESPONSE ==========");
    console.log("HTTP Status:", response.status);
    console.log("Backend response:", result);

    // Handle unsuccessful response
    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "PDF upload failed."
      );
    }

    // Upload successful
    console.log("Backend upload successful:", result);

    return result;

  } catch (error) {
    console.error("========== UPLOAD ERROR ==========");
    console.error(error.message);

    throw new Error(
      error.message || "Unable to connect to PrivacyGuard backend."
    );
  }
}
