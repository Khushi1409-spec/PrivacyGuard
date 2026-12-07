
import sys
import json
import fitz


def verify_redaction(pdf_path):
    try:
        document = fitz.open(pdf_path)

        extracted_text = ""

        for page in document:
            extracted_text += page.get_text()

        document.close()

        result = {
            "success": True,
            "pageCount": len(fitz.open(pdf_path)),
            "remainingText": extracted_text,
            "textLength": len(extracted_text.strip()),
            "message": "PDF text extraction completed."
        }

        print(json.dumps(result))

    except Exception as error:
        print(json.dumps({
            "success": False,
            "message": str(error)
        }))
        sys.exit(1)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({
            "success": False,
            "message": "Please provide a PDF file path."
        }))
        sys.exit(1)

    verify_redaction(sys.argv[1])
