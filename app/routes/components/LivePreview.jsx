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
//   2. Shared helpers and constants
//   3. PreviewDropZone
//   4. PreviewRowInsert
//   5. DraggablePreviewElement
//   6. FixedPreviewElement
//   7. PreviewRootDropArea
//   8. getPreviewRowItemDragId
//   9. LivePreview
// =====================================================================


// =====================================================================
// 1. IMPORTS
// =====================================================================

import React from "react";

import { BlockStack, Icon } from "@shopify/polaris";

import * as PolarisIcons from "@shopify/polaris-icons";
import {
  DragHandleIcon,
  LayoutColumns3Icon,
  DuplicateIcon,
  HideIcon,
  ViewIcon,
  DeleteIcon,
  XIcon,
} from "@shopify/polaris-icons";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import "./LivePreview.css";

import PreviewField from "./PreviewField";
import { validateElement } from "./elementValidation.js";
import { getElementSettingsType } from "../components/elementsettings/utils/elementSettingsConfig";
import { getActiveColorScheme } from "../components/elementsettings/utils/getActiveColorScheme.js";
import { getAdaptiveColor } from "../components/elementsettings/utils/getLighterColor";
import { ELEMENT_TYPES } from "../../utils/elementsConfig.js";
import DOMPurify from "isomorphic-dompurify";
import { useSearchParams } from "react-router";


// =====================================================================
// 2. SHARED HELPERS AND CONSTANTS
// =====================================================================

// Normalises an element type: "Form Footer" / "form-footer" -> "form_footer"
const normalizeType = (type) =>
  String(type || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

// Interactive controls that must not steal focus / run in editor mode.
const INTERACTIVE_CONTROLS =
  "input, textarea, select, button, [role='combobox'], [contenteditable='true']";

// Editor-only UI that must not trigger selection or dragging.
const EDITOR_UI =
  ".preview-drop-zone, .element-floating-toolbar, .Polaris-Popover";

// Elements that are shown to the customer but collect no answer.
const NON_INPUT_TYPES = [
  "heading",
  "paragraph",
  "html",
  "divider",
  "form_header",
  "form_footer",
  "hidden",
];

// Check whether an element should be rendered at all.
const shouldRenderElement = (element) => {
  if (normalizeType(element?.type) === "divider" && element.hideDivider) {
    return false;
  }

  return element.visible !== false;
};

// Customer-facing field that needs validation.
const isCustomerInput = (element) =>
  Boolean(element?.id) &&
  shouldRenderElement(element) &&
  !NON_INPUT_TYPES.includes(normalizeType(element.type));

// Returns { [fieldId]: errorMessage } for the given fields.
const getFieldErrors = (fields, formValues) => {
  const errors = {};

  fields.forEach((field) => {
    const error = validateElement(field, formValues[field.id]);

    if (error) {
      errors[field.id] = error;
    }
  });

  return errors;
};


// =====================================================================
// 3. PREVIEW DROP ZONE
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

  // Clicking the line or the "+" button opens the element picker.
  const openPicker = (event) => {
    event.stopPropagation();

    onOpenElementPicker?.(
      { pageId, rowId, elementId, collection, placement },
      event
    );
  };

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
      <span className="preview-drop-line" onClick={openPicker} />

      <button
        type="button"
        className="preview-insert-button"
        aria-label={`Insert element ${placement}`}
        title={`Add element ${placement}`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={openPicker}
      >
        +
      </button>
    </div>
  );
}


// =====================================================================
// 4. PREVIEW ROW INSERT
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

  // Clicking the line or the "+" button opens the element picker.
  const openPicker = (event) => {
    event.stopPropagation();

    onOpenElementPicker?.(
      { pageId, rowId, placement, collection: "rows" },
      event
    );
  };

  return (
    <div
      ref={setNodeRef}
      className={`preview-row-insert ${isOver ? "preview-row-insert--active" : ""}`}
    >
      <span
        className="preview-row-insert__line"
        onClick={openPicker}
        style={{ cursor: "pointer" }}
      />

      <button
        type="button"
        className="preview-insert-button"
        title="Add element between rows"
        aria-label="Add element between rows"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={openPicker}
      >
        +
      </button>
    </div>
  );
}


