
import fitz

# Open the sample PDF
document = fitz.open("sample.pdf")

print("PDF opened successfully!")

# Read every page
for page_number, page in enumerate(document, start=1):

    print("\n========== PAGE", page_number, "==========")

    # Extract words with their positions
    words = page.get_text("words")

    for word in words:

        x0 = word[0]
        y0 = word[1]
        x1 = word[2]
        y1 = word[3]
        text = word[4]

        print({
            "text": text,
            "x": round(x0, 2),
            "y": round(y0, 2),
            "width": round(x1 - x0, 2),
            "height": round(y1 - y0, 2)
        })

document.close()

