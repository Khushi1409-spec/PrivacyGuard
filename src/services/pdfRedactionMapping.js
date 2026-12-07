
export function mapDetectionsToPDFItems(
  detectedItems = [],
  pages = []
) {
  const mappings = [];

  const normalize = (value) =>
    String(value || "")
      .replace(/\s+/g, "")
      .toLowerCase();

  for (const detected of detectedItems) {
    const target = normalize(detected.value);

    if (!target) continue;

    for (const page of pages) {
      const characters = [];

      // Build a searchable text stream while remembering
      // which PDF text item each character belongs to.
      page.items.forEach((item, itemIndex) => {
        const normalizedText = normalize(item.text);

        for (const character of normalizedText) {
          characters.push({
            character,
            itemIndex,
          });
        }
      });

      const combinedText = characters
        .map((entry) => entry.character)
        .join("");

      const matchedItemIndexes = new Set();
      let occurrenceCount = 0;
      let searchFrom = 0;

      // Find every occurrence on this page.
      while (searchFrom < combinedText.length) {
        const matchIndex = combinedText.indexOf(
          target,
          searchFrom
        );

        if (matchIndex === -1) break;

        occurrenceCount++;

        const matchEnd = matchIndex + target.length;

        for (let i = matchIndex; i < matchEnd; i++) {
          matchedItemIndexes.add(
            characters[i].itemIndex
          );
        }

        // Continue searching so repeated values are found.
        searchFrom = matchIndex + 1;
      }

      if (matchedItemIndexes.size === 0) continue;

      const matchedItems = [...matchedItemIndexes]
        .map((index) => page.items[index])
        .filter((item) => {
          return (
            Number.isFinite(item.x) &&
            Number.isFinite(item.y) &&
            Number.isFinite(item.width) &&
            Number.isFinite(item.height) &&
            item.width > 0 &&
            item.height > 0
          );
        });

      if (matchedItems.length === 0) continue;

      mappings.push({
        detectionId: detected.id,
        type: detected.type,
        pageNumber: page.pageNumber,
        occurrenceCount,
        items: matchedItems,
      });
    }
  }

  return mappings;
}
