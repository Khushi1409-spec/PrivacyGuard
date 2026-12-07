
import sys
import json
import math
import fitz


def redact_pdf(input_path, output_path, redactions):
    if not isinstance(redactions, list) or not redactions:
        raise ValueError("No redaction coordinates were provided.")

    document = fitz.open(input_path)

    try:
        if document.is_encrypted:
            raise ValueError("Encrypted PDFs are not supported.")

        if len(document) == 0:
            raise ValueError("The PDF contains no pages.")

        redaction_count = 0

        for item in redactions:
            if not isinstance(item, dict):
                continue

            page_number = item.get("pageNumber")

            if (
                not isinstance(page_number, int)
                or isinstance(page_number, bool)
                or page_number < 1
                or page_number > len(document)
            ):
                continue

            try:
                x = float(item["x"])
                y = float(item["y"])
                width = float(item["width"])
                height = float(item["height"])
            except (KeyError, TypeError, ValueError):
                continue

            values = [x, y, width, height]

            if not all(math.isfinite(value) for value in values):
                continue

            if width <= 0 or height <= 0:
                continue

            page = document[page_number - 1]

            rect = fitz.Rect(
                x,
                y,
                x + width,
                y + height
            )

            # Keep the redaction inside the page.
            rect = rect & page.rect

            if rect.is_empty or rect.is_infinite:
                continue

            page.add_redact_annot(
                rect,
                fill=(0, 0, 0)
            )

            redaction_count += 1

        if redaction_count == 0:
            raise ValueError("No valid redaction areas were found.")

        # Apply actual redactions, not just black overlays.
        for page in document:
            page.apply_redactions()

        document.save(
            output_path,
            garbage=4,
            deflate=True
        )

        return {
            "success": True,
            "redactionCount": redaction_count,
            "message": "PDF redaction completed."
        }

    finally:
        document.close()


if __name__ == "__main__":
    try:
        input_path = sys.argv[1]
        output_path = sys.argv[2]
        redactions = json.load(sys.stdin)

        result = redact_pdf(
            input_path,
            output_path,
            redactions
        )

        print(json.dumps(result))

    except Exception as error:
        print(json.dumps({
            "success": False,
            "message": str(error)
        }))

        sys.exit(1)
