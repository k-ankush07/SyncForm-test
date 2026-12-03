
import { pointerWithin } from "@dnd-kit/core";

export function usePreviewDragAndDrop({
      setPages,
  normalizeRows,
}) {


    const handlePreviewDragEnd = async ({ active, over }) => {
  if (!over) return;

  const activeData = active.data.current;
  const overData = over.data.current;

  // -------------------------------------------------------
  // FILE UPLOAD DROP TARGET
  // -------------------------------------------------------

  if (overData?.type === "fileUploadDrop") {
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
  // EXISTING ELEMENT REORDERING LOGIC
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

      removeEmptyRows(sourcePage);

      const targetRowAfterRemoval = targetPage.rows.find(
        (row) => String(row.id) === String(overData.targetRowId)
      );

      const remainingItems = targetRowAfterRemoval
        ? [
            ...(targetRowAfterRemoval.fields ?? []),
            ...(targetRowAfterRemoval.elements ?? []),
          ]
        : [];

      console.log("REMAINING ITEMS COUNT:", remainingItems.length);

      // CASE 1A: Target row has exactly ONE remaining item.
      if (remainingItems.length === 1) {
        const remainingElementId = remainingItems[0].id;

        const normalizedPages = normalizeRows(updatedPages);

        const normalizedTargetPage = normalizedPages.find(
          (page) => String(page.id) === String(overData.pageId)
        );

        if (!normalizedTargetPage) {
          return normalizedPages;
        }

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

        normalizedTargetPage.rootElements.splice(
          overData.placement === "before"
            ? remainingElementIndex
            : remainingElementIndex + 1,
          0,
          standaloneElement
        );

        return normalizedPages;
      }

      // CASE 1B: Target row still has multiple items.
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
        const originalRootElements = [...targetPage.rootElements];

        const targetIndex = originalRootElements.findIndex(
          (item) => String(item.id) === String(targetElementId)
        );

        if (targetIndex === -1) return previousPages;

        const targetElement = originalRootElements[targetIndex];

        const targetBeforeRowId = targetElement.insertBeforeRowId;
        const targetAfterRowId = targetElement.insertAfterRowId;

        targetPage.rootElements = targetPage.rootElements.filter(
          (item) => String(item.id) !== String(targetElementId)
        );

        const {
          insertBeforeRowId,
          insertAfterRowId,
          ...targetElementWithoutPosition
        } = targetElement;

        const newRow = {
          id: crypto.randomUUID(),
          fields: [],
          elements:
            placement === "left"
              ? [draggedElement, targetElementWithoutPosition]
              : [targetElementWithoutPosition, draggedElement],
        };

        removeEmptyRows(sourcePage);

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

        targetPage.rows.splice(insertAt, 0, newRow);

        targetPage.rootElements = targetPage.rootElements.map(
          (element) => {
            const originalIndex = originalRootElements.findIndex(
              (original) =>
                String(original.id) === String(element.id)
            );

            if (originalIndex === -1) return element;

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

            if (originalIndex < targetIndex) {
              return {
                ...element,
                insertBeforeRowId: newRow.id,
                insertAfterRowId: undefined,
              };
            }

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

      const savedOrder = targetRow.itemOrder ?? [];

      combinedItems.sort((a, b) => {
        const indexA = savedOrder.indexOf(a.dragId);
        const indexB = savedOrder.indexOf(b.dragId);

        if (indexA === -1 && indexB === -1) return 0;
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;

        return indexA - indexB;
      });

      const targetIndex = combinedItems.findIndex(
        (entry) =>
          entry.collection === targetCollection &&
          String(entry.item.id) === String(targetElementId)
      );

      if (targetIndex === -1) return previousPages;

      combinedItems.splice(
        placement === "left" ? targetIndex : targetIndex + 1,
        0,
        {
          item: draggedElement,
          collection: targetCollection,
        }
      );

      targetRow.fields = combinedItems
        .filter((entry) => entry.collection === "fields")
        .map((entry) => entry.item);

      targetRow.elements = combinedItems
        .filter((entry) => entry.collection === "elements")
        .map((entry) => entry.item);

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

  // =============================================================
  // PREVIEW COLLISION DETECTION
  //
  // Priority:
  // 1. previewRowInsert
  // 2. previewDrop
  // 3. rootDrop
  
  // =============================================================

  const previewCollisionDetection = (args) => {
    const pointer = args.pointerCoordinates;

    if (!pointer) return [];

    const MAX_PROXIMITY_DISTANCE = 240;

    const getData = (container) => container.data?.current;

    // Only consider actual insertion targets here.
    const candidates = args.droppableContainers
      .filter((container) => {
        const type = getData(container)?.type;

        return (
          type === "previewDrop" ||
          type === "previewRowInsert"
        );
      })
      .map((container) => {
        const rect =
          args.droppableRects.get(container.id) ??
          container.rect?.current;

        if (!rect) return null;

        // Find the closest point on the drop-zone rectangle.
        const closestX = Math.max(
          rect.left,
          Math.min(pointer.x, rect.right)
        );

        const closestY = Math.max(
          rect.top,
          Math.min(pointer.y, rect.bottom)
        );

        const distance = Math.hypot(
          pointer.x - closestX,
          pointer.y - closestY
        );

        const data = getData(container);

        return {
          id: container.id,
          data: {
            droppableContainer: container,
            value: distance,
          },
          distance,
          type: data.type,
        };
      })
      .filter(
        (candidate) =>
          candidate &&
          candidate.distance <= MAX_PROXIMITY_DISTANCE
      );

    // Prefer the nearest insertion target.
    // Priority resolves equal-distance targets.
    const getPriority = (candidate) => {
      if (candidate.type === "previewRowInsert") return 1;
      if (candidate.type === "previewDrop") return 2;

      return 3;
    };

    candidates.sort((a, b) => {
      const distanceDifference = a.distance - b.distance;

      if (Math.abs(distanceDifference) > 1) {
        return distanceDifference;
      }

      return getPriority(a) - getPriority(b);
    });

    if (candidates.length > 0) {
      return [candidates[0]];
    }

    // Keep the existing root drop area as a fallback.
    const collisions = pointerWithin(args);

    return collisions.filter(
      (collision) =>
        getData(collision.data?.droppableContainer)?.type === "rootDrop"
    );
  };

  return {
    handlePreviewDragEnd,
    previewCollisionDetection,
  };
}