// =====================================================================
// 5. DRAGGABLE PREVIEW ELEMENT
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
  // The editor's selection toolbar never appears in customer preview.
  const isSelected = !isModelPreview && element.id === selectedElementId;

  const isHidden = element.visible === false;
  const elementTypeConfig = ELEMENT_TYPES.find(
    (item) => item.type === element.type
  );

  // Drag behavior for this element.
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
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
  // EDITOR-MODE EVENT HANDLERS
  // Dragging starts from anywhere on the element, except from
  // interactive controls and editor UI.
  // ---------------------------------------------------------------

  // Select the field before its child control handles the pointer.
  // Do not preventDefault here: DnD Kit needs the pointer event.
  const handlePreviewPointerDownCapture = (event) => {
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
    if (target.closest(EDITOR_UI)) return;

    onSelectElement?.(element, pageId);
  };

  // Prevent editor controls from keeping keyboard focus.
  // This does not cancel the earlier pointer event used by DnD Kit.
  const handlePreviewMouseDown = (event) => {
    if (isModelPreview) return;

    const target = event.target;

    if (!(target instanceof Element)) return;

    if (target.closest(INTERACTIVE_CONTROLS)) {
      event.preventDefault();
    }
  };

  // Remove focus if a control receives it through another interaction.
  const handlePreviewFocus = (event) => {
    if (isModelPreview) return;

    const target = event.target;

    if (!(target instanceof HTMLElement)) return;

    if (target.matches(INTERACTIVE_CONTROLS)) {
      target.blur();
    }
  };

  // Start dragging from anywhere inside the preview field.
  const handlePreviewPointerDown = (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;
    if (target.closest(EDITOR_UI)) return;

    listeners?.onPointerDown?.(event);
  };

  // Prevent editor-mode controls from executing customer-facing actions.
  const handlePreviewClick = (event) => {
    if (isModelPreview) return;

    const target = event.target;

    if (!(target instanceof Element)) return;
    if (target.closest(EDITOR_UI)) return;

    if (target.closest(INTERACTIVE_CONTROLS)) {
      event.preventDefault();
    }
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
    zIndex: isDragging ? 100 : undefined,
    opacity: isDragging ? 0.45 : 1,
    "--element-column-width": `${columnWidth}%`,
    flex: `0 1 ${columnWidth}%`,
    width: `${columnWidth}%`,
    minWidth: 0,
    boxSizing: "border-box",
  };

  // Standalone/root elements can also be inserted above and below.
  const dropPlacements =
    rowId === null
      ? ["top", "bottom", "left", "right"]
      : ["left", "right"];

  const widthToggleLabel =
    columnWidth === 50 ? "Set full width" : "Set half width";

  return (
    <div
      ref={setNodeRef}
      onPointerDownCapture={handlePreviewPointerDownCapture}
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
      {!isModelPreview &&
        dropPlacements.map((placement) => (
          <PreviewDropZone
            key={placement}
            pageId={pageId}
            rowId={rowId}
            elementId={element.id}
            collection={collection}
            placement={placement}
            onOpenElementPicker={onOpenElementPicker}
          />
        ))}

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
            title={widthToggleLabel}
            aria-label={widthToggleLabel}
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
      <div className="preview-field-interaction-blocker">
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
// 6. FIXED PREVIEW ELEMENT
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

  // Clicking the header/footer in editor mode selects it,
  // but in customer preview mode it does not open its settings.
  const isSelected = !isModelPreview && element.id === selectedElementId;

  const type = normalizeType(element.type);
  const isHeaderOrFooter = type === "form_header" || type === "form_footer";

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
        marginTop: isHeaderOrFooter && element.type === "form_footer"
          ? "10px"
          : undefined,
        marginBottom: isHeaderOrFooter && element.type === "form_header"
          ? "10px"
          : undefined,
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
// 7. PREVIEW ROOT DROP AREA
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
      className={`preview-root-drop-area ${isOver ? "preview-root-drop-area--active" : ""}`}
    >
      {children}
    </div>
  );
}


