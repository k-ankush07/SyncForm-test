
// =====================================================================
// My LivePreview
// =====================================================================
// LivePreview.jsx
//
// FLOW OVERVIEW
// ---------------------------------------------------------------------
// LivePreview draws the form exactly as visitors will see it and lets
// the user edit it directly inside the preview:
//
//   LivePreview (default export)
//     |- For each open page:
//     |    |- FixedPreviewElement -> Page Header
//     |    |- PreviewRootDropArea -> drop target for standalone elements
//     |    |    |- For each visible row:
//     |    |    |    |- PreviewRowInsert (before)
//     |    |    |    |- standalone elements placed BEFORE this row
//     |    |    |    |- row grid of DraggablePreviewElement items
//     |    |    |    |- standalone elements placed AFTER this row
//     |    |    |    |- PreviewRowInsert (after, last row only)
//     |    |    |- Remaining standalone (root) elements
//     |    |- FixedPreviewElement -> Page Footer
//
//   DraggablePreviewElement
//     |- PreviewDropZone x2-4
//     |- Floating toolbar
//     |- PreviewField
//
// All data changes are sent to the parent through callbacks.
// Drag & drop results are handled by the parent's DndContext.
//
// FILE ORDER
//   1. Imports
//   2. PreviewDropZone
//   3. PreviewRowInsert
//   4. DraggablePreviewElement
//   5. FixedPreviewElement
//   6. PreviewRootDropArea
//   7. LivePreview
// =====================================================================
// 1. IMPORTS
// =====================================================================
// aggable
import React from "react";

import { BlockStack, Icon } from "@shopify/polaris";

import {
  DragHandleIcon,
  LayoutColumns3Icon,
  DuplicateIcon,
  HideIcon,
  ViewIcon,
  DeleteIcon,
} from "@shopify/polaris-icons";

import {
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import './LivePreview.css'

import PreviewField from "./PreviewField";
import { validateElement } from "./elementValidation.js";
import { getElementSettingsType } from "../components/elementsettings/utils/elementSettingsConfig";
import { getActiveColorScheme } from "../components/elementsettings/utils/getActiveColorScheme.js";
import { getLighterColor } from "../components/elementsettings/utils/getLighterColor";
import { ELEMENT_TYPES } from "../../utils/elementsConfig.js";
import * as PolarisIcons from "@shopify/polaris-icons";
import { XIcon } from "@shopify/polaris-icons";


// =====================================================================
// 2. PREVIEW DROP ZONE
// Drop zones around an element.
//   top / bottom = insert a separate full-width row
//   left / right = insert elements side by side
// Each zone also has a "+" button that opens the element picker.
// =====================================================================
function PreviewDropZone({
  pageId,
  rowId,
  elementId,
  collection,
  placement,
  onOpenElementPicker,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `preview-drop-${pageId}-${rowId}-${collection}-${elementId}-${placement}`,
    data: {
      type: "previewDrop",
      pageId,
      targetRowId: rowId,
      targetElementId: elementId,
      targetCollection: collection,
      placement,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={[
        "preview-drop-zone",
        `preview-drop-zone--${placement}`,
        isOver ? "preview-drop-zone--active" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Clicking the line opens the element picker */}
      <span
        className="preview-drop-line"
        onClick={(event) => {
          event.stopPropagation();

          onOpenElementPicker?.(
            {
              pageId,
              rowId,
              elementId,
              collection,
              placement,
            },
            event
          );
        }}
      />

      {/* Existing + button */}
      <button
        type="button"
        className="preview-insert-button"
        aria-label={`Insert element ${placement}`}
        title={`Add element ${placement}`}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();

          onOpenElementPicker?.(
            {
              pageId,
              rowId,
              elementId,
              collection,
              placement,
            },
            event
          );
        }}
      >
        +
      </button>
    </div>
  );
}

// =====================================================================
// 3. PREVIEW ROW INSERT
// Drop zone + "+" button placed between rows
// (placement is "before" or "after" the given row).
// =====================================================================

function PreviewRowInsert({
  pageId,
  rowId,
  placement,
  onOpenElementPicker,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `preview-row-insert-${pageId}-${rowId}-${placement}`,
    data: {
      type: "previewRowInsert",
      pageId,
      targetRowId: rowId,
      placement,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={`preview-row-insert ${isOver ? "preview-row-insert--active" : ""
        }`}
    >
      {/* Clicking the line opens the element picker */}
      <span
        className="preview-row-insert__line"
        onClick={(event) => {
          event.stopPropagation();

          onOpenElementPicker?.(
            {
              pageId,
              rowId,
              placement,
              collection: "rows",
            },
            event
          );
        }}
        style={{ cursor: "pointer" }}
      />

      <button
        type="button"
        className="preview-insert-button"
        title="Add element between rows"
        aria-label="Add element between rows"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();

          onOpenElementPicker?.(
            {
              pageId,
              rowId,
              placement,
              collection: "rows",
            },
            event
          );
        }}
      >
        +
      </button>
    </div>
  );
}


// =====================================================================
// 4. DRAGGABLE PREVIEW ELEMENT
// One element in the preview. It can be dragged, selected, and shows
// a floating toolbar while selected.
// =====================================================================

