
import {
  createDuplicateRow,
  createDuplicateElement,
} from "../../utils/formEditorHelpers.js";

export function useFormPageActions({
  pages,
  setPages,
  selectedTarget,
  setSelectedTarget,
  header,
  footer,
  setSelectedElement,
}) {
  // ---------------------------------------------------
  // DELETE PAGE
  // ---------------------------------------------------
  const handleDeletePage = () => {
    const pageId = selectedTarget?.pageId;

    if (!pageId) return;

    const selectedIndex = pages.findIndex(
      (page) => String(page.id) === String(pageId)
    );

    if (selectedIndex === -1 || pages.length <= 1) return;

    const updatedPages = pages.filter(
      (page) => String(page.id) !== String(pageId)
    );

    const nextSelectedIndex = Math.max(0, selectedIndex - 1);
    const nextPage = updatedPages[nextSelectedIndex];

    setPages(
      updatedPages.map((page) => ({
        ...page,
        open: String(page.id) === String(nextPage.id),
      }))
    );

    setSelectedTarget({
      type: "page",
      pageId: nextPage.id,
    });
  };

  // ---------------------------------------------------
  // UPDATE SELECTED PAGE
  // ---------------------------------------------------
  const updateSelectedPage = (updates) => {
    setPages((previousPages) =>
      previousPages.map((page) => {
        if (String(page.id) !== String(selectedTarget?.pageId)) {
          return page;
        }

        const updatedPage = {
          ...page,
          ...updates,
        };

        // Enable custom header.
        if (
          updates.useCustomHeader === true &&
          page.useCustomHeader !== true
        ) {
          updatedPage.header = page.header
            ? { ...page.header }
            : {
                ...header,
                id: `custom-header-${page.id}`,
              };
        }

        // Enable custom footer.
        if (
          updates.useCustomFooter === true &&
          page.useCustomFooter !== true
        ) {
          updatedPage.footer = page.footer
            ? { ...page.footer }
            : {
                ...footer,
                id: `custom-footer-${page.id}`,
              };
        }

        return updatedPage;
      })
    );
  };

  // ---------------------------------------------------
  // UPDATE SELECTED ROW
  // ---------------------------------------------------
  const updateSelectedRow = (updates) => {
    setPages((previousPages) =>
      previousPages.map((page) =>
        String(page.id) === String(selectedTarget?.pageId)
          ? {
              ...page,
              rows: (page.rows || []).map((row) =>
                String(row.id) === String(selectedTarget?.rowId)
                  ? {
                      ...row,
                      ...updates,
                    }
                  : row
              ),
            }
          : page
      )
    );
  };

  // ---------------------------------------------------
  // TOGGLE ROW VISIBILITY
  // ---------------------------------------------------
  const handleToggleRowVisibility = (pageId, rowId) => {
    setPages((previousPages) =>
      previousPages.map((page) =>
        page.id !== pageId
          ? page
          : {
              ...page,
              rows: (page.rows ?? []).map((row) =>
                row.id === rowId
                  ? { ...row, visible: row.visible === false }
                  : row
              ),
            }
      )
    );
  };

  // ---------------------------------------------------
  // DUPLICATE ROW
  // ---------------------------------------------------
  const handleDuplicateRow = (pageId, rowId) => {
    setPages((previousPages) =>
      previousPages.map((page) => {
        if (page.id !== pageId) return page;

        const rowIndex = (page.rows ?? []).findIndex(
          (row) => row.id === rowId
        );

        if (rowIndex === -1) return page;

        const duplicateRow = createDuplicateRow(
          page.rows[rowIndex]
        );

        const updatedRows = [...page.rows];

        updatedRows.splice(rowIndex + 1, 0, duplicateRow);

        return {
          ...page,
          rows: updatedRows,
        };
      })
    );
  };

  // ---------------------------------------------------
  // DELETE ROW
  // ---------------------------------------------------
  const handleDeleteRow = (pageId, rowId) => {
    const deletedRow = pages
      .find((page) => String(page.id) === String(pageId))
      ?.rows?.find((row) => String(row.id) === String(rowId));

    const deletedElementIds = [
      ...(deletedRow?.fields ?? []),
      ...(deletedRow?.elements ?? []),
    ]
      .filter((item) => item && typeof item === "object")
      .map((item) => item.id);

    setPages((previousPages) =>
      previousPages.map((page) => {
        if (String(page.id) !== String(pageId)) {
          return page;
        }

        const originalRows = page.rows ?? [];

        const deletedIndex = originalRows.findIndex(
          (row) => String(row.id) === String(rowId)
        );

        if (deletedIndex === -1) return page;

        const updatedRows = originalRows.filter(
          (row) => String(row.id) !== String(rowId)
        );

        const survivingRowIds = new Set(
          updatedRows.map((row) => String(row.id))
        );

        const nextRow = originalRows
          .slice(deletedIndex + 1)
          .find((row) => survivingRowIds.has(String(row.id)));

        const previousRow = originalRows
          .slice(0, deletedIndex)
          .reverse()
          .find((row) => survivingRowIds.has(String(row.id)));

        const updatedRootElements = (page.rootElements ?? []).map(
          (element) => {
            const referencesDeletedRow =
              String(element.insertBeforeRowId) === String(rowId) ||
              String(element.insertAfterRowId) === String(rowId);

            if (!referencesDeletedRow) return element;

            const {
              insertBeforeRowId,
              insertAfterRowId,
              ...elementWithoutAnchors
            } = element;

            if (nextRow) {
              return {
                ...elementWithoutAnchors,
                insertBeforeRowId: nextRow.id,
              };
            }

            if (previousRow) {
              return {
                ...elementWithoutAnchors,
                insertAfterRowId: previousRow.id,
              };
            }

            return elementWithoutAnchors;
          }
        );

        return {
          ...page,
          rows: updatedRows,
          rootElements: updatedRootElements,
        };
      })
    );

    setSelectedElement((previousElement) =>
      previousElement &&
      deletedElementIds.includes(previousElement.id)
        ? null
        : previousElement
    );

    setSelectedTarget({
      type: "page",
      pageId,
    });
  };

  // ---------------------------------------------------
  // DUPLICATE PAGE
  // ---------------------------------------------------
  const handleDuplicatePage = (pageId) => {
    setPages((previousPages) => {
      const pageIndex = previousPages.findIndex(
        (page) => page.id === pageId
      );

      if (pageIndex === -1) return previousPages;

      const originalPage = previousPages[pageIndex];

      // Duplicate rows and remember their new IDs.
      const rowIdMap = new Map();

      const duplicatedRows = (originalPage.rows ?? []).map((row) => {
        const duplicatedRow = createDuplicateRow(row);

        rowIdMap.set(String(row.id), duplicatedRow.id);

        return duplicatedRow;
      });

      // Duplicate standalone elements and repair their anchors.
      const duplicatedRootElements = (
        originalPage.rootElements ?? []
      ).map((element) => {
        const duplicatedElement = createDuplicateElement(element);

        const oldBeforeId = element.insertBeforeRowId;
        const oldAfterId = element.insertAfterRowId;

        return {
          ...duplicatedElement,

          insertBeforeRowId:
            oldBeforeId != null
              ? rowIdMap.get(String(oldBeforeId))
              : undefined,

          insertAfterRowId:
            oldAfterId != null
              ? rowIdMap.get(String(oldAfterId))
              : undefined,
        };
      });

      const duplicatePage = {
        ...originalPage,
        id: crypto.randomUUID(),
        label: `${originalPage.label} Copy`,
        open: true,
        rows: duplicatedRows,
        rootElements: duplicatedRootElements,
        submitButton: originalPage.submitButton
          ? { ...originalPage.submitButton }
          : originalPage.submitButton,
      };

      const updatedPages = previousPages.map((page) => ({
        ...page,
        open: false,
      }));

      updatedPages.splice(pageIndex + 1, 0, duplicatePage);

      return updatedPages;
    });

    setSelectedElement(null);
  };

  return {
    handleDeletePage,
    updateSelectedPage,
    updateSelectedRow,
    handleToggleRowVisibility,
    handleDuplicateRow,
    handleDeleteRow,
    handleDuplicatePage,
  };
}
