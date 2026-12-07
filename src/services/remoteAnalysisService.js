
import {
  validateMinimizedRemotePayload,
} from "./executionDecisionService";

// Local backend for development.
// Later, change VITE_API_URL to your deployed API URL.
const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://privacyguard-9ywg.onrender.com/api"
).replace(/\/+$/, "");


/*
 * Sends only approved aggregate statistics.
 * Never sends the original PDF, extracted text,
 * detected values, filenames, or redaction coordinates.
 */

export async function sendForRemoteAnalysis(payload) {
  // Validate the complete payload before transmission.
  if (!validateMinimizedRemotePayload(payload)) {
    throw new Error(
      "Blocked: aggregate payload failed security validation."
    );
  }

  let response;

  try {
    response = await fetch(`${API_URL}/remote-analysis`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Cannot connect to the analysis backend. Check whether the backend is running."
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error(
      "The analysis backend returned an invalid response."
    );
  }

  if (!response.ok) {
    throw new Error(
      result.message || "Aggregate analysis failed."
    );
  }

  if (!result || typeof result !== "object") {
    throw new Error("Unexpected analysis response.");
  }

  return result;
}