function DraggablePreviewElement({
  element,
  pageId,
  pages,
  rowId,
  collection,
  selectedElementId,
  onSelectElement,
  onFieldChange,
  onDuplicateElement,
  onToggleElementVisibility,
  onDeleteElement,
  onOpenElementPicker,
  onChangeElement,
  products = [],
  productsLoading = false,
  savedValue,
  isModelPreview = false,
  error,
}) {
  // This prevents the editor's selection toolbar from appearing
  // in customer preview mode.
  const isSelected =
    !isModelPreview && element.id === selectedElementId;

  const isHidden = element.visible === false;
  const elementTypeConfig = ELEMENT_TYPES.find(
    (item) => item.type === element.type
  );
  // console.log("PREVIEW ELEMENT:", {
  //   elementId: element.id,
  //   elementType: element.type,
  //   rowId,
  //   collection,
  // });

  // Drag behavior for this element.
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: `preview-element-${pageId}-${collection}-${element.id}`,
    disabled: isHidden || isModelPreview,
    data: {
      type: "previewElement",
      pageId,
      rowId,
      collection,
      elementId: element.id,
      label: elementTypeConfig?.label || element.type,
      icon: elementTypeConfig?.icon,
    },
  });

  // ---------------------------------------------------------------
  // HANDLE DRAG FROM PREVIEW FIELD AND TOOLBAR
  // Dragging starts from anywhere on the element, except from
  // interactive controls (inputs, selects, buttons, dialogs ...).
  // ---------------------------------------------------------------


  // Prevent editor controls from keeping keyboard focus.
  const handlePreviewMouseDown = (event) => {
    if (isModelPreview) return;

    const target = event.target;

    if (!(target instanceof Element)) return;

    if (
      target.closest(
        "input, textarea, select, button, [role='combobox'], [contenteditable='true']"
      )
    ) {
      // Prevent the browser's default focus behavior.
      // This does not cancel the earlier pointer event used by DnD Kit.
      event.preventDefault();
    }
  };

  // Remove focus if a control receives it through another interaction.
  const handlePreviewFocus = (event) => {
    if (isModelPreview) return;

    const target = event.target;

    if (!(target instanceof HTMLElement)) return;

    if (
      target.matches(
        "input, textarea, select, button, [role='combobox'], [contenteditable='true']"
      )
    ) {
      target.blur();
    }
  };

  // Prevent editor-mode controls from executing their customer-facing actions.
  const handlePreviewClick = (event) => {
    if (isModelPreview) return;

    const target = event.target;

    if (!(target instanceof Element)) return;

    if (
      target.closest(
        ".preview-drop-zone, .element-floating-toolbar, .Polaris-Popover"
      )
    ) {
      return;
    }

    if (
      target.closest(
        "input, textarea, select, button, [role='combobox'], [contenteditable='true']"
      )
    ) {
      event.preventDefault();
    }
  };

  // ---------------------------------------------------------------
  // START DRAGGING FROM ANYWHERE INSIDE THE PREVIEW FIELD
  // ---------------------------------------------------------------

  const handlePreviewPointerDown = (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    if (
      target.closest(
        ".preview-drop-zone, .Polaris-Popover, .element-floating-toolbar"
      )
    ) {
      return;
    }

    listeners?.onPointerDown?.(event);
  };


  // ---------------------------------------------------------------
  // STYLE
  // Column width is clamped between 1% and 100%.
  // ---------------------------------------------------------------

  const columnWidth = Math.min(
    100,
    Math.max(1, Number(element.columnWidth) || 100)
  );

  const dragStyle = {
    // transform: transform
    //   ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
    //   : undefined,

    zIndex: isDragging ? 100 : undefined,
    opacity: isDragging ? 0.45 : 1,
    "--element-column-width": `${columnWidth}%`,
    flex: `0 1 ${columnWidth}%`,
    width: `${columnWidth}%`,
    minWidth: 0,
    boxSizing: "border-box",
  };

  return (

    <div
      ref={setNodeRef}
      // {...attributes}

      // Select the field before its child control handles the pointer.


      onPointerDownCapture={(event) => {
        console.log("CLICKED ELEMENT:", {
          type: element.type,
          id: element.id,
          width: element.columnWidth,
          rowId,
          target: event.target,
        });
        if (isModelPreview) return;

        const target = event.target;

        if (!(target instanceof Element)) return;



        // Ignore editor controls.
        if (
          target.closest(
            [
              ".preview-drop-zone",
              ".element-floating-toolbar",
              ".Polaris-Popover",
            ].join(",")
          )
        ) {
          return;
        }

        // Select the field and pass the page it belongs to.
        onSelectElement?.(element, pageId);

        // Do not preventDefault here.
        // DnD Kit needs the pointer event to start dragging.
      }}



      // Keep your existing drag behavior.
      onMouseDownCapture={handlePreviewMouseDown}
      onFocusCapture={handlePreviewFocus}
      onPointerDown={handlePreviewPointerDown}
      onClickCapture={handlePreviewClick}

      style={{
        ...dragStyle,
        display: isHidden ? "none" : undefined,
        cursor: isDragging ? "grabbing" : "grab",
      }}

      className={[
        "preview-element",
        !isModelPreview ? "preview-element--editor" : "",
        element.customClass || "",
        isSelected ? "preview-element--selected" : "",
        isHidden ? "preview-element--hidden" : "",
        isDragging ? "preview-element--dragging" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >

      {/* ---------- DROP ZONES AROUND THE ELEMENT ---------- */}
      {/* Standalone/root elements can have top and bottom insertion. */}
      {rowId === null && (
        <>
          {!isModelPreview && (
            <PreviewDropZone
              pageId={pageId}
              rowId={rowId}
              elementId={element.id}
              collection={collection}
              placement="top"
              onOpenElementPicker={onOpenElementPicker}
            />
          )}

          {!isModelPreview && (
            <PreviewDropZone
              pageId={pageId}
              rowId={rowId}
              elementId={element.id}
              collection={collection}
              placement="bottom"
              onOpenElementPicker={onOpenElementPicker}
            />
          )}
        </>
      )}

      {/* Every element can have left and right insertion. */}
      {!isModelPreview && (
        <PreviewDropZone
          pageId={pageId}
          rowId={rowId}
          elementId={element.id}
          collection={collection}
          placement="left"
          onOpenElementPicker={onOpenElementPicker}
        />
      )}

      {!isModelPreview && (
        <PreviewDropZone
          pageId={pageId}
          rowId={rowId}
          elementId={element.id}
          collection={collection}
          placement="right"
          onOpenElementPicker={onOpenElementPicker}
        />
      )}

      {/* ---------- FLOATING TOOLBAR (selected element only) ---------- */}

      {isSelected && (
        <div
          className="element-floating-toolbar"
          onClick={(event) => event.stopPropagation()}
        >
          {/* Drag using toolbar */}
          <button
            ref={setActivatorNodeRef}
            {...listeners}
            {...attributes}
            type="button"
            title="Drag field"
            aria-label="Drag field"
            className="element-toolbar-button element-drag-handle"
            data-drag-handle
          >
            <Icon source={DragHandleIcon} />
          </button>

          {/* Toggle element width (50% <-> 100%) */}
          <button
            type="button"
            title={
              columnWidth === 50
                ? "Set full width"
                : "Set half width"
            }
            aria-label={
              columnWidth === 50
                ? "Set full width"
                : "Set half width"
            }
            className="element-toolbar-button"
            onClick={() => {
              onChangeElement?.({
                ...element,
                columnWidth: columnWidth === 50 ? 100 : 50,
              });
            }}
          >
            <Icon source={LayoutColumns3Icon} />
          </button>

          {/* Duplicate field */}
          <button
            type="button"
            title="Duplicate field"
            aria-label="Duplicate field"
            className="element-toolbar-button"
            onClick={() => onDuplicateElement?.(element)}
          >
            <Icon source={DuplicateIcon} />
          </button>

          {/* Hide / Show field */}
          <button
            type="button"
            title={isHidden ? "Show field" : "Hide field"}
            aria-label={isHidden ? "Show field" : "Hide field"}
            className="element-toolbar-button"
            onClick={() => onToggleElementVisibility?.(element)}
          >
            <Icon source={isHidden ? ViewIcon : HideIcon} />
          </button>

          {/* Delete field */}
          <button
            type="button"
            title="Delete field"
            aria-label="Delete field"
            className="element-toolbar-button element-toolbar-button--delete"
            onClick={() => onDeleteElement?.(element)}
          >
            <Icon source={DeleteIcon} />
          </button>
        </div>
      )}

      {/* ---------- THE ACTUAL RENDERED FIELD ---------- */}
      <div
        className="preview-field-interaction-blocker" onFocusCapture={handlePreviewFocus}>
        <PreviewField
          element={element}
          pages={pages}
          onChange={onFieldChange}
          products={products}
          productsLoading={productsLoading}
          isModelPreview={isModelPreview}
          error={error}
          savedValue={savedValue}
        />
      </div>
      {/* This shows the error for the field that has an error. */}
      {error && (
        <div
          role="alert"
          style={{
            color: "#D72C0D",
            fontSize: "13px",
            marginTop: "4px",
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}


// =====================================================================
// 5. FIXED PREVIEW ELEMENT
// Used for the page Header and Footer. They are selectable but
// NOT draggable, and have no drop zones.
// =====================================================================

function FixedPreviewElement({
  element,
  pages = [],
  activePageId,
  selectedElementId,
  onSelectElement,
  products = [],
  isFirstCustomerPage,
  isLastCustomerPage,
  productsLoading = false,
  isModelPreview = false,

  // Identifies the page when this is a custom header/footer.
  // null means this is the shared header/footer.
  selectionPageId = null,

  // Footer navigation actions
  onPrevious,
  onNext,
  onReset,
  onSubmit,
}) {
  if (!element) return null;

  // Now clicking the footer in editor mode selects it,
  // but clicking the footer in customer preview mode
  // will not open its settings.
  const isSelected =
    !isModelPreview && element.id === selectedElementId;

  const type = String(element.type || "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const isHeader = type === "form_header";
  const isFooter = type === "form_footer";

  return (
    <div
      className={[
        "preview-element",
        "preview-fixed-element",
        element.customClass || "",
        isSelected ? "preview-element--selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerDownCapture={() => {
        if (!isModelPreview) {
          console.log("HEADER/FOOTER SELECTED:", {
            elementId: element.id,
            elementType: element.type,
            selectionPageId,
          });

          onSelectElement?.(element, selectionPageId);
        }
      }}
      style={{
        cursor: "pointer",

        // Fixed spacing for header and footer.
        marginTop: isHeader || isFooter ? "20px" : undefined,
        marginBottom: isHeader || isFooter ? "30px" : undefined,
      }}
    >
      <PreviewField
        element={element}
        pages={pages}
        activePageId={activePageId}
        products={products}
        productsLoading={productsLoading}
        isModelPreview={isModelPreview}
        onPrevious={onPrevious}
        onNext={onNext}
        onReset={onReset}
        onSubmit={onSubmit}
        isFirstCustomerPage={isFirstCustomerPage}
        isLastCustomerPage={isLastCustomerPage}
      />
    </div>
  );
}


// =====================================================================
// 6. PREVIEW ROOT DROP AREA
// The whole page content area is a drop target for root
// (standalone, full-width) elements.
// =====================================================================

function PreviewRootDropArea({ pageId, children }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `preview-root-drop-${pageId}`,
    data: {
      type: "rootDrop",
      pageId,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={`preview-root-drop-area ${isOver ? "preview-root-drop-area--active" : ""
        }`}
    >
      {children}
    </div>
  );
}


const getPreviewRowItemDragId = (item, index) => {
  if (
    item &&
    typeof item === "object" &&
    item.id != null
  ) {
    return `field-${item.id}`;
  }

  if (typeof item === "string") {
    return `field-${encodeURIComponent(
      item.trim().toLowerCase()
    )}`;
  }

  const fieldName =
    item?.name ||
    item?.label ||
    item?.type;

  if (fieldName) {
    return `field-${encodeURIComponent(
      String(fieldName).trim().toLowerCase()
    )}`;
  }

  return `field-index-${index}`;
};

// =====================================================================
// 7. LIVE PREVIEW (default export)
// =====================================================================


export default function LivePreview({
  pages = [],
  activePageId,
  header,
  footer,
  formAppearance = {},
  selectedElementId,
  onSelectElement,
  onDuplicateElement,
  onToggleElementVisibility,
  onDeleteElement,
  onOpenElementPicker,
  onChangeElement,
  products = [],
  productsLoading = false,
  isMobilePreview = false,
  isModelPreview = false,
}) {
  // ---------------------------------------------------------------
  // APPEARANCE SETTINGS
  // ---------------------------------------------------------------

  const {
    theme = "classic",
    formLayout = "inline",
    cardStyle = false,
    fontFamily = "Roboto",
    formWidth = 600,
    colorScheme = "default",
    fieldStyle = "material-filled",
    textSize = "medium",
    imagePosition = "none",
    formImage = null,
    imageWidth = 40,
    backgroundImage = null,
    backgroundPosition = "middle",
    // ...existing keys
    popupButtonStyle = "floating",
    popupButtonPosition = "bottom-right",
    popupButtonIcon = "EmailIcon",
    popupButtonText = "",
  } = formAppearance || {};

  // Support both a URL string and the Shopify image object.
  const formImageUrl =
    typeof formImage === "string"
      ? formImage
      : formImage?.url;

  // Background image URL
  const backgroundImageUrl =
    typeof backgroundImage === "string"
      ? backgroundImage
      : backgroundImage?.url;

  // Background image position
  const backgroundPositionValue = {
    top: "center top",
    middle: "center center",
    bottom: "center bottom",
  }[backgroundPosition] || "center center";

  // Only display the image when a valid position and URL exist.
  const shouldShowFormImage =
    imagePosition !== "none" && Boolean(formImageUrl);

  const formImageAlt =
    typeof formImage === "object"
      ? formImage?.alt || formImage?.filename || "Form image"
      : "Form image";

  const activeColorScheme = getActiveColorScheme(formAppearance);

  console.log("ACTIVE COLOR SCHEME:", activeColorScheme);
  console.log("FORM APPEARANCE:", formAppearance);

  console.log("ACTIVE SCHEME DEBUG:", {
    selectedScheme: formAppearance?.colorScheme,
    schemeButtonColor: activeColorScheme?.button,
  });

  const isDefaultWhiteScheme =
    !formAppearance?.colorScheme ||
    formAppearance.colorScheme === "default";

  const inputBackground = isDefaultWhiteScheme
    ? "#ECECEC"
    : getLighterColor(activeColorScheme.background, 12);

  // ---------------------------------------------------------------
  // SELECTED ELEMENT DEBUG
  // ---------------------------------------------------------------

  const selectedElement = [
    header,
    footer,

    ...pages.flatMap((page) => [
      page.header,
      page.footer,

      ...(page.rows ?? []).flatMap((row) => [
        ...(row.fields ?? []),
        ...(row.elements ?? []),
      ]),

      ...(page.rootElements ?? []),
    ]),
  ].find((element) => element?.id === selectedElementId);

  const selectedElementGroup = selectedElement
    ? getElementSettingsType(selectedElement.type)
    : null;

  console.log("========== SELECTED ELEMENT ==========");
  console.log("Element ID:", selectedElementId);
  console.log("Element Type:", selectedElement?.type);
  console.log("Element Group:", selectedElementGroup);
  console.log("Complete Element:", selectedElement);
  console.log("=======================================");

  // ---------------------------------------------------------------
  // STATES
  // ---------------------------------------------------------------

  const [validationErrors, setValidationErrors] = React.useState({});
  const [formValues, setFormValues] = React.useState({});
  const [isSubmitted, setIsSubmitted] = React.useState(false);
  const isPopupLayout = formLayout === "popup";
  const [isPopupOpen, setIsPopupOpen] = React.useState(false);

  const popupIconSource =
    PolarisIcons[popupButtonIcon] || PolarisIcons.EmailIcon;

  // Start closed whenever the layout or editor/customer mode changes
  React.useEffect(() => {
    setIsPopupOpen(false);
  }, [formLayout, isModelPreview]);

  // In the editor, selecting an element (e.g. from the Elements tab) opens the popup
  React.useEffect(() => {
    if (!isModelPreview && isPopupLayout && selectedElementId) {
      setIsPopupOpen(true);
    }
  }, [selectedElementId, isPopupLayout, isModelPreview]);

  const closePopup = () => {
    setIsPopupOpen(false);
    if (!isModelPreview) onSelectElement?.(null, null);
  };

  const popupButton = (
    <button
      type="button"
      className={[
        "preview-popup-button",
        `preview-popup-button--${popupButtonStyle}`,
        `preview-popup-button--${popupButtonPosition}`,
        popupButtonText ? "preview-popup-button--has-text" : "",
      ].filter(Boolean).join(" ")}
      onPointerDownCapture={(e) => e.stopPropagation()}
      onClick={() => setIsPopupOpen((open) => !open)}
      aria-label={popupButtonText || "Open form"}
    >
      <Icon source={popupIconSource} />
      {popupButtonText && <span>{popupButtonText}</span>}
    </button>
  );

  // ---------------------------------------------------------------
  // HANDLE CUSTOMER FIELD CHANGES
  // ---------------------------------------------------------------

  const handleFieldChange = (fieldId, nextValue) => {
    setFormValues((previousValues) => ({
      ...previousValues,
      [fieldId]: nextValue,
    }));

    setValidationErrors((previousErrors) => {
      if (!previousErrors[fieldId]) {
        return previousErrors;
      }

      const updatedErrors = { ...previousErrors };
      delete updatedErrors[fieldId];

      return updatedErrors;
    });
  };

  React.useEffect(() => {
    console.log("Customer answers:", formValues);
  }, [formValues]);

  const previewRef = React.useRef(null);

  React.useEffect(() => {
    if (isModelPreview || !selectedElementId) return;

    const handleOutsideClick = (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      if (target.closest(".preview-element")) return;
      if (target.closest(".element-floating-toolbar")) return;
      if (target.closest(".Polaris-Popover")) return;
      if (target.closest(".template-editor__settings")) return;

      console.log("OUTSIDE CLICK - CLEAR SELECTION");

      onSelectElement?.(null, null);
    };

    document.addEventListener("pointerdown", handleOutsideClick, true);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick, true);
    };
  }, [selectedElementId, isModelPreview, onSelectElement]);

  // ---------------------------------------------------------------
  // CUSTOMER PAGE NAVIGATION
  // ---------------------------------------------------------------

  const [currentCustomerPageIndex, setCurrentCustomerPageIndex] =
    React.useState(0);

  React.useEffect(() => {
    setFormValues({});
    setValidationErrors({});
    setIsSubmitted(false);
    setCurrentCustomerPageIndex(0);
  }, [isModelPreview]);

  const customerPages = pages.filter(
    (page) => page.visible !== false
  );

  const currentCustomerPage =
    customerPages[currentCustomerPageIndex];

  const isFirstCustomerPage = currentCustomerPageIndex === 0;

  const isLastCustomerPage =
    currentCustomerPageIndex === customerPages.length - 1;

  React.useEffect(() => {
    setCurrentCustomerPageIndex((previousIndex) =>
      Math.min(
        Math.max(0, previousIndex),
        Math.max(0, customerPages.length - 1)
      )
    );
  }, [customerPages.length]);

  const handlePreviousPage = () => {
    setCurrentCustomerPageIndex((previousIndex) =>
      Math.max(0, previousIndex - 1)
    );
  };

  const handleNextPage = () => {
    const isPageValid = validatePage(currentCustomerPage);

    if (!isPageValid) {
      return;
    }

    setCurrentCustomerPageIndex((previousIndex) =>
      Math.min(customerPages.length - 1, previousIndex + 1)
    );
  };

  React.useEffect(() => {
    console.log(
      "page index now:",
      currentCustomerPageIndex,
      customerPages.map((page) => page.id)
    );
  }, [currentCustomerPageIndex]);

  const handleResetForm = () => {
    setFormValues({});
    setIsSubmitted(false);
    setCurrentCustomerPageIndex(0);
  };

  // ---------------------------------------------------------------
  // SUBMIT FORM
  // ---------------------------------------------------------------

  const handleSubmitForm = () => {
    const allFields = getCustomerFields();
    const allErrors = {};

    allFields.forEach((field) => {
      const error = validateElement(
        field,
        formValues[field.id]
      );

      if (error) {
        allErrors[field.id] = error;
      }
    });

    setValidationErrors(allErrors);

    if (Object.keys(allErrors).length > 0) {
      const firstInvalidPageIndex = customerPages.findIndex((page) => {
        const pageFields = getCustomerFields(page);

        return pageFields.some(
          (field) => allErrors[field.id]
        );
      });

      if (firstInvalidPageIndex !== -1) {
        setCurrentCustomerPageIndex(firstInvalidPageIndex);
      }

      return;
    }

    setIsSubmitted(true);

    console.log("Form submitted:", formValues);
  };

  // ---------------------------------------------------------------
  // CHECK WHETHER AN ELEMENT SHOULD BE RENDERED
  // ---------------------------------------------------------------

  const shouldRenderElement = (element) => {
    const type = String(element?.type || "")
      .toLowerCase()
      .trim()
      .replace(/[\s-]+/g, "_");

    if (type === "divider" && element.hideDivider) {
      return false;
    }

    return element.visible !== false;
  };

  // ---------------------------------------------------------------
  // PAGE-SPECIFIC HEADER AND FOOTER
  // ---------------------------------------------------------------

  const getPageHeader = (page) => {
    return page.useCustomHeader === true
      ? page.header
      : header;
  };

  const getPageFooter = (page) => {
    return page.useCustomFooter === true
      ? page.footer
      : footer;
  };

  // ---------------------------------------------------------------
  // GET ALL CUSTOMER-FACING FIELDS THAT NEED VALIDATION
  // ---------------------------------------------------------------

  const getCustomerFields = (pageToCollect = null) => {
    const pagesToCollect = pageToCollect
      ? [pageToCollect]
      : customerPages;

    const nonInputTypes = [
      "heading",
      "paragraph",
      "html",
      "divider",
      "form_header",
      "form_footer",
      "hidden",
    ];

    const customerFields = [];

    pagesToCollect.forEach((page) => {
      if (page.visible === false) {
        return;
      }

      (page.rows || []).forEach((row) => {
        if (row.visible === false) {
          return;
        }

        const rowElements = [
          ...(row.fields || []),
          ...(row.elements || []),
        ];

        rowElements.forEach((element) => {
          const type = String(element?.type || "")
            .toLowerCase()
            .trim()
            .replace(/[\s-]+/g, "_");

          if (!element?.id) return;
          if (!shouldRenderElement(element)) return;
          if (nonInputTypes.includes(type)) return;

          customerFields.push(element);
        });
      });

      (page.rootElements || []).forEach((element) => {
        const type = String(element?.type || "")
          .toLowerCase()
          .trim()
          .replace(/[\s-]+/g, "_");

        if (!element?.id) return;
        if (!shouldRenderElement(element)) return;
        if (nonInputTypes.includes(type)) return;

        customerFields.push(element);
      });
    });

    return customerFields;
  };

  // ---------------------------------------------------------------
  // VALIDATE ALL CUSTOMER-FACING FIELDS ON ONE PAGE
  // ---------------------------------------------------------------

  const validatePage = (page = currentCustomerPage) => {
    if (!page) {
      return true;
    }

    const fields = getCustomerFields(page);
    const pageErrors = {};
    const currentFieldIds = fields.map((field) => field.id);

    fields.forEach((field) => {
      const error = validateElement(
        field,
        formValues[field.id]
      );

      if (error) {
        pageErrors[field.id] = error;
      }
    });

    setValidationErrors((previousErrors) => {
      const updatedErrors = { ...previousErrors };

      currentFieldIds.forEach((fieldId) => {
        delete updatedErrors[fieldId];
      });

      return {
        ...updatedErrors,
        ...pageErrors,
      };
    });

    return Object.keys(pageErrors).length === 0;
  };

  // ---------------------------------------------------------------
  // RENDER ONE DRAGGABLE ELEMENT
  // ---------------------------------------------------------------

  const renderPreviewElement = ({
    element,
    page,
    rowId,
    collection,
    key,
  }) => (
    <DraggablePreviewElement
      key={key}
      element={element}
      onFieldChange={handleFieldChange}
      pageId={page.id}
      pages={pages}
      rowId={rowId}
      collection={collection}
      selectedElementId={selectedElementId}
      onSelectElement={onSelectElement}
      onDuplicateElement={onDuplicateElement}
      onToggleElementVisibility={onToggleElementVisibility}
      onDeleteElement={onDeleteElement}
      onOpenElementPicker={onOpenElementPicker}
      onChangeElement={onChangeElement}
      products={products}
      productsLoading={productsLoading}
      isModelPreview={isModelPreview}
      error={validationErrors[element.id]}
      savedValue={formValues[element.id]}
    />
  );

  const renderRootElement = (element, page) =>
    renderPreviewElement({
      element,
      page,
      rowId: null,
      collection: "rootElements",
      key: element.id,
    });

  // ---------------------------------------------------------------
  // MAIN RENDER
  // ---------------------------------------------------------------

  return (
    <div
      className={[
        `live-preview live-preview--${theme}`,
        `live-preview--layout-${formLayout}`,
        isPopupLayout && isPopupOpen ? "live-preview--popup-open" : "",
        `live-preview--color-${colorScheme}`,
        `live-preview--field-${fieldStyle}`,
        `live-preview--text-${textSize}`,
        `live-preview--image-${imagePosition}`,
        cardStyle ? "live-preview--card" : "",
        isMobilePreview ? "live-preview--mobile-preview" : "",
        isModelPreview ? "live-preview--customer" : "live-preview--editor",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        width: "100%",
        maxWidth: "none",
        fontFamily: `"${fontFamily}", sans-serif`,
        minWidth: 0,
        margin: 0,

        "--form-width": `${formWidth}px`,
        "--form-image-width": `${Math.min(
          100,
          Math.max(1, Number(imageWidth) || 40)
        )}%`,

        "--scheme-background": activeColorScheme.background,
        "--scheme-input-background": inputBackground,
        "--scheme-text": activeColorScheme.text,
        "--scheme-button": activeColorScheme.button,
        "--scheme-button-label": activeColorScheme.buttonLabel,
        "--scheme-outline-button": activeColorScheme.outlineButton,
      }}
    >
      <div
        className="live-preview__body"
        onClick={(e) => {
          if (isPopupLayout && isPopupOpen && e.target === e.currentTarget) {
            closePopup();
          }
        }}
      >
      {/* Inline button style: shown in the page while the popup is closed */}
{isPopupLayout &&
    popupButtonStyle === "inline" && (
        <div
            className={`preview-popup-button-inline preview-popup-button-inline--${popupButtonPosition}`}
        >
            {popupButton}
        </div>
    )}

  <div className="live-preview__form">
    {isPopupLayout && (
      <button
        type="button"
        className="preview-popup-close"
        aria-label="Close"
        onPointerDownCapture={(e) => e.stopPropagation()}
        onClick={closePopup}
      >
        <Icon source={XIcon} />
      </button>
    )}

          {/* BACKGROUND IMAGE IS ONLY BEHIND FORM DATA */}
          <div
            className="live-preview__data"
            style={{
              backgroundImage: backgroundImageUrl
                ? `url("${backgroundImageUrl}")`
                : "none",
              backgroundSize: "cover",
              backgroundPosition: backgroundPositionValue,
              backgroundRepeat: "no-repeat",
            }}
          >

            {/* IMAGE LAYOUT WRAPPER */}
            <div
              className={[
                "live-preview__image-layout",
                `live-preview__image-layout--${imagePosition}`,
                shouldShowFormImage
                  ? "live-preview__image-layout--has-image"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >

              {/* LEFT IMAGE */}
              {shouldShowFormImage && imagePosition === "left" && (
                <div className="live-preview__image">
                  <img
                    src={formImageUrl}
                    alt={formImageAlt}
                  />
                </div>
              )}

              {/* TOP IMAGE */}
              {shouldShowFormImage && imagePosition === "top" && (
                <div className="live-preview__image">
                  <img
                    src={formImageUrl}
                    alt={formImageAlt}
                  />
                </div>
              )}

              {/* FORM CONTENT */}
              <div className="live-preview__content">

                {/* =========================================
                    PAGE CONTENT
                ========================================= */}

                {(
                  isModelPreview
                    ? currentCustomerPage
                      ? [currentCustomerPage]
                      : []
                    : pages.filter(
                      (page) =>
                        page.visible !== false && page.open
                    )
                ).map((page) => {

                  const visibleRows = (page.rows ?? [])
                    .filter((row) => row.visible !== false)
                    .map((row) => {
                      const combinedItems = [
                        ...(row.fields ?? []).map((field, index) => ({
                          element: field,
                          collection: "fields",
                          dragId: getPreviewRowItemDragId(field, index),
                        })),

                        ...(row.elements ?? []).map((element) => ({
                          element,
                          collection: "elements",
                          dragId: `element-${element.id}`,
                        })),
                      ].filter(({ element }) =>
                        shouldRenderElement(element)
                      );

                      const savedOrder = row.itemOrder ?? [];

                      combinedItems.sort((a, b) => {
                        const indexA = savedOrder.indexOf(a.dragId);
                        const indexB = savedOrder.indexOf(b.dragId);

                        if (indexA === -1 && indexB === -1) return 0;
                        if (indexA === -1) return 1;
                        if (indexB === -1) return -1;

                        return indexA - indexB;
                      });

                      return {
                        row,
                        rowItems: combinedItems,
                      };
                    })
                    .filter(({ rowItems }) => rowItems.length > 0);

                  const renderedRowIds = new Set(
                    visibleRows.map(({ row }) => String(row.id))
                  );

                  const pageHeader = getPageHeader(page);
                  const pageFooter = getPageFooter(page);

                  console.log("PAGE HEADER DEBUG:", {
                    pageId: page.id,
                    pageTitle: page.title,
                    useCustomHeader: page.useCustomHeader,
                    hasPageHeader: Boolean(page.header),
                    pageHeaderId: page.header?.id,
                    sharedHeaderId: header?.id,
                    isCustomHeader:
                      page.useCustomHeader === true &&
                      Boolean(page.header),
                  });

                  const isCustomHeader = page.useCustomHeader === true;
                  const isCustomFooter = page.useCustomFooter === true;

                  return (
                    <div
                      key={page.id}
                      className="preview-page"
                    >

                      {/* PAGE HEADER */}
                      {pageHeader &&
                        pageHeader.visible !== false &&
                        pageHeader.showHeader !== false && (
                          <FixedPreviewElement
                            element={pageHeader}
                            pages={pages}
                            activePageId={page.id}
                            selectedElementId={selectedElementId}
                            onSelectElement={onSelectElement}
                            products={products}
                            productsLoading={productsLoading}
                            isModelPreview={isModelPreview}
                            selectionPageId={
                              isCustomHeader ? page.id : null
                            }
                          />
                        )}

                      {/* PAGE CONTENT */}
                      <PreviewRootDropArea pageId={page.id}>
                        <BlockStack>

                          {/* ROWS */}
                          {visibleRows.map(
                            ({ row, rowItems }, index, allRows) => (
                              <React.Fragment key={row.id}>

                                {!isModelPreview && (
                                  <PreviewRowInsert
                                    pageId={page.id}
                                    rowId={row.id}
                                    placement="before"
                                    onOpenElementPicker={onOpenElementPicker}
                                  />
                                )}

                                {/* ROOT ELEMENTS BEFORE ROW */}
                                {(page.rootElements ?? [])
                                  .filter(
                                    (element) =>
                                      shouldRenderElement(element) &&
                                      String(element.insertBeforeRowId) ===
                                      String(row.id)
                                  )
                                  .map((element) =>
                                    renderRootElement(element, page)
                                  )}

                                {/* ROW */}
                                <div className="preview-row">
                                  <div
                                    className="preview-row-grid"
                                    style={{
                                      "--preview-column-count": rowItems.length,
                                    }}
                                  >
                                    {rowItems.map(
                                      ({ element, collection }) =>
                                        renderPreviewElement({
                                          element,
                                          page,
                                          rowId: row.id,
                                          collection,
                                          key: `${collection}-${element.id}`,
                                        })
                                    )}
                                  </div>
                                </div>

                                {/* ROOT ELEMENTS AFTER ROW */}
                                {(page.rootElements ?? [])
                                  .filter(
                                    (element) =>
                                      shouldRenderElement(element) &&
                                      String(element.insertAfterRowId) ===
                                      String(row.id)
                                  )
                                  .map((element) =>
                                    renderRootElement(element, page)
                                  )}

                                {/* ADD AFTER LAST ROW */}
                                {!isModelPreview &&
                                  index === allRows.length - 1 && (
                                    <PreviewRowInsert
                                      pageId={page.id}
                                      rowId={row.id}
                                      placement="after"
                                      onOpenElementPicker={onOpenElementPicker}
                                    />
                                  )}

                              </React.Fragment>
                            )
                          )}

                          {/* ROOT ELEMENTS */}
                          <BlockStack gap="100">
                            {(page.rootElements ?? [])
                              .filter((element) => {
                                if (!shouldRenderElement(element)) {
                                  return false;
                                }

                                const anchorId =
                                  element.insertBeforeRowId ||
                                  element.insertAfterRowId;

                                if (!anchorId) {
                                  return true;
                                }

                                return !renderedRowIds.has(
                                  String(anchorId)
                                );
                              })
                              .map((element) =>
                                renderRootElement(element, page)
                              )}
                          </BlockStack>

                        </BlockStack>
                      </PreviewRootDropArea>

                      {/* PAGE FOOTER */}
                      {pageFooter &&
                        pageFooter.visible !== false && (
                          <FixedPreviewElement
                            element={pageFooter}
                            pages={pages}
                            activePageId={page.id}
                            selectedElementId={selectedElementId}
                            onSelectElement={onSelectElement}
                            products={products}
                            productsLoading={productsLoading}
                            isModelPreview={isModelPreview}
                            selectionPageId={
                              isCustomFooter ? page.id : null
                            }
                            isFirstCustomerPage={isFirstCustomerPage}
                            isLastCustomerPage={isLastCustomerPage}
                            onPrevious={handlePreviousPage}
                            onNext={handleNextPage}
                            onReset={handleResetForm}
                            onSubmit={handleSubmitForm}
                          />
                        )}

                    </div>
                  );
                })}

              </div>

              {/* RIGHT IMAGE */}
              {shouldShowFormImage && imagePosition === "right" && (
                <div className="live-preview__image">
                  <img
                    src={formImageUrl}
                    alt={formImageAlt}
                  />
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
      {isPopupLayout && popupButtonStyle === "floating" && popupButton}
    </div>
  );
}
