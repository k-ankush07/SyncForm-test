
import {
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

import { arrayMove } from "@dnd-kit/sortable";

export function useFormDragAndDrop({ setPages, normalizeRows }) {
 
  // -------------------------------------------------------------------
  // 4.6 DRAG AND DROP
  // -------------------------------------------------------------------

  // Sensors: a drag starts only after the pointer moves 5px.
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  // MOVE ELEMENTS BETWEEN LOCATIONS
  // Handles dragging elements from ElementsPanel into preview drop zones
  // or into another sidebar row.
  const moveElementBetweenLocations = (activeData, overData) => {
    setPages((previousPages) => {
      let draggedElement = null;

      // Step 1: remove the element from its original location.
      let updatedPages = previousPages.map((page) => {
        if (page.id !== activeData.pageId) return page;

        const rows = (page.rows ?? []).map((row) => {
          const fields = [...(row.fields ?? [])];
          const elements = [...(row.elements ?? [])];

          // Remove a field from its original row.
          if (
            activeData.type === "field" &&
            row.id === activeData.rowId
          ) {
            const index = fields.findIndex(
              (item) => `field-${item.id}` === activeData.itemId
            );

            if (index !== -1) {
              draggedElement = fields[index];
              fields.splice(index, 1);
            }
          }

          // Remove a created element from its original row.
          if (
            activeData.type === "element" &&
            row.id === activeData.rowId
          ) {
            const index = elements.findIndex(
              (item) => `element-${item.id}` === activeData.itemId
            );

            if (index !== -1) {
              draggedElement = elements[index];
              elements.splice(index, 1);
            }
          }

          return { ...row, fields, elements };
        });

        // Remove an element that lives outside rows.
        const rootElements = [...(page.rootElements ?? [])];

        if (activeData.type === "rootElement") {
          const index = rootElements.findIndex(
            (item) => `element-${item.id}` === activeData.itemId
          );

          if (index !== -1) {
            draggedElement = rootElements[index];
            rootElements.splice(index, 1);
          }
        }

        return {
          ...page,
          rows,
          rootElements,
        };
      });

      if (!draggedElement) return previousPages;

      // Remove old standalone positioning anchors.
      // Once an element moves into a row, these anchors are no longer needed.
      const {
        insertBeforeRowId,
        insertAfterRowId,
        ...cleanDraggedElement
      } = draggedElement;

      draggedElement = cleanDraggedElement;

      // Step 2: find the destination page.
      const targetPageIndex = updatedPages.findIndex(
        (page) => page.id === overData.pageId
      );

      if (targetPageIndex === -1) return previousPages;

      const targetPage = updatedPages[targetPageIndex];
      const rows = [...(targetPage.rows ?? [])];
      const placement = overData.placement;

      // CASE 1: Vertical drop -> create a new full-width row.
      // CASE 1: Vertical drop.
      if (
        overData.type === "previewDrop" &&
        (placement === "top" || placement === "bottom")
      ) {
        // Standalone element target:
        // Keep the dragged element standalone and place it
        // immediately before or after the target.
        if (overData.targetCollection === "rootElements") {
          const rootElements = [...(targetPage.rootElements ?? [])];

          const targetIndex = rootElements.findIndex(
            (element) => element.id === overData.targetElementId
          );

          if (targetIndex === -1) return previousPages;

          const targetElement = rootElements[targetIndex];

          const positionedElement = {
            ...draggedElement,

            ...(targetElement.insertBeforeRowId != null
              ? { insertBeforeRowId: targetElement.insertBeforeRowId }
              : {}),

            ...(targetElement.insertAfterRowId != null
              ? { insertAfterRowId: targetElement.insertAfterRowId }
              : {}),
          };

          rootElements.splice(
            targetIndex + (placement === "bottom" ? 1 : 0),
            0,
            positionedElement
          );

          updatedPages[targetPageIndex] = {
            ...targetPage,
            rootElements,
          };

          return normalizeRows(updatedPages);
        }

        // Row target:
        // Create a new full-width row above or below it.
        const targetIndex = rows.findIndex(
          (row) => row.id === overData.targetRowId
        );

        if (targetIndex === -1) return previousPages;

        const newRow = {
          id: crypto.randomUUID(),

          fields:
            activeData.type === "field"
              ? [draggedElement]
              : [],

          elements:
            activeData.type === "field"
              ? []
              : [draggedElement],
        };

        rows.splice(
          targetIndex + (placement === "bottom" ? 1 : 0),
          0,
          newRow
        );

        updatedPages[targetPageIndex] = {
          ...targetPage,
          rows,
        };

        return normalizeRows(updatedPages);
      }

      // CASE 2: Horizontal drop of a ROOT element.
      // If the target is another root element, move BOTH elements into
      // one new row. Otherwise place the dragged root element into its
      // own row beside the target row.
      if (
        activeData.type === "rootElement" &&
        overData.type === "previewDrop" &&
        (placement === "left" || placement === "right")
      ) {
        // Root element beside root element -> one new row with both.
        if (overData.targetCollection === "rootElements") {
          const targetIndex = (
            targetPage.rootElements ?? []
          ).findIndex(
            (item) => item.id === overData.targetElementId
          );

          if (targetIndex === -1) return previousPages;

          const targetElement = targetPage.rootElements[targetIndex];

          // Remove the target element from rootElements.
          const rootElements = [...(targetPage.rootElements ?? [])];
          rootElements.splice(targetIndex, 1);

          // Create one row containing both root elements.
          const newRow = {
            id: crypto.randomUUID(),
            fields: [],
            elements:
              placement === "left"
                ? [draggedElement, targetElement]
                : [targetElement, draggedElement],
          };

          updatedPages[targetPageIndex] = {
            ...targetPage,
            rows: [...rows, newRow],
            rootElements,
          };

          return normalizeRows(updatedPages);
        }

        // Target is inside a row -> insert a separate row above/below it.
        const targetIndex = rows.findIndex(
          (row) => row.id === overData.targetRowId
        );

        if (targetIndex === -1) return previousPages;

        rows.splice(
          targetIndex + (placement === "right" ? 1 : 0),
          0,
          {
            id: crypto.randomUUID(),
            fields: [],
            elements: [draggedElement],
          }
        );

        updatedPages[targetPageIndex] = {
          ...targetPage,
          rows,
        };

        return normalizeRows(updatedPages);
      }

      // CASE 3: Horizontal drop into a target row.
      if (
        overData.type === "previewDrop" &&
        (placement === "left" || placement === "right")
      ) {
        const targetRowIndex = rows.findIndex(
          (row) => row.id === overData.targetRowId
        );

        if (targetRowIndex === -1) return previousPages;

        const targetRow = rows[targetRowIndex];

        // Use the target collection when provided so fields and
        // created elements can share a row.
        const targetArray =
          overData.targetCollection === "fields" ||
            overData.targetCollection === "elements"
            ? overData.targetCollection
            : activeData.type === "field"
              ? "fields"
              : "elements";

        const items = [...(targetRow[targetArray] ?? [])];

        const targetIndex = items.findIndex(
          (item) => item.id === overData.targetElementId
        );

        if (targetIndex === -1) return previousPages;

        items.splice(
          targetIndex + (placement === "right" ? 1 : 0),
          0,
          draggedElement
        );

        rows[targetRowIndex] = {
          ...targetRow,
          [targetArray]: items,
        };

        updatedPages[targetPageIndex] = {
          ...targetPage,
          rows,
        };

        // Normalize after insertion, not before.
        return normalizeRows(updatedPages);
      }

      // CASE 4: Drop into a row inside ElementsPanel.
      if (overData.type === "rowDrop") {
        const targetRowIndex = rows.findIndex(
          (row) => row.id === overData.rowId
        );

        if (targetRowIndex === -1) return previousPages;

        const targetRow = rows[targetRowIndex];

        const targetArray =
          activeData.type === "field" ? "fields" : "elements";

        rows[targetRowIndex] = {
          ...targetRow,

          [targetArray]: [
            ...(targetRow[targetArray] ?? []),
            draggedElement,
          ],
        };

        updatedPages[targetPageIndex] = {
          ...targetPage,
          rows,
        };

        return normalizeRows(updatedPages);
      }

      return previousPages;
    });
  };

  // ELEMENTS PANEL DRAG END
  // Handles page sorting, row sorting and moving sidebar elements.

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    if (!activeData || !overData) return;

    // Reorder pages.
    if (activeData.type === "page" && overData.type === "page") {
      setPages((previousPages) => {
        const oldIndex = previousPages.findIndex(
          (page) => `page-${page.id}` === active.id
        );

        const newIndex = previousPages.findIndex(
          (page) => `page-${page.id}` === over.id
        );

        if (oldIndex === -1 || newIndex === -1) {
          return previousPages;
        }

        return arrayMove(previousPages, oldIndex, newIndex);
      });

      return;
    }

    // Reorder rows (within the same page only).
    if (activeData.type === "row" && overData.type === "row") {
      if (String(activeData.pageId) !== String(overData.pageId)) {
        return;
      }

      setPages((previousPages) =>
        previousPages.map((page) => {
          if (String(page.id) !== String(activeData.pageId)) {
            return page;
          }

          const currentRows = page.rows ?? [];

          const oldIndex = currentRows.findIndex(
            (row) => row.id === activeData.rowId
          );

          const newIndex = currentRows.findIndex(
            (row) => row.id === overData.rowId
          );

          if (oldIndex === -1 || newIndex === -1) {
            return page;
          }

          return {
            ...page,
            rows: arrayMove(currentRows, oldIndex, newIndex),
          };
        })
      );

      return;
    }

    // Reorder standalone elements within the same page.
    if (
      activeData.type === "rootElement" &&
      overData.type === "rootElement"
    ) {
      if (String(activeData.pageId) !== String(overData.pageId)) {
        return;
      }

      setPages((previousPages) =>
        previousPages.map((page) => {
          if (String(page.id) !== String(activeData.pageId)) {
            return page;
          }

          const rootElements = page.rootElements ?? [];

          const oldIndex = rootElements.findIndex(
            (element) => `element-${element.id}` === activeData.itemId
          );

          const newIndex = rootElements.findIndex(
            (element) => `element-${element.id}` === overData.itemId
          );

          if (oldIndex === -1 || newIndex === -1) {
            return page;
          }

          return {
            ...page,
            rootElements: arrayMove(
              rootElements,
              oldIndex,
              newIndex
            ),
          };
        })
      );

      return;
    }

    // Move fields and created elements from the ElementsPanel.
    if (
      ["field", "element", "rootElement"].includes(activeData.type)
    ) {
      const resolvedOverData =
        overData.type === "previewRowInsert" ? {
          ...overData,
          type: "previewDrop",
          placement:
            overData.placement === "before" ? "top" : "bottom",
        } : overData;
      moveElementBetweenLocations(activeData, resolvedOverData);
    }
  };

  const handlePreviewDragEnd = async ({ active, over }) => {
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    // -------------------------------------------------------
    // FILE UPLOAD DROP TARGET
    // -------------------------------------------------------

    if (overData?.type === "fileUploadDrop") {
      // Only accept image-thumbnail drags here.
      if (activeData?.type !== "imageOption") return;

      const imageUrl = activeData.imageUrl;
      const onFilesDropped = overData.onFilesDropped;

      if (!imageUrl || typeof onFilesDropped !== "function") return;

      try {
        const response = await fetch(imageUrl);

        if (!response.ok) {
          throw new Error("Unable to read the dragged image.");
        }

        const blob = await response.blob();

        if (!blob.type.startsWith("image/")) {
          throw new Error("The dragged item is not a valid image.");
        }

        const extension = blob.type.split("/")[1] || "png";

        const file = new File(
          [blob],
          `image-${Date.now()}.${extension}`,
          {
            type: blob.type,
            lastModified: Date.now(),
          }
        );

        onFilesDropped([file]);
      } catch (error) {
        console.error("Image-to-file upload failed:", error);
      }

      return;
    }

    // -------------------------------------------------------
    // EXISTING ELEMENT REORDERING LOGIC CONTINUES BELOW
    // -------------------------------------------------------


    console.log("ACTUAL DROP TARGET:", {
      activeData: active?.data?.current,
      overData,
    });
    const getDragItemId = (item, index) => {
      if (item && typeof item === "object" && item.id != null) {
        return `field-${item.id}`;
      }

      if (typeof item === "string") {
        return `field-${encodeURIComponent(item.trim().toLowerCase())}`;
      }

      const fieldName = item?.name || item?.label || item?.type;

      if (fieldName) {
        return `field-${encodeURIComponent(
          String(fieldName).trim().toLowerCase()
        )}`;
      }

      return `field-index-${index}`;
    };

    // Only handle elements dragged from LivePreview.
    if (
      !activeData ||
      !overData ||
      activeData.type !== "previewElement"
    ) {
      return;
    }

    // Only allow drops onto supported preview targets.
    if (
      !["previewDrop", "previewRowInsert", "rootDrop"].includes(
        overData.type
      )
    ) {
      return;
    }

    // Do not move an element to another page accidentally.
    if (overData.pageId == null) return;

    setPages((previousPages) => {
      // STEP 1: Create independent copies.
      const updatedPages = previousPages.map((page) => ({
        ...page,
        rows: (page.rows ?? []).map((row) => ({
          ...row,
          fields: [...(row.fields ?? [])],
          elements: [...(row.elements ?? [])],
        })),
        rootElements: [...(page.rootElements ?? [])],
      }));

      // STEP 2: Find source and target pages.
      const sourcePage = updatedPages.find(
        (page) => String(page.id) === String(activeData.pageId)
      );

      const targetPage = updatedPages.find(
        (page) => String(page.id) === String(overData.pageId)
      );

      if (!sourcePage || !targetPage) {
        return previousPages;
      }

      // STEP 3: Remove the dragged element.
      let draggedElement = null;

      if (activeData.collection === "rootElements") {
        const sourceIndex = sourcePage.rootElements.findIndex(
          (item) => String(item.id) === String(activeData.elementId)
        );

        if (sourceIndex === -1) return previousPages;

        [draggedElement] = sourcePage.rootElements.splice(
          sourceIndex,
          1
        );
      } else {
        if (!["fields", "elements"].includes(activeData.collection)) {
          return previousPages;
        }

        const sourceRow = sourcePage.rows.find(
          (row) => String(row.id) === String(activeData.rowId)
        );

        if (!sourceRow) return previousPages;

        const sourceItems = sourceRow[activeData.collection];

        const sourceIndex = sourceItems.findIndex(
          (item) => String(item.id) === String(activeData.elementId)
        );

        if (sourceIndex === -1) return previousPages;

        [draggedElement] = sourceItems.splice(sourceIndex, 1);
      }

      if (!draggedElement) return previousPages;

      // Remove old standalone positioning metadata.
      const {
        insertBeforeRowId,
        insertAfterRowId,
        ...elementWithoutPosition
      } = draggedElement;

      draggedElement = elementWithoutPosition;

      // Helper to remove empty rows.
      const removeEmptyRows = (page) => {
        page.rows = page.rows.filter(
          (row) =>
            (row.fields?.length ?? 0) > 0 ||
            (row.elements?.length ?? 0) > 0
        );
      };

      // CASE 1: DROP BETWEEN ROWS.
      if (overData.type === "previewRowInsert") {
        const originalTargetRows = [...targetPage.rows];

        const originalTargetIndex = originalTargetRows.findIndex(
          (row) => String(row.id) === String(overData.targetRowId)
        );

        if (originalTargetIndex === -1) {
          return previousPages;
        }

        // Remove empty rows after removing the dragged element.
        removeEmptyRows(sourcePage);

        // Check whether the target row still exists.
        const targetRowAfterRemoval = targetPage.rows.find(
          (row) => String(row.id) === String(overData.targetRowId)
        );

        // Get the remaining items in the target row.
        const remainingItems = targetRowAfterRemoval
          ? [
            ...(targetRowAfterRemoval.fields ?? []),
            ...(targetRowAfterRemoval.elements ?? []),
          ]
          : [];

        // DEBUG 1: Check how many items remain.
        console.log("REMAINING ITEMS COUNT:", remainingItems.length);

        // --------------------------------------------------
        // CASE 1A: Target row has exactly ONE remaining item.
        // --------------------------------------------------
        if (remainingItems.length === 1) {
          const remainingElementId = remainingItems[0].id;

          // Normalize the remaining singleton.
          const normalizedPages = normalizeRows(updatedPages);

          const normalizedTargetPage = normalizedPages.find(
            (page) => String(page.id) === String(overData.pageId)
          );

          if (!normalizedTargetPage) {
            return normalizedPages;
          }

          // Find the remaining element after normalization.
          const remainingElementIndex =
            normalizedTargetPage.rootElements.findIndex(
              (element) =>
                String(element.id) === String(remainingElementId)
            );

          if (remainingElementIndex === -1) {
            normalizedTargetPage.rootElements.push({
              ...draggedElement,
            });

            return normalizedPages;
          }

          const remainingElement =
            normalizedTargetPage.rootElements[remainingElementIndex];

          // IMPORTANT:
          // Copy the remaining element's position metadata.
          // Both elements must belong to the same visual group.
          const standaloneElement = {
            ...draggedElement,
            ...(remainingElement.insertBeforeRowId != null
              ? {
                insertBeforeRowId:
                  remainingElement.insertBeforeRowId,
                insertAfterRowId: undefined,
              }
              : {}),
            ...(remainingElement.insertAfterRowId != null
              ? {
                insertAfterRowId:
                  remainingElement.insertAfterRowId,
                insertBeforeRowId: undefined,
              }
              : {}),
          };

          // Insert according to the actual drop position.
          normalizedTargetPage.rootElements.splice(
            overData.placement === "before"
              ? remainingElementIndex
              : remainingElementIndex + 1,
            0,
            standaloneElement
          );

          return normalizedPages;
        }

        // --------------------------------------------------
        // CASE 1B: Target row still has multiple items.
        // --------------------------------------------------
        const targetStillExists = targetPage.rows.some(
          (row) => String(row.id) === String(overData.targetRowId)
        );

        let standaloneElement;

        if (targetStillExists) {
          standaloneElement = {
            ...draggedElement,
            ...(overData.placement === "before"
              ? { insertBeforeRowId: overData.targetRowId }
              : { insertAfterRowId: overData.targetRowId }),
          };
        } else {
          // Target row became empty.
          const nextSurvivingRow = originalTargetRows
            .slice(originalTargetIndex + 1)
            .find((originalRow) =>
              targetPage.rows.some(
                (row) => String(row.id) === String(originalRow.id)
              )
            );

          const previousSurvivingRow = originalTargetRows
            .slice(0, originalTargetIndex)
            .reverse()
            .find((originalRow) =>
              targetPage.rows.some(
                (row) => String(row.id) === String(originalRow.id)
              )
            );

          if (nextSurvivingRow) {
            standaloneElement = {
              ...draggedElement,
              insertBeforeRowId: nextSurvivingRow.id,
            };
          } else if (previousSurvivingRow) {
            standaloneElement = {
              ...draggedElement,
              insertAfterRowId: previousSurvivingRow.id,
            };
          } else {
            standaloneElement = draggedElement;
          }
        }

        targetPage.rootElements.push(standaloneElement);

        removeEmptyRows(targetPage);

        // Normalize using your original normalization logic.
        const normalizedPages = normalizeRows(updatedPages);

        // Preserve the order when the SOURCE row becomes a singleton.
        const isSamePage =
          String(sourcePage.id) === String(targetPage.id);

        if (isSamePage && activeData.rowId != null) {
          const sourceRowAfterRemoval = sourcePage.rows.find(
            (row) => String(row.id) === String(activeData.rowId)
          );

          const remainingSourceItems = sourceRowAfterRemoval
            ? [
              ...(sourceRowAfterRemoval.fields ?? []),
              ...(sourceRowAfterRemoval.elements ?? []),
            ]
            : [];

          if (remainingSourceItems.length === 1) {
            const normalizedSourcePage = normalizedPages.find(
              (page) => String(page.id) === String(sourcePage.id)
            );

            if (normalizedSourcePage) {
              const remainingSourceElementId =
                remainingSourceItems[0].id;

              const roots = normalizedSourcePage.rootElements;

              const remainingElementIndex = roots.findIndex(
                (element) =>
                  String(element.id) ===
                  String(remainingSourceElementId)
              );

              const draggedElementIndex = roots.findIndex(
                (element) =>
                  String(element.id) ===
                  String(activeData.elementId)
              );

              if (
                remainingElementIndex !== -1 &&
                draggedElementIndex !== -1
              ) {
                const remainingElement =
                  roots[remainingElementIndex];

                const draggedRootElement =
                  roots[draggedElementIndex];

                const samePosition =
                  String(
                    remainingElement.insertBeforeRowId ?? ""
                  ) ===
                  String(
                    draggedRootElement.insertBeforeRowId ?? ""
                  ) &&
                  String(
                    remainingElement.insertAfterRowId ?? ""
                  ) ===
                  String(
                    draggedRootElement.insertAfterRowId ?? ""
                  );

                if (samePosition) {
                  const [elementToMove] = roots.splice(
                    draggedElementIndex,
                    1
                  );

                  const updatedRemainingIndex = roots.findIndex(
                    (element) =>
                      String(element.id) ===
                      String(remainingSourceElementId)
                  );

                  if (updatedRemainingIndex !== -1) {
                    roots.splice(
                      updatedRemainingIndex + 1,
                      0,
                      elementToMove
                    );
                  } else {
                    roots.push(elementToMove);
                  }
                }
              }
            }
          }
        }

        // DEBUG: Show the page after CASE 1B.
        const debugPage = normalizedPages.find(
          (page) => String(page.id) === String(sourcePage.id)
        );

        console.log(
          "AFTER FIRST DRAG:",
          JSON.stringify(
            {
              rows: debugPage?.rows,
              rootElements: debugPage?.rootElements,
            },
            null,
            2
          )
        );

        return normalizedPages;
      }

      // CASE 2: DROP ON GENERAL PREVIEW AREA.
      // Keep the element in its original position.
      if (overData.type === "rootDrop") {
        return previousPages;
      }

      // CASE 3: DROP ABOVE OR BELOW ANOTHER ELEMENT.
      const {
        placement,
        targetRowId,
        targetElementId,
        targetCollection,
      } = overData;

      if (placement === "top" || placement === "bottom") {
        // CASE 3A: Target is another standalone root element.
        if (targetCollection === "rootElements") {
          const targetIndex = targetPage.rootElements.findIndex(
            (item) => String(item.id) === String(targetElementId)
          );

          if (targetIndex === -1) return previousPages;

          const targetElement = targetPage.rootElements[targetIndex];

          // Preserve the target element's original visual position.
          const positionProps = {};

          if (targetElement.insertBeforeRowId != null) {
            positionProps.insertBeforeRowId =
              targetElement.insertBeforeRowId;
          } else if (targetElement.insertAfterRowId != null) {
            positionProps.insertAfterRowId =
              targetElement.insertAfterRowId;
          }

          const positionedDraggedElement = {
            ...draggedElement,
            ...positionProps,
          };

          targetPage.rootElements.splice(
            placement === "top" ? targetIndex : targetIndex + 1,
            0,
            positionedDraggedElement
          );

          removeEmptyRows(sourcePage);

          return normalizeRows(updatedPages);
        }

        // CASE 3B: Target is inside a row.
        const targetIndex = targetPage.rows.findIndex(
          (row) => String(row.id) === String(targetRowId)
        );

        if (targetIndex === -1) return previousPages;

        const newRow = {
          id: crypto.randomUUID(),
          fields:
            activeData.collection === "fields"
              ? [draggedElement]
              : [],
          elements:
            activeData.collection === "fields"
              ? []
              : [draggedElement],
        };

        targetPage.rows.splice(
          placement === "top" ? targetIndex : targetIndex + 1,
          0,
          newRow
        );

        removeEmptyRows(sourcePage);

        return normalizeRows(updatedPages);
      }

      // CASE 4: DROP LEFT OR RIGHT OF ANOTHER ELEMENT.
      if (placement === "left" || placement === "right") {
        // CASE 4A: Target is a standalone root element.
        if (targetCollection === "rootElements") {
          // Save root-element order before removing the target.
          const originalRootElements = [...targetPage.rootElements];

          const targetIndex = originalRootElements.findIndex(
            (item) => String(item.id) === String(targetElementId)
          );

          if (targetIndex === -1) return previousPages;

          const targetElement = originalRootElements[targetIndex];

          // Save the target's original position.
          const targetBeforeRowId = targetElement.insertBeforeRowId;
          const targetAfterRowId = targetElement.insertAfterRowId;

          // Remove target from rootElements.
          targetPage.rootElements = targetPage.rootElements.filter(
            (item) => String(item.id) !== String(targetElementId)
          );

          // Remove position metadata from the target.
          const {
            insertBeforeRowId,
            insertAfterRowId,
            ...targetElementWithoutPosition
          } = targetElement;

          // Create the new row.
          const newRow = {
            id: crypto.randomUUID(),
            fields: [],
            elements:
              placement === "left"
                ? [draggedElement, targetElementWithoutPosition]
                : [targetElementWithoutPosition, draggedElement],
          };

          // Remove empty source rows.
          removeEmptyRows(sourcePage);

          // Find the new row's insertion position.
          let insertAt = targetPage.rows.length;

          if (targetBeforeRowId != null) {
            const beforeIndex = targetPage.rows.findIndex(
              (row) => String(row.id) === String(targetBeforeRowId)
            );

            if (beforeIndex !== -1) {
              insertAt = beforeIndex;
            }
          } else if (targetAfterRowId != null) {
            const afterIndex = targetPage.rows.findIndex(
              (row) => String(row.id) === String(targetAfterRowId)
            );

            if (afterIndex !== -1) {
              insertAt = afterIndex + 1;
            }
          }

          // Insert the new row.
          targetPage.rows.splice(insertAt, 0, newRow);

          // Update other root elements that share the target's
          // original visual position.
          targetPage.rootElements = targetPage.rootElements.map(
            (element) => {
              const originalIndex = originalRootElements.findIndex(
                (original) =>
                  String(original.id) === String(element.id)
              );

              if (originalIndex === -1) return element;

              // Determine whether this element belongs to the
              // same visual group as the target.
              const sameBeforeGroup =
                targetBeforeRowId != null &&
                String(element.insertBeforeRowId) ===
                String(targetBeforeRowId);

              const sameAfterGroup =
                targetAfterRowId != null &&
                String(element.insertAfterRowId) ===
                String(targetAfterRowId);

              const bothUnanchored =
                targetBeforeRowId == null &&
                targetAfterRowId == null &&
                element.insertBeforeRowId == null &&
                element.insertAfterRowId == null;

              const samePositionGroup =
                sameBeforeGroup || sameAfterGroup || bothUnanchored;

              if (!samePositionGroup) {
                return element;
              }

              // Elements before the target should stay before
              // the newly created row.
              if (originalIndex < targetIndex) {
                return {
                  ...element,
                  insertBeforeRowId: newRow.id,
                  insertAfterRowId: undefined,
                };
              }

              // Elements after the target should move after
              // the newly created row.
              if (originalIndex > targetIndex) {
                return {
                  ...element,
                  insertBeforeRowId: undefined,
                  insertAfterRowId: newRow.id,
                };
              }

              return element;
            }
          );

          return normalizeRows(updatedPages);
        }

        // CASE 4B: Target is inside an existing row.
        if (!["fields", "elements"].includes(targetCollection)) {
          return previousPages;
        }

        const targetRow = targetPage.rows.find(
          (row) => String(row.id) === String(targetRowId)
        );

        if (!targetRow) return previousPages;

        // Combine fields and elements into one ordered list.
        const combinedItems = [
          ...(targetRow.fields ?? []).map((item, index) => ({
            item,
            collection: "fields",
            dragId: getDragItemId(item, index),
          })),
          ...(targetRow.elements ?? []).map((item) => ({
            item,
            collection: "elements",
            dragId: `element-${item.id}`,
          })),
        ];

        // Restore the row's existing visual order.
        const savedOrder = targetRow.itemOrder ?? [];

        combinedItems.sort((a, b) => {
          const indexA = savedOrder.indexOf(a.dragId);
          const indexB = savedOrder.indexOf(b.dragId);

          if (indexA === -1 && indexB === -1) return 0;
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;

          return indexA - indexB;
        });

        // Find the target item in the combined list.
        const targetIndex = combinedItems.findIndex(
          (entry) =>
            entry.collection === targetCollection &&
            String(entry.item.id) === String(targetElementId)
        );

        if (targetIndex === -1) return previousPages;

        // Insert the dragged item before or after the target.
        combinedItems.splice(
          placement === "left" ? targetIndex : targetIndex + 1,
          0,
          {
            item: draggedElement,
            collection: targetCollection,
          }
        );

        // Rebuild the original collections.
        targetRow.fields = combinedItems
          .filter((entry) => entry.collection === "fields")
          .map((entry) => entry.item);

        targetRow.elements = combinedItems
          .filter((entry) => entry.collection === "elements")
          .map((entry) => entry.item);

        // Save the combined visual order.
        // Do not group all fields before all elements here.
        let fieldIndex = 0;

        targetRow.itemOrder = combinedItems.map((entry) => {
          if (entry.collection === "fields") {
            return getDragItemId(entry.item, fieldIndex++);
          }

          return `element-${entry.item.id}`;
        });

        removeEmptyRows(sourcePage);

        return normalizeRows(updatedPages);
      }

      // Unsupported placement.
      return previousPages;
    });
  };
  return {
    sensors,
    handleDragEnd,
  };
}
