
import { useState } from "react";
//Opens the same picker from ElementsPanel (sidebar) or LivePreview.
  //   Sidebar call : (pageId, rowId, event, extraTarget)
  //   Preview call : (targetObject, event)
export function useElementPicker() {
  // Picker visibility
  const [elementPickerOpen, setElementPickerOpen] = useState(false);

  // Where the new element should be inserted
  const [elementTarget, setElementTarget] = useState(null);

  // Sidebar = 4 columns, Preview = 2 columns
  const [elementPickerColumns, setElementPickerColumns] = useState(4);

  // Picker position on the screen
  const [elementPickerPosition, setElementPickerPosition] = useState({
    top: 150,
    left: 490,
  });

  // Open picker from ElementsPanel or LivePreview
  const openElementPicker = (
    targetOrPageId,
    rowIdOrEvent = null,
    maybeEvent,
    extraTarget = {}
  ) => {
    const isPreviewTarget =
      typeof targetOrPageId === "object" &&
      targetOrPageId !== null;

    setElementPickerColumns(isPreviewTarget ? 2 : 4);

    const target = isPreviewTarget
      ? targetOrPageId
      : {
          pageId: targetOrPageId,
          rowId: rowIdOrEvent ?? null,
          ...extraTarget,
        };

    const event = isPreviewTarget ? rowIdOrEvent : maybeEvent;

    let top = 150;
    let left = 490;

    if (event?.currentTarget) {
      const buttonRect =
        event.currentTarget.getBoundingClientRect();

      const modalWidth = isPreviewTarget
        ? Math.min(480, window.innerWidth - 16)
        : Math.min(800, window.innerWidth - 16);

      const modalHeight = Math.min(430, window.innerHeight - 24);

      const isRowAddButton =
        !isPreviewTarget &&
        target.rowId != null &&
        event.currentTarget.classList.contains("element-tree__add");

      const horizontalGap = isRowAddButton ? 150 : 8;

      left = buttonRect.right + horizontalGap;

      if (left + modalWidth > window.innerWidth - 12) {
        left = buttonRect.left - modalWidth - horizontalGap;
      }

      left = Math.max(
        12,
        Math.min(left, window.innerWidth - modalWidth - 12)
      );

      top = Math.max(
        12,
        Math.min(
          buttonRect.top - 20,
          window.innerHeight - modalHeight - 12
        )
      );
    }

    setElementPickerPosition({ top, left });
    setElementTarget(target);
    setElementPickerOpen(true);
  };

  return {
    elementPickerOpen,
    setElementPickerOpen,

    elementTarget,
    setElementTarget,

    elementPickerColumns,

    elementPickerPosition,
    setElementPickerPosition,

    openElementPicker,
  };
}