// =====================================================================
// 8. ROW ITEM DRAG ID
// Builds the id used in row.itemOrder for an item of row.fields.
// =====================================================================

const getPreviewRowItemDragId = (item, index) => {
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


// =====================================================================
// 9. LIVE PREVIEW (default export)
// =====================================================================

export default function LivePreview({
  pages = [],
  header,
  footer,
  formAppearance = {},
  afterSubmit = {},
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
    // POPUP BUTTON SETTINGS
    popupButtonStyle = "floating",
    popupButtonPosition = "bottom-right",
    popupButtonIcon = "EmailIcon",
    popupButtonText = "",
    // FLOATING LAYOUT SETTINGS
    floatingButtonPosition = "bottom-right",
    floatingButtonIcon = "EmailIcon",
    floatingButtonText = "",
  } = formAppearance || {};

  // Support both a URL string and the Shopify image object.
  const formImageUrl =
    typeof formImage === "string" ? formImage : formImage?.url;

  const backgroundImageUrl =
    typeof backgroundImage === "string"
      ? backgroundImage
      : backgroundImage?.url;

  const backgroundPositionValue =
    {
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
    : getAdaptiveColor(activeColorScheme.background, 12);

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

  // Form image (placed left / top before the content, right after it).
  const formImageNode = shouldShowFormImage && (
    <div className="live-preview__image">
      <img src={formImageUrl} alt={formImageAlt} />
    </div>
  );

  // ---------------------------------------------------------------
  // STATES
  // ---------------------------------------------------------------
  //success message preview.
  const [afterSubmitPreview, setAfterSubmitPreview] = React.useState(null);
  // state that handle the user submit form ai
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState("");
  const [showSuccessMessage, setShowSuccessMessage] = React.useState(true);
  const [validationErrors, setValidationErrors] = React.useState({});
  const [formValues, setFormValues] = React.useState({});
  const [currentCustomerPageIndex, setCurrentCustomerPageIndex] =
    React.useState(0);
  const [isPopupOpen, setIsPopupOpen] = React.useState(false);
  const [searchParams] = useSearchParams();
  const formId = searchParams.get("formId");
  console.log(formId)
  // after submit values 
  const successTitle =
    afterSubmit?.title ||
    "Thank you!";

  const successMessage =
    afterSubmit?.message ||
    "Your form has been submitted successfully.";

  const redirectUrl = afterSubmit?.redirectUrl || "";

  const isPopupLayout = formLayout === "popup";
  const isFloatingLayout = formLayout === "float";

  // Both layouts open the form as a centered overlay.
  const isOverlayLayout = isPopupLayout || isFloatingLayout;

  // Select the correct button settings for the active layout.
  const activeButtonStyle = isFloatingLayout
    ? "floating"
    : popupButtonStyle;

  const activeButtonPosition = isFloatingLayout
    ? floatingButtonPosition
    : popupButtonPosition;

  const activeButtonIcon = isFloatingLayout
    ? floatingButtonIcon
    : popupButtonIcon;

  const activeButtonText = isFloatingLayout
    ? floatingButtonText
    : popupButtonText;

  const popupIconSource =
    PolarisIcons[activeButtonIcon] || PolarisIcons.EmailIcon;

  // Start closed whenever the layout or editor/customer mode changes.
  React.useEffect(() => {
    setIsPopupOpen(false);
  }, [formLayout, isModelPreview]);

  // In the editor, selecting an element (e.g. from the Elements tab) opens the popup.
  React.useEffect(() => {
    if (!isModelPreview && isOverlayLayout && selectedElementId) {
      setIsPopupOpen(true);
    }
  }, [selectedElementId, isOverlayLayout, isModelPreview]);

  // Reset the customer session when switching editor <-> customer preview.
  React.useEffect(() => {
    setFormValues({});
    setValidationErrors({});
    setCurrentCustomerPageIndex(0);
  }, [isModelPreview]);

  // Clear the selection when clicking outside the preview and settings.
  React.useEffect(() => {
    if (isModelPreview || !selectedElementId) return;

    const handleOutsideClick = (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      if (
        target.closest(
          ".preview-element, .element-floating-toolbar, .Polaris-Popover, .template-editor__settings"
        )
      ) {
        return;
      }

      console.log("OUTSIDE CLICK - CLEAR SELECTION");

      onSelectElement?.(null, null);
    };

    document.addEventListener("pointerdown", handleOutsideClick, true);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick, true);
    };
  }, [selectedElementId, isModelPreview, onSelectElement]);

  // ---------------------------------------------------------------
  // POPUP
  // ---------------------------------------------------------------

  const closePopup = () => {
    setIsPopupOpen(false);
    if (!isModelPreview) onSelectElement?.(null, null);
  };

  const popupButton = (
    <button
      type="button"
      className={[
        "preview-popup-button",
        `preview-popup-button--${activeButtonStyle}`,
        `preview-popup-button--${activeButtonPosition}`,
        activeButtonText ? "preview-popup-button--has-text" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerDownCapture={(e) => e.stopPropagation()}
      onClick={() => setIsPopupOpen((open) => !open)}
      aria-label={activeButtonText || "Open form"}
    >
      {activeButtonStyle === "floating" && (
        <svg
          className={[
            "preview-popup-arrow",
            activeButtonPosition.includes("right")
              ? "preview-popup-arrow--left"
              : "preview-popup-arrow--right",

            activeButtonPosition.startsWith("top")
              ? "preview-popup-arrow--below"
              : "preview-popup-arrow--above",
          ].join(" ")}
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M105 5 C112 25 104 44 89 49 C76 54 67 43 76 34 C87 23 100 38 91 55 C82 73 55 85 17 91"
            stroke="#222222"
            strokeWidth="1.7"
            strokeLinecap="round"
          />

          <path
            d="M29 82 L17 91 L32 94"
            stroke="#222222"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <Icon source={popupIconSource} />
      {activeButtonText && <span>{activeButtonText}</span>}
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

  // ---------------------------------------------------------------
  // CUSTOMER PAGES
  // ---------------------------------------------------------------

  const customerPages = pages.filter((page) => page.visible !== false);

  const currentCustomerPage = customerPages[currentCustomerPageIndex];

  const isFirstCustomerPage = currentCustomerPageIndex === 0;

  const isLastCustomerPage =
    currentCustomerPageIndex === customerPages.length - 1;

  // Keep the page index inside the available pages.
  React.useEffect(() => {
    setCurrentCustomerPageIndex((previousIndex) =>
      Math.min(
        Math.max(0, previousIndex),
        Math.max(0, customerPages.length - 1)
      )
    );
  }, [customerPages.length]);

  React.useEffect(() => {
    console.log(
      "page index now:",
      currentCustomerPageIndex,
      customerPages.map((page) => page.id)
    );
  }, [currentCustomerPageIndex]);

  // ---------------------------------------------------------------
  // GET ALL CUSTOMER-FACING FIELDS THAT NEED VALIDATION
  // (for one page, or for every customer page)
  // ---------------------------------------------------------------

  const getCustomerFields = (pageToCollect = null) => {
    const pagesToCollect = pageToCollect ? [pageToCollect] : customerPages;

    return pagesToCollect
      .filter((page) => page.visible !== false)
      .flatMap((page) => [
        ...(page.rows || [])
          .filter((row) => row.visible !== false)
          .flatMap((row) => [
            ...(row.fields || []),
            ...(row.elements || []),
          ]),

        ...(page.rootElements || []),
      ])
      .filter(isCustomerInput);
  };

  // ---------------------------------------------------------------
  // VALIDATE ALL CUSTOMER-FACING FIELDS ON ONE PAGE
  // ---------------------------------------------------------------

  const validatePage = (page = currentCustomerPage) => {
    if (!page) {
      return true;
    }

    const fields = getCustomerFields(page);
    const pageErrors = getFieldErrors(fields, formValues);

    setValidationErrors((previousErrors) => {
      const updatedErrors = { ...previousErrors };

      fields.forEach((field) => {
        delete updatedErrors[field.id];
      });

      return {
        ...updatedErrors,
        ...pageErrors,
      };
    });

    return Object.keys(pageErrors).length === 0;
  };

  // ---------------------------------------------------------------
  // CUSTOMER PAGE NAVIGATION
  // ---------------------------------------------------------------

  const handlePreviousPage = () => {
    setCurrentCustomerPageIndex((previousIndex) =>
      Math.max(0, previousIndex - 1)
    );
  };

  const handleNextPage = () => {
    if (!validatePage(currentCustomerPage)) {
      return;
    }

    setCurrentCustomerPageIndex((previousIndex) =>
      Math.min(customerPages.length - 1, previousIndex + 1)
    );
  };

  const handleResetForm = () => {
    setFormValues({});
    setCurrentCustomerPageIndex(0);
    setAfterSubmitPreview(null);
  };

  // ---------------------------------------------------------------
  // SUBMIT FORM
  // Validates every page; on failure jumps to the first invalid page.
  // ---------------------------------------------------------------


  const handleSubmitForm = async () => {
    // Only allow submission in customer preview mode.
    if (!isModelPreview || isSubmitting) return;

    // 1. Validate all customer-facing fields.
    const allErrors = getFieldErrors(getCustomerFields(), formValues);

    setValidationErrors(allErrors);
    setSubmitError("");

    if (Object.keys(allErrors).length > 0) {
      const firstInvalidPageIndex = customerPages.findIndex((page) =>
        getCustomerFields(page).some((field) => allErrors[field.id])
      );

      if (firstInvalidPageIndex !== -1) {
        setCurrentCustomerPageIndex(firstInvalidPageIndex);
      }

      return;
    }

    // 2. Check form ID.
    if (!formId) {
      setSubmitError("Form ID is missing.");
      console.error("Cannot submit: formId is missing.");
      return;
    }

    try {
      setIsSubmitting(true);

      // 3. Send customer answers to the backend API.
      const response = await fetch(
        `/app/api/forms/${encodeURIComponent(formId)}/submit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            answers: formValues,
          }),
        }
      );

      const responseText = await response.text();

      console.log("API status:", response.status);
      console.log("API response:", responseText);

      let result;

      try {
        result = JSON.parse(responseText);
      } catch (error) {
        throw new Error(
          `API returned HTML instead of JSON. Status: ${response.status}`
        );
      }
      // 4. Stop if the API returns an error.
      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to submit the form."
        );
      }

      console.log("Submission saved:", result.submissionId);

      // 5. Execute After Submit only after successful API saving.
      const action = afterSubmit?.action || "clear_form";

      if (action === "clear_form") {
        setFormValues({});
        setValidationErrors({});
        setCurrentCustomerPageIndex(0);
        setAfterSubmitPreview("success");
        setShowSuccessMessage(true);
      } else if (action === "hide_form") {
        setShowSuccessMessage(true);
        setAfterSubmitPreview("success");
      } else if (action === "redirect") {
        const url = redirectUrl.trim();

        if (!url) {
          console.error("Redirect URL is missing.");
          return;
        }

        try {
          const parsedUrl = new URL(url);

          if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            console.error("Invalid redirect URL.");
            return;
          }

          window.location.assign(parsedUrl.href);
        } catch (error) {
          console.error("Invalid redirect URL:", error);
        }
      }
    } catch (error) {
      console.error("Form submission failed:", error);

      setSubmitError(
        error.message || "Something went wrong. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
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

  const successMessageNode = (
    <div className="after-submit-preview">
      <button
        type="button"
        className="after-submit-preview__close"
        onClick={() => setShowSuccessMessage(false)}
        aria-label="Close success message"
      >
        ×
      </button>

      <h3>{successTitle}</h3>

      <div
        className="after-submit-preview__message"
        dangerouslySetInnerHTML={{
          __html: DOMPurify.sanitize(successMessage || ""),
        }}
      />
    </div>
  );
  // ---------------------------------------------------------------
  // MAIN RENDER
  // ---------------------------------------------------------------

  const pagesToRender = isModelPreview
    ? currentCustomerPage
      ? [currentCustomerPage]
      : []
    : pages.filter((page) => page.visible !== false && page.open);

  return (
    <div
      className={[
        `live-preview live-preview--${theme}`,
        `live-preview--layout-${formLayout}`,
        isOverlayLayout && isPopupOpen ? "live-preview--popup-open" : "",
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
          394,
          Math.max(1, (Number(imageWidth) || 40) * Number(formWidth) / 100)
        )}px`,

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
          if (isOverlayLayout && isPopupOpen && e.target === e.currentTarget) {
            closePopup();
          }
        }}
      >
        {/* Inline button style: shown in the page while the popup is closed */}
        {isPopupLayout && popupButtonStyle === "inline" && (
          <div
            className={`preview-popup-button-inline preview-popup-button-inline--${popupButtonPosition}`}
          >
            {popupButton}
          </div>
        )}

        <div className="live-preview__form">
          {isOverlayLayout && isPopupOpen && (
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
              {/* LEFT / TOP IMAGE */}
              {(imagePosition === "left" || imagePosition === "top") &&
                formImageNode}

              {/* FORM CONTENT */}
              <div className="live-preview__content">
                {/* =========================================
                    PAGE CONTENT
                ========================================= */}
                {afterSubmitPreview === "success" &&
                  afterSubmit?.action === "hide_form" ? (
                  // when hide the form 
                  showSuccessMessage ? successMessageNode : null
                ) : (
                  <>
                    {pagesToRender.map((page) => {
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
                          ].filter(({ element }) => shouldRenderElement(element));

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

                      // Custom per-page header/footer, otherwise the shared one.
                      const isCustomHeader = page.useCustomHeader === true;
                      const isCustomFooter = page.useCustomFooter === true;
                      const pageHeader = isCustomHeader ? page.header : header;
                      const pageFooter = isCustomFooter ? page.footer : footer;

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

                      return (
                        <div key={page.id} className="preview-page">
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
                                selectionPageId={isCustomHeader ? page.id : null}
                              />
                            )}

                          {/* PAGE CONTENT */}
                          <PreviewRootDropArea pageId={page.id}>
                            {/* <BlockStack> */}
                            <div className="preview-standalone-elements">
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
                                        {rowItems.map(({ element, collection }) =>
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

                              {/* REMAINING ROOT ELEMENTS */}
                              <div className="preview-remaining-root-elements">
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

                                    return !renderedRowIds.has(String(anchorId));
                                  })
                                  .map((element) =>
                                    renderRootElement(element, page)
                                  )}
                            </div>
                            </div>
                            {/* </BlockStack> */}
                          </PreviewRootDropArea>

                          {/* PAGE FOOTER */}
                          {/* SUCCESS MESSAGE - ABOVE SUBMIT BUTTON */}
                          {afterSubmitPreview === "success" &&
                            afterSubmit?.action === "clear_form" &&
                            isLastCustomerPage &&
                            showSuccessMessage &&
                            successMessageNode}
                          {/* //if any error in saving  */}
                          {submitError && (
                            <div
                              role="alert"
                              style={{
                                color: "#D72C0D",
                                fontSize: "13px",
                                marginBottom: "10px",
                              }}
                            >
                              {submitError}
                            </div>
                          )}
                          {/* PAGE FOOTER */}
                          {pageFooter && pageFooter.visible !== false && (
                            <FixedPreviewElement
                              element={pageFooter}
                              pages={pages}
                              activePageId={page.id}
                              selectedElementId={selectedElementId}
                              onSelectElement={onSelectElement}
                              products={products}
                              productsLoading={productsLoading}
                              isModelPreview={isModelPreview}
                              selectionPageId={isCustomFooter ? page.id : null}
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
                  </>
                )}
              </div>

              {/* RIGHT IMAGE */}
              {imagePosition === "right" && formImageNode}
            </div>
          </div>
        </div>
      </div>

      {(
        (isPopupLayout && popupButtonStyle === "floating") ||
        isFloatingLayout
      ) && popupButton}
    </div>
  );
}