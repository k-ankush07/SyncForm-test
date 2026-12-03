//Form Editor Healpers 
// normalizeRows
//
// 1. Remove rows that contain no elements.
// 2. If a row contains only one element, move that element into
//    rootElements (remembering where it should appear).
// 3. Keep rows containing two or more elements.
//
// This keeps ElementsPanel and LivePreview synchronized through the
// shared pages state.
// ---------------------------------------------------------------------

export const normalizeRows = (pages) =>
  pages.map((page) => {
    const originalRows = page.rows ?? [];
    const existingRootElements = [...(page.rootElements ?? [])];

    const updatedRows = [];
    const convertedElements = [];

    // STEP 1: Keep rows containing at least two items.
    originalRows.forEach((row) => {
      const totalItems =
        (row.fields ?? []).length +
        (row.elements ?? []).length;

      if (totalItems >= 2) {
        updatedRows.push(row);
      }
    });

    const survivingRowIds = new Set(
      updatedRows.map((row) => String(row.id))
    );

    // Get the original position of a row.
    const getRowIndex = (rowId) =>
      originalRows.findIndex(
        (row) => String(row.id) === String(rowId)
      );

    // STEP 2: Find the nearest surviving row.
    const getPositionForRow = (rowId) => {
      const index = getRowIndex(rowId);

      if (index === -1) return {};

      const nextRow = originalRows
        .slice(index + 1)
        .find((row) =>
          survivingRowIds.has(String(row.id))
        );

      if (nextRow) {
        return {
          insertBeforeRowId: nextRow.id,
          insertAfterRowId: undefined,
        };
      }

      const previousRow = originalRows
        .slice(0, index)
        .reverse()
        .find((row) =>
          survivingRowIds.has(String(row.id))
        );

      if (previousRow) {
        return {
          insertBeforeRowId: undefined,
          insertAfterRowId: previousRow.id,
        };
      }

      return {
        insertBeforeRowId: undefined,
        insertAfterRowId: undefined,
      };
    };

    // STEP 3: Convert singleton rows into root elements.
    originalRows.forEach((row) => {
      const allItems = [
        ...(row.fields ?? []),
        ...(row.elements ?? []),
      ];

      if (allItems.length !== 1) return;

      convertedElements.push({
        ...allItems[0],
        ...getPositionForRow(row.id),
      });
    });

    // STEP 4: Repair existing root elements.
    const repairedRootElements = existingRootElements.map(
      (element) => {
        const beforeId = element.insertBeforeRowId;
        const afterId = element.insertAfterRowId;

        if (!beforeId && !afterId) {
          return element;
        }

        if (
          beforeId &&
          survivingRowIds.has(String(beforeId))
        ) {
          return {
            ...element,
            insertBeforeRowId: beforeId,
            insertAfterRowId: undefined,
          };
        }

        if (
          afterId &&
          survivingRowIds.has(String(afterId))
        ) {
          return {
            ...element,
            insertBeforeRowId: undefined,
            insertAfterRowId: afterId,
          };
        }

        const removedRowId = beforeId || afterId;

        return {
          ...element,
          insertBeforeRowId: undefined,
          insertAfterRowId: undefined,
          ...getPositionForRow(removedRowId),
        };
      }
    );


    // STEP 5: Calculate visual ordering.
    const orderedElements = [];

    // Existing standalone elements.
    repairedRootElements.forEach((element, index) => {
      const originalElement = existingRootElements[index];

      // IMPORTANT:
      // Calculate order using the ORIGINAL anchor,
      // not the repaired anchor.
      const oldBefore = originalElement.insertBeforeRowId;
      const oldAfter = originalElement.insertAfterRowId;

      let rowIndex = Infinity;
      let position = 3;

      if (oldBefore != null) {
        const originalIndex = getRowIndex(oldBefore);

        if (originalIndex !== -1) {
          rowIndex = originalIndex;
          position = 0;
        }
      } else if (oldAfter != null) {
        const originalIndex = getRowIndex(oldAfter);

        if (originalIndex !== -1) {
          rowIndex = originalIndex;
          position = 2;
        }
      }

      orderedElements.push({
        element,
        rowIndex,
        position,
        originalOrder: index,
      });
    });

    // Newly converted singleton elements.
    convertedElements.forEach((element) => {
      const sourceRowIndex = originalRows.findIndex((row) => {
        const items = [
          ...(row.fields ?? []),
          ...(row.elements ?? []),
        ];

        return (
          items.length === 1 &&
          String(items[0].id) === String(element.id)
        );
      });

      orderedElements.push({
        element,
        rowIndex:
          sourceRowIndex === -1
            ? Infinity
            : sourceRowIndex,
        position: 1,
        originalOrder: existingRootElements.length,
      });
    });

    // Sort using original visual position:
    // before row -> converted row item -> after row -> unanchored roots.
    orderedElements.sort((a, b) => {
      if (a.rowIndex !== b.rowIndex) {
        return a.rowIndex - b.rowIndex;
      }

      if (a.position !== b.position) {
        return a.position - b.position;
      }

      return a.originalOrder - b.originalOrder;
    });


    // STEP 6: Return normalized page.
    return {
      ...page,
      rows: updatedRows,
      rootElements: orderedElements.map(
        (item) => item.element
      ),
    };
  });
// ---------------------------------------------------------------------
// createDuplicateElement
// Duplicates an object-based element with a new ID and new option IDs.
// ---------------------------------------------------------------------
export const createDuplicateElement = (element) => {
  if (!element || typeof element !== "object") {
    return element;
  }

  return {
    ...element,
    id: crypto.randomUUID(),
    options: (element.options ?? []).map((option) =>
      typeof option === "object" && option !== null
        ? { ...option, id: crypto.randomUUID() }
        : option
    ),
  };
};

// ---------------------------------------------------------------------
// createDuplicateRow
// Duplicates a row (new row ID + duplicated fields and elements).
// Fields can be plain strings (e.g. "Email"), so only objects are cloned.
// Used by both "duplicate row" and "duplicate page".
// ---------------------------------------------------------------------
export const createDuplicateRow = (row) => ({
  ...row,
  id: crypto.randomUUID(),

  fields: (row.fields ?? []).map((field) =>
    typeof field === "object" && field !== null
      ? createDuplicateElement(field)
      : field
  ),

  elements: (row.elements ?? []).map(createDuplicateElement),
});

// ---------------------------------------------------------------------
// updateElementInPages
// Shared helper: finds an element by ID anywhere in the pages
// (row fields, row elements, rootElements) and replaces it with
// whatever the updater function returns.
// ---------------------------------------------------------------------
export const updateElementInPages = (currentPages, elementId, updater) =>
  currentPages.map((page) => ({
    ...page,

    rows: (page.rows ?? []).map((row) => ({
      ...row,

      fields: (row.fields ?? []).map((item) =>
        item?.id === elementId ? updater(item) : item
      ),

      elements: (row.elements ?? []).map((item) =>
        item?.id === elementId ? updater(item) : item
      ),
    })),

    rootElements: (page.rootElements ?? []).map((item) =>
      item?.id === elementId ? updater(item) : item
    ),
  }));