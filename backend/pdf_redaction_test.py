
import fitz

# Open original PDF
input_path = "sample.pdf"

# Name of protected PDF
output_path = "sample_protected.pdf"

document = fitz.open(input_path)

# Example sensitive values for testing
sensitive_values = [
    "example@example.com",
    "9876543210"
]

redaction_count = 0

# Check every page
for page_number, page in enumerate(document, start=1):

    print(f"\nChecking page {page_number}...")

    for sensitive_value in sensitive_values:

        # Find the sensitive text
        rectangles = page.search_for(sensitive_value)

        for rectangle in rectangles:

            # Mark the sensitive text for redaction
            page.add_redact_annot(
                rectangle,
                fill=(0, 0, 0)
            )

            redaction_count += 1

# Apply redactions to all pages
for page in document:
    page.apply_redactions()

# Save protected PDF
document.save(
    output_path,
    garbage=4,
    deflate=True
)

document.close()

print("\nRedaction completed!")
print("Total redactions:", redaction_count)
print("Protected file:", output_path)
