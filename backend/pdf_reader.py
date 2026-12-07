
import fitz

# Open the sample PDF
pdf_path = "sample.pdf"

document = fitz.open(pdf_path)

# Display PDF information
print("PDF opened successfully!")

print("Total pages:", len(document))

# Read text from every page
for page_number, page in enumerate(document, start=1):

    print("\nPage:", page_number)

    page_text = page.get_text()

    print(page_text)

# Close the PDF
document.close()

