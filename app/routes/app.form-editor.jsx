
import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router";

// --------------------------------------------------
// Constants and default form data
// --------------------------------------------------

import {
  sidebarOptions,
  defaultHeader,
  defaultFooter,
  getDefaultPage,
  defaultFormAppearance,
  defaultAfterSubmit,
} from "./constants/formDefaults.js";

// --------------------------------------------------
// Utilities and helpers
// --------------------------------------------------

import {
  normalizeRows,
  updateElementInPages,
} from "../utils/formEditorHelpers.js";

import { normalizeFormPages } from "../utils/normalizeFormPages.js";
import { createElementConfig } from "../utils/elementHelpers.js";
import { templates } from "../utils/templates.js";

// --------------------------------------------------
// Custom hooks
// --------------------------------------------------

import { useShopifyProducts } from "./hooks/useShopifyProducts.js";
import { useFormHistory } from "./hooks/useFormHistory.js";
import { useElementPicker } from "./hooks/useElementPicker.js";
import { useFormSelection } from "./hooks/useFormSelection.js";
import { useFormDragAndDrop } from "./hooks/useFormDragAndDrop.js";
import { usePreviewDragAndDrop } from "./hooks/usePreviewDragAndDrop.js";
import { useFormPageActions } from "./hooks/useFormPageActions.js";

// --------------------------------------------------
// Shopify Polaris components
// --------------------------------------------------

import {
  BlockStack,
  Box,
  Button,
  Divider,
  Text,
  Icon,
  Tooltip,
  InlineStack,
  Badge,
  ButtonGroup,
  Spinner,
  Popover,
  ActionList,
  Modal,
  TextField,
} from "@shopify/polaris";

// --------------------------------------------------
// Shopify Polaris icons
// --------------------------------------------------

import {
  MenuHorizontalIcon,
  LanguageIcon,
  CursorIcon,
  FileIcon,
  MobileIcon,
  UndoIcon,
  RedoIcon,
  MenuIcon,
  EditIcon
} from "@shopify/polaris-icons";

// --------------------------------------------------
// Drag and drop
// --------------------------------------------------

import {
  DndContext,
  DragOverlay,
} from "@dnd-kit/core";

// --------------------------------------------------
// Project components
// --------------------------------------------------

import ElementsPanel from "../routes/components/ElementsPanel";
import LivePreview from "../routes/components/LivePreview";
import ElementSettings from "../routes/components/ElementSettings.jsx";
import ElementPickerPopover from "../routes/components/ElementPickerPopover.jsx";

import PageSettings from "../routes/components/elementsettings/groups/PageSettings.jsx";
import RowSettings from "../routes/components/elementsettings/groups/RowSettings.jsx";
import AppearancePanel from "../routes/components/AppearancePanel.jsx";
import AfterSubmitPanel from './components/AfterSubmitPanel';


// A healper Function 
const cloneFormData = (data) => JSON.parse(JSON.stringify(data));

// ==================================================
// FORM EDITOR
// ==================================================

export default function FormEditor() {
  // ==================================================
  // 1. TEMPLATE AND CORE STATE
  // ==================================================

  const [searchParams] = useSearchParams();

  const templateId = searchParams.get("templateId");
  const templateTitle = searchParams.get("title") || "Form editor";
  const formId = searchParams.get("formId");

  const [formTitle, setFormTitle] = useState(templateTitle);
  const [formName, setFormName] = useState(templateTitle);
  const [formStatus, setFormStatus] = useState("draft");

  // Rename menu and modal states.
  const [isRenameMenuOpen, setIsRenameMenuOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);

  // Temporary input value.
  const [renameValue, setRenameValue] = useState("");

  // API loading and error states.
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameError, setRenameError] = useState("");

  const [isExistingFormReady, setIsExistingFormReady] = useState(!formId);
  const [formLoadError, setFormLoadError] = useState("");

  const selectedTemplate = templates.find(
    (template) => String(template.id) === templateId
  );

  // Get the selected template's header and footer.
  const templateHeader = selectedTemplate?.pages?.find(
    (page) => page.header
  )?.header;

  const templateFooter = selectedTemplate?.pages?.find(
    (page) => page.footer
  )?.footer;

  // Preview toolbar state.
  const [isModelPreview, setIsModelPreview] = useState(false);
  const [isMobilePreview, setIsMobilePreview] = useState(false);

  // Sidebar state.
  const [selectedOption, setSelectedOption] = useState("Elements");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // replace: const savedFormSnapshotRef = useRef(null);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Live preview drag overlay.
  const [activeDragItemLive, setActiveDragItemLive] = useState(null);

  // ==================================================
  // 2. SHARED HEADER AND FOOTER STATE
  // ==================================================

  const [header, setHeader] = useState(() => ({
    ...defaultHeader,
    ...(templateHeader ?? {}),
  }));

  const [footer, setFooter] = useState(() => ({
    ...defaultFooter,
    ...(templateFooter ?? {}),

    fullWidthButton: templateFooter?.fullWidthButton ?? true,
  }));

  // ==================================================
  // 3. PAGES STATE
  // ==================================================

  // Header and footer are shared by default.
  // Pages only store their own header/footer when custom mode is enabled.

  const [pages, setPages] = useState(() =>
    normalizeFormPages(
      selectedTemplate?.pages ?? [getDefaultPage()]
    ).map((page) => ({
      ...page,

      useCustomHeader: page.useCustomHeader ?? false,
      useCustomFooter: page.useCustomFooter ?? false,

      ...(page.header
        ? {
          header: {
            ...defaultHeader,
            ...page.header,
          },
        }
        : {}),

      ...(page.footer
        ? {
          footer: {
            ...defaultFooter,
            ...page.footer,
          },
        }
        : {}),
    }))
  );

  // 3. FORM Apperences STATE
  const [formAppearance, setFormAppearance] = useState(() => ({
    ...defaultFormAppearance,
    ...(selectedTemplate?.formAppearance ?? {}),
  }));

  const handleAppearanceChange = (key, value) => {
    //Suppose we call: handleAppearanceChange("formLayout", "popup"); this will add with the defult ones 
    setFormAppearance((previous) => ({
      ...previous,
      [key]: value,
    }));
  };
  //  DEBUG : console.log("FORM SETTINGS:", formAppearance);

  //after submit state pass to the main handleSaveForm or handlePublishForm in formData that updates final stste that sve in db 
  const [afterSubmit, setAfterSubmit] = useState(() => ({
    ...defaultAfterSubmit,
    ...(selectedTemplate?.afterSubmit ?? {}),
    tags: {
      ...defaultAfterSubmit.tags,
      ...(selectedTemplate?.afterSubmit?.tags ?? {}),
    },
  }));

  // handle function to update the changes in sfter submit object
  // we paas this fn forwrd to update values addnew values or updte defaultones 
  const handleAfteSubmit = (key, values) => {
    setAfterSubmit((previous) => ({
      ...previous,
      [key]: values
    }))
  }


  // ==================================================
  // 4. CUSTOM HOOKS
  // ==================================================

  // 4.1 Element picker state and positioning.
  const {
    elementPickerOpen,
    setElementPickerOpen,
    elementTarget,
    setElementTarget,
    elementPickerColumns,
    elementPickerPosition,
    setElementPickerPosition,
    openElementPicker,
  } = useElementPicker();

  // 4.2 Element and page selection.
  const {
    selectedElement,
    setSelectedElement,

    selectedPreviewElementId,
    setSelectedPreviewElementId,

    selectedElementPageId,
    setSelectedElementPageId,

    selectedTarget,
    setSelectedTarget,

    handleSelectPage,
    handleSelectRow,

    handleSelectPanelElement: selectPanelElement,
    handleSelectPreviewElement: selectPreviewElement,
  } = useFormSelection(pages);

  // Select element from the Elements panel.
  const handleSelectPanelElement = (...args) => {
    setSelectedOption("Elements");
    selectPanelElement(...args);
  };

  // Select element from Live Preview.
  const handleSelectPreviewElement = (...args) => {
    setSelectedOption("Elements");
    selectPreviewElement(...args);
  };

  // 4.3 Shopify products.
  const {
    shopifyProducts,
    productPageInfo,
    loadMoreProducts,
    productsLoading,
    productsLoadingMore,
  } = useShopifyProducts();

  // 4.4 Undo and redo history.

  const {
    historyStatus,
    handleUndo,
    handleRedo,
    initializeHistory,
  } = useFormHistory({
    pages,
    header,
    footer,
    formAppearance,
    afterSubmit,

    setPages,
    setHeader,
    setFooter,
    setFormAppearance,
    setAfterSubmit,

    setSelectedElement,
    isReady: isExistingFormReady,
  });


  // 4.5 Page and row actions.
  const {
    handleDeletePage,
    updateSelectedPage,
    updateSelectedRow,
    handleToggleRowVisibility,
    handleDuplicateRow,
    handleDeleteRow,
    handleDuplicatePage,
  } = useFormPageActions({
    pages,
    setPages,
    selectedTarget,
    setSelectedTarget,
    header,
    footer,
    setSelectedElement,
  });

  // 4.6 Sidebar drag and drop.
  const {
    sensors,
    handleDragEnd,
  } = useFormDragAndDrop({
    setPages,
    normalizeRows,
  });

  // 4.7 Live preview drag and drop.
  const {
    previewCollisionDetection,
    handlePreviewDragEnd,
  } = usePreviewDragAndDrop({
    setPages,
    normalizeRows,
  });

  // ==================================================
  // 5. DERIVED PAGE AND ROW DATA
  // ==================================================

  // Currently open page in the preview.
  const activePageId = pages.find(
    (page) => page.open && page.visible !== false
  )?.id;

  // Currently selected page.
  const selectedPage = pages.find(
    (page) =>
      String(page.id) === String(selectedTarget?.pageId)
  );

  // Currently selected row.
  const selectedRow = selectedPage?.rows?.find(
    (row) =>
      String(row.id) === String(selectedTarget?.rowId)
  );

  // Expand settings panel when custom header/footer is enabled.
  const isPageSettingsExpanded =
    selectedTarget?.type === "page" &&
    (
      selectedPage?.useCustomHeader === true ||
      selectedPage?.useCustomFooter === true
    );


  const currentFormData = useMemo(() => ({
    pages,
    header,
    footer,
    formAppearance,
    afterSubmit,
  }), [pages, header, footer, formAppearance, afterSubmit]);

  const hasUnsavedChanges = useMemo(() => {
    if (!savedSnapshot) return false;

    return (
      JSON.stringify(currentFormData) !==
      JSON.stringify(savedSnapshot)
    );
  }, [currentFormData, savedSnapshot]);

  // Send dirty state to FormsPage.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;

    const channel = new BroadcastChannel("form-editor");

    channel.postMessage({
      type: "FORM_DIRTY_STATE",
      payload: {
        hasUnsavedChanges,
      },
    });

    channel.close();
  }, [hasUnsavedChanges]);


  // ==================================================
  // 6. LOAD EXISTING FORM
  // ==================================================


  useEffect(() => {
    if (!formId) return;

    const loadSavedForm = async () => {
      try {
        // Start loading immediately.
        setIsExistingFormReady(false);
        setFormLoadError("");

        const response = await fetch(
          `/app/api/forms/${formId}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load saved form"
          );
        }
        // get the result and save her to load on live preview 
        const savedForm = result.form;
        setFormStatus(
          savedForm.status === "published" ? "Active" : "draft"
        );
        const savedFormData = savedForm.formData || {};
        // Restore form appearance settings.

        // 1. Prepare form appearance.
        const loadedFormAppearance = {
          ...defaultFormAppearance,
          ...(savedFormData.formAppearance || {}),
          theme:
            savedFormData.formAppearance?.theme ||
            selectedTemplate?.theme ||
            defaultFormAppearance.theme,
        };

        // 2. Prepare after-submit settings.
        const savedAfterSubmit = savedFormData.afterSubmit || {};

        const loadedAfterSubmit = {
          ...defaultAfterSubmit,
          ...savedAfterSubmit,
          tags: {
            ...defaultAfterSubmit.tags,
            ...(savedAfterSubmit.tags || {}),
            fixedTags: {
              ...defaultAfterSubmit.tags.fixedTags,
              ...(savedAfterSubmit.tags?.fixedTags || {}),
            },
            answerTags: {
              ...defaultAfterSubmit.tags.answerTags,
              ...(savedAfterSubmit.tags?.answerTags || {}),
            },
          },
        };

        // 3. Prepare header.
        const loadedHeader = {
          ...defaultHeader,
          ...(savedFormData.header || {}),
        };

        // 4. Prepare footer.
        const savedFooter = savedFormData.footer || {};

        const loadedFooter = {
          ...defaultFooter,
          ...savedFooter,
          fullWidthButton: savedFooter.fullWidthButton ?? true,
        };

        // 5. Prepare pages.
        const loadedPages = normalizeFormPages(
          savedFormData.pages?.length
            ? savedFormData.pages
            : [getDefaultPage()]
        ).map((page) => ({
          ...page,
          useCustomHeader: page.useCustomHeader ?? false,
          useCustomFooter: page.useCustomFooter ?? false,

          ...(page.header
            ? {
              header: {
                ...defaultHeader,
                ...page.header,
              },
            }
            : {}),

          ...(page.footer
            ? {
              footer: {
                ...defaultFooter,
                ...page.footer,
              },
            }
            : {}),
        }));

        // 6. Collect all prepared form data.
        const loadedFormData = {
          pages: loadedPages,
          header: loadedHeader,
          footer: loadedFooter,
          formAppearance: loadedFormAppearance,
          afterSubmit: loadedAfterSubmit,
        };

        // 7. Update React states.
        // 7. Initialize Undo/Redo with the actual saved form.
        initializeHistory({
          pages: loadedFormData.pages,
          header: loadedFormData.header,
          footer: loadedFormData.footer,
          formAppearance: loadedFormAppearance,
          afterSubmit: loadedAfterSubmit,
        });

        // 8. Update React states.
        setFormAppearance(loadedFormData.formAppearance);
        setAfterSubmit(loadedFormData.afterSubmit);
        setHeader(loadedFormData.header);
        setFooter(loadedFormData.footer);
        setPages(loadedFormData.pages);

        // 8. Store original data for dirty detection.
        setSavedSnapshot(cloneFormData(loadedFormData));

        // 9. Restore form name.
        setFormName(savedForm.name || savedForm.title || templateTitle);

        // Mark editor ready.
        setIsExistingFormReady(true);




      } catch (error) {
        console.error("Error loading saved form:", error);
        setFormLoadError(error.message);
      }
    };

    loadSavedForm();
  }, [formId, initializeHistory, selectedTemplate, templateTitle]);


  // ==================================================
  // 7. SAVE FORM
  // ==================================================

  const handleSaveForm = useCallback(async () => {
    try {
      setIsSaving(true);

      const formData = cloneFormData(currentFormData);
      //  console.log("TEMPLATE ID BEFORE SAVE:", templateId);
      const response = await fetch(
        formId ? `/app/api/forms/${formId}` : "/app/api/forms",
        {
          method: formId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim() || formTitle || templateTitle,
            title: formTitle || templateTitle,
            templateId,
            // New forms should be published immediately.
            ...(formId ? {} : { status: "published" }),
            formData,
          }),
        }
      );

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save form");
      }

      // Mark current state as saved so the pill hides
      setSavedSnapshot(cloneFormData(formData));
      setFormStatus(
        result.form.status === "published" ? "Active" : "draft"
      );

      const channel = new BroadcastChannel("form-editor");

      channel.postMessage({
        type: "FORM_SAVE_SUCCESS",
        form: result.form,
      });

      channel.close();
    } catch (error) {
      const channel = new BroadcastChannel("form-editor");

      channel.postMessage({
        type: "SAVE_ERROR",
        error: error.message,
      });

      channel.close();
    } finally {
      setIsSaving(false);
    }
  }, [formId,
    currentFormData,
    templateId,
    formTitle,
    formName,
    templateTitle,]);

  // ==================================================
  // 8. PUBLISH FORM
  // ==================================================

  const handlePublishForm = useCallback(async () => {
    try {
      // An existing form ID is required for publishing.
      if (!formId) {
        throw new Error("Form ID is missing");
      }

      const formData = cloneFormData(currentFormData);

      const response = await fetch(`/app/api/forms/${formId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formName.trim() || formTitle || templateTitle,
          title: formTitle || templateTitle,
          templateId,
          status: "published",
          formData,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to publish form"
        );
      }
      // Mark current state as saved so the save pill hides
      setSavedSnapshot(cloneFormData(formData));
      setFormStatus("Active");
      console.log("Form published successfully:", result.form);


      // Notify the parent that publishing succeeded.
      const channel = new BroadcastChannel("form-editor");

      channel.postMessage({
        type: "PUBLISH_SUCCESS",
        form: result.form,
      });
      channel.close();
    } catch (error) {
      console.error("Error publishing form:", error);

      // Notify the parent that publishing failed.
      const channel = new BroadcastChannel("form-editor");

      channel.postMessage({
        type: "SAVE_ERROR",
        error: error.message,
      });

      channel.close();
    }
  }, [formId,
    currentFormData,
    templateId,
    formTitle,
    formName,
    templateTitle]);

  //
  //8.5 handle Discard
  const handleDiscardForm = useCallback(() => {
    if (!savedSnapshot) return;
    const restored = cloneFormData(savedSnapshot);
    initializeHistory({
      pages: restored.pages,
      header: restored.header,
      footer: restored.footer,
      formAppearance: restored.formAppearance,
      afterSubmit: restored.afterSubmit,
    });
    setPages(restored.pages);
    setHeader(restored.header);
    setFooter(restored.footer);
    setFormAppearance(restored.formAppearance);
    setAfterSubmit(restored.afterSubmit);
  }, [savedSnapshot]);

  // ==================================================
  // 9. PARENT-CHILD COMMUNICATION
  // ==================================================

  // Receive save and publish requests from the parent window.
  // BroadcastChannel is used for communication in both directions.

  useEffect(() => {
    const channel = new BroadcastChannel("form-editor");

    channel.onmessage = (event) => {
      if (event.data?.type === "SAVE_FORM") {
        console.log("Save request received from parent");
        handleSaveForm();
      }

      if (event.data?.type === "PUBLISH_FORM") {
        console.log("Publish request received from parent");
        handlePublishForm();
      }
      if (event.data?.type === "DISCARD_FORM") {
        handleDiscardForm();
      }
    };

    return () => channel.close();
  }, [handleSaveForm, handlePublishForm, handleDiscardForm]);

  // ==================================================
  // 10. KEYBOARD SHORTCUTS
  // ==================================================

  // Ctrl/Cmd + Z         = Undo
  // Ctrl/Cmd + Shift + Z = Redo
  // Ctrl/Cmd + Y         = Redo

  useEffect(() => {
    const handleKeyDown = (event) => {
      const isMac = navigator.platform
        .toUpperCase()
        .includes("MAC");

      const modifierPressed = isMac
        ? event.metaKey
        : event.ctrlKey;

      if (!modifierPressed) return;

      // Preserve native undo/redo while editing text.
      const target = event.target;

      const isEditingText =
        target instanceof HTMLElement &&
        (
          target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(
            target.tagName
          )
        );

      if (isEditingText) return;

      // Undo: Ctrl/Cmd + Z.
      if (event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      }

      // Redo: Ctrl/Cmd + Shift + Z.
      else if (
        event.key.toLowerCase() === "z" &&
        event.shiftKey
      ) {
        event.preventDefault();
        handleRedo();
      }

      // Redo: Ctrl/Cmd + Y.
      else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleUndo, handleRedo]);

  // ==================================================
  // 11. ELEMENT PICKER ACTIONS
  // ==================================================

  // Create and insert an element at the selected picker position.
  const handleSelectElement = (item) => {
    if (!elementTarget || !item?.type) return;

    const newElement = createElementConfig(item);

    console.log("NEW ELEMENT CREATED:", {
      id: newElement.id,
      type: newElement.type,
      element: newElement,
    });

    setPages((previousPages) =>
      previousPages.map((page) => {
        if (page.id !== elementTarget.pageId) return page;

        const {
          rowId,
          elementId,
          collection,
          placement,
          insertIndex,
          referenceElementId,
        } = elementTarget;

        // CASE 0: Insert a standalone element between rows.
        if (
          collection === "rows" &&
          rowId != null &&
          (placement === "before" || placement === "after")
        ) {
          const standaloneElement = {
            ...newElement,
            ...(placement === "before"
              ? { insertBeforeRowId: rowId }
              : { insertAfterRowId: rowId }),
          };

          return {
            ...page,
            rootElements: [
              ...(page.rootElements || []),
              standaloneElement,
            ],
          };
        }

        // CASE 0.5: Insert between standalone elements.
        if (
          collection === "rootElements" &&
          referenceElementId != null &&
          (placement === "before" || placement === "after")
        ) {
          const rootElements = [...(page.rootElements || [])];

          const targetIndex = rootElements.findIndex(
            (element) =>
              String(element.id) === String(referenceElementId)
          );

          if (targetIndex === -1) return page;

          const targetElement = rootElements[targetIndex];

          const standaloneElement = {
            ...newElement,
            ...(targetElement.insertBeforeRowId != null
              ? { insertBeforeRowId: targetElement.insertBeforeRowId }
              : {}),
            ...(targetElement.insertAfterRowId != null
              ? { insertAfterRowId: targetElement.insertAfterRowId }
              : {}),
          };

          const insertAt =
            placement === "before" ? targetIndex : targetIndex + 1;

          rootElements.splice(insertAt, 0, standaloneElement);

          return {
            ...page,
            rootElements,
          };
        }

        // CASE 1: Insert into a row at the exact selected position.

        // CASE 1: Insert beside an existing element inside a row.
        // Supports both left/right and before/after placements.
        if (rowId != null && elementId != null) {
          return {
            ...page,

            rows: (page.rows || []).map((row) => {
              if (String(row.id) !== String(rowId)) return row;

              const targetCollection =
                collection === "fields" ? "fields" : "elements";

              const items = [...(row[targetCollection] || [])];

              const targetIndex = items.findIndex(
                (element) => String(element.id) === String(elementId)
              );

              if (targetIndex === -1) return row;

              // LEFT / BEFORE means insert before the target.
              // RIGHT / AFTER means insert after the target.
              const insertBefore =
                placement === "left" || placement === "before";

              const insertAt = insertBefore
                ? targetIndex
                : targetIndex + 1;

              // Insert into the correct collection.
              items.splice(insertAt, 0, newElement);

              const updatedFields =
                targetCollection === "fields"
                  ? items
                  : [...(row.fields || [])];

              const updatedElements =
                targetCollection === "elements"
                  ? items
                  : [...(row.elements || [])];

              // Build drag IDs exactly like LivePreview.
              const getDragId = (element, type) => {
                return type === "fields"
                  ? `field-${element.id}`
                  : `element-${element.id}`;
              };

              // Get every item in this row.
              const allItems = [
                ...updatedFields.map((element) => ({
                  element,
                  collection: "fields",
                })),

                ...updatedElements.map((element) => ({
                  element,
                  collection: "elements",
                })),
              ];

              // Preserve the existing visual order.
              const savedOrder = row.itemOrder || [];

              allItems.sort((a, b) => {
                const idA = getDragId(a.element, a.collection);
                const idB = getDragId(b.element, b.collection);

                const indexA = savedOrder.indexOf(idA);
                const indexB = savedOrder.indexOf(idB);

                if (indexA === -1 && indexB === -1) return 0;
                if (indexA === -1) return 1;
                if (indexB === -1) return -1;

                return indexA - indexB;
              });

              // Rebuild the ordered drag IDs.
              const updatedItemOrder = allItems.map(({ element, collection }) =>
                getDragId(element, collection)
              );

              // Explicitly position the new element beside its target.
              const targetDragId = getDragId(
                items.find((element) => String(element.id) === String(elementId)),
                targetCollection
              );

              const newDragId = getDragId(newElement, targetCollection);

              const currentTargetIndex =
                updatedItemOrder.indexOf(targetDragId);

              // Remove the new element from its current position.
              const newElementIndex = updatedItemOrder.indexOf(newDragId);

              if (newElementIndex !== -1) {
                updatedItemOrder.splice(newElementIndex, 1);
              }

              // Insert before or after the target in visual order.
              const finalTargetIndex =
                updatedItemOrder.indexOf(targetDragId);

              updatedItemOrder.splice(
                finalTargetIndex + (insertBefore ? 0 : 1),
                0,
                newDragId
              );

              return {
                ...row,
                fields: updatedFields,
                elements: updatedElements,
                itemOrder: updatedItemOrder,
              };
            }),
          };
        }


        // CASE 2: Insert beside a root element.
        // Convert the target and new element into a row.
        if (
          rowId == null &&
          elementId != null &&
          (placement === "left" || placement === "right")
        ) {
          const originalRootElements = [...(page.rootElements || [])];
          const rows = [...(page.rows || [])];

          const targetIndex = originalRootElements.findIndex(
            (element) => String(element.id) === String(elementId)
          );

          if (targetIndex === -1) return page;

          const targetElement = originalRootElements[targetIndex];

          const targetBeforeRowId = targetElement.insertBeforeRowId;
          const targetAfterRowId = targetElement.insertAfterRowId;

          let rootElements = originalRootElements.filter(
            (element) => String(element.id) !== String(elementId)
          );

          const updatedTarget = { ...targetElement };

          delete updatedTarget.insertBeforeRowId;
          delete updatedTarget.insertAfterRowId;

          const newRowId = crypto.randomUUID();

          let insertAt = rows.length;

          const beforeRowIndex =
            targetBeforeRowId != null
              ? rows.findIndex(
                (row) => String(row.id) === String(targetBeforeRowId)
              )
              : -1;

          const afterRowIndex =
            targetAfterRowId != null
              ? rows.findIndex(
                (row) => String(row.id) === String(targetAfterRowId)
              )
              : -1;

          // CASE A: Target is anchored before an existing row.
          if (beforeRowIndex !== -1) {
            insertAt = beforeRowIndex;

            rootElements = rootElements.map((element) => {
              const originalIndex = originalRootElements.findIndex(
                (original) =>
                  String(original.id) === String(element.id)
              );

              const belongsToSameGroup =
                element.insertBeforeRowId != null &&
                String(element.insertBeforeRowId) ===
                String(targetBeforeRowId);

              const appearedBeforeTarget =
                originalIndex !== -1 &&
                originalIndex < targetIndex;

              if (belongsToSameGroup && appearedBeforeTarget) {
                return {
                  ...element,
                  insertBeforeRowId: newRowId,
                };
              }

              return element;
            });
          }

          // CASE B: Target is anchored after an existing row.
          else if (afterRowIndex !== -1) {
            insertAt = afterRowIndex + 1;

            rootElements = rootElements.map((element) => {
              const originalIndex = originalRootElements.findIndex(
                (original) =>
                  String(original.id) === String(element.id)
              );

              const belongsToSameGroup =
                element.insertAfterRowId != null &&
                String(element.insertAfterRowId) ===
                String(targetAfterRowId);

              const appearedAfterTarget =
                originalIndex !== -1 &&
                originalIndex > targetIndex;

              if (belongsToSameGroup && appearedAfterTarget) {
                return {
                  ...element,
                  insertAfterRowId: newRowId,
                };
              }

              return element;
            });
          }

          // CASE C: Target is an unanchored root element.
          else {
            insertAt = rows.length;

            rootElements = rootElements.map((element) => {
              const originalIndex = originalRootElements.findIndex(
                (original) =>
                  String(original.id) === String(element.id)
              );

              const isUnanchored =
                element.insertBeforeRowId == null &&
                element.insertAfterRowId == null;

              if (!isUnanchored || originalIndex === -1) {
                return element;
              }

              if (originalIndex < targetIndex) {
                return {
                  ...element,
                  insertBeforeRowId: newRowId,
                };
              }

              if (originalIndex > targetIndex) {
                return {
                  ...element,
                  insertAfterRowId: newRowId,
                };
              }

              return element;
            });
          }

          const newRow = {
            id: newRowId,
            fields: [],
            elements:
              placement === "left"
                ? [newElement, updatedTarget]
                : [updatedTarget, newElement],
          };

          rows.splice(insertAt, 0, newRow);

          return {
            ...page,
            rootElements,
            rows,
          };
        }

        // CASE 3: Insert above or below a root element.
        if (
          rowId == null &&
          elementId != null &&
          (placement === "top" || placement === "bottom")
        ) {
          const rootElements = [...(page.rootElements || [])];

          const targetIndex = rootElements.findIndex(
            (element) => String(element.id) === String(elementId)
          );

          if (targetIndex === -1) return page;

          const targetElement = rootElements[targetIndex];

          const standaloneElement = {
            ...newElement,
            ...(targetElement.insertBeforeRowId != null
              ? { insertBeforeRowId: targetElement.insertBeforeRowId }
              : {}),
            ...(targetElement.insertAfterRowId != null
              ? { insertAfterRowId: targetElement.insertAfterRowId }
              : {}),
          };

          rootElements.splice(
            placement === "top" ? targetIndex : targetIndex + 1,
            0,
            standaloneElement
          );

          return {
            ...page,
            rootElements,
          };
        }

        // CASE 4: Add an element into a row from the sidebar.
        if (rowId != null) {
          return {
            ...page,

            rows: (page.rows || []).map((row) => {
              if (String(row.id) !== String(rowId)) {
                return row;
              }

              return {
                ...row,
                elements: [
                  ...(row.elements || []),
                  newElement,
                ],
              };
            }),
          };
        }

        // CASE 5: Insert at a specific root element position.
        if (rowId == null && Number.isInteger(insertIndex)) {
          const rootElements = [...(page.rootElements || [])];

          const safeIndex = Math.max(
            0,
            Math.min(insertIndex, rootElements.length)
          );

          rootElements.splice(safeIndex, 0, newElement);

          return {
            ...page,
            rootElements,
          };
        }

        // CASE 6: Normal sidebar insertion.
        return {
          ...page,
          rootElements: [
            ...(page.rootElements || []),
            newElement,
          ],
        };
      })
    );

    setElementPickerOpen(false);
    setElementTarget(null);
  };

  // ==================================================
  // 12. ELEMENT UPDATE ACTIONS
  // ==================================================

  // Update selected elements.
  // Shared header/footer and page-specific header/footer
  // are handled separately from normal page elements.

  const updateSelectedElement = (updatedElement) => {
    const selectedCustomPage = pages.find(
      (page) =>
        String(page.id) === String(selectedElementPageId)
    );

    // PAGE-SPECIFIC HEADER.
    if (
      updatedElement.type === "form_header" &&
      selectedCustomPage?.useCustomHeader === true
    ) {
      setPages((previousPages) =>
        previousPages.map((page) =>
          String(page.id) === String(selectedElementPageId)
            ? {
              ...page,
              header: updatedElement,
            }
            : page
        )
      );

      setSelectedElement(updatedElement);
      return;
    }

    // PAGE-SPECIFIC FOOTER.
    if (
      updatedElement.type === "form_footer" &&
      selectedCustomPage?.useCustomFooter === true
    ) {
      setPages((previousPages) =>
        previousPages.map((page) =>
          String(page.id) === String(selectedElementPageId)
            ? {
              ...page,
              footer: updatedElement,
            }
            : page
        )
      );

      setSelectedElement(updatedElement);
      return;
    }

    // SHARED HEADER.
    if (updatedElement.type === "form_header") {
      setHeader((previousHeader) => ({
        ...previousHeader,
        ...updatedElement,
      }));

      setSelectedElement(updatedElement);
      setSelectedElementPageId(null);
      return;
    }

    // SHARED FOOTER.
    if (updatedElement.type === "form_footer") {
      setFooter((previousFooter) => ({
        ...previousFooter,
        ...updatedElement,
      }));

      setSelectedElement(updatedElement);
      setSelectedElementPageId(null);
      return;
    }

    // NORMAL PAGE ELEMENT.
    setPages((previousPages) =>
      updateElementInPages(
        previousPages,
        updatedElement.id,
        () => updatedElement
      )
    );

    setSelectedElement(updatedElement);
  };

  // ==================================================
  // 13. ELEMENT VISIBILITY
  // ==================================================

  const handleToggleElementVisibility = (element) => {
    const updatedElement = {
      ...element,
      visible: element.visible === false,
    };

    setPages((previousPages) =>
      updateElementInPages(
        previousPages,
        element.id,
        () => updatedElement
      )
    );
  };

  // ==================================================
  // 14. DELETE ELEMENT
  // ==================================================

  // Empty rows are removed after deletion.
  // Rows with one remaining element are normalized.

  const handleDeleteElement = (element) => {
    const removeElement = (items) =>
      (items ?? []).filter((item) => item?.id !== element.id);

    setPages((previousPages) => {
      const updatedPages = previousPages.map((page) => ({
        ...page,

        rows: (page.rows ?? []).map((row) => ({
          ...row,
          fields: removeElement(row.fields),
          elements: removeElement(row.elements),
        })),

        rootElements: removeElement(page.rootElements),
      }));

      return normalizeRows(updatedPages);
    });

    setSelectedElement(null);
  };

  // ==================================================
  // 15. DUPLICATE ELEMENT
  // ==================================================

  // Insert a duplicate immediately after the original element.

  const handleDuplicateElement = (element) => {
    const duplicate = {
      ...element,
      id: crypto.randomUUID(),
      label: `${element.label || "Field"}`,

      options: (element.options ?? []).map((option) =>
        typeof option === "object"
          ? { ...option, id: crypto.randomUUID() }
          : option
      ),
    };

    const insertAfterOriginal = (items) => {
      const index = items.findIndex(
        (item) => item?.id === element.id
      );

      if (index === -1) return items;

      return [
        ...items.slice(0, index + 1),
        duplicate,
        ...items.slice(index + 1),
      ];
    };

    setPages((previousPages) =>
      previousPages.map((page) => ({
        ...page,

        rows: (page.rows ?? []).map((row) => ({
          ...row,
          fields: insertAfterOriginal(row.fields ?? []),
          elements: insertAfterOriginal(row.elements ?? []),
        })),

        rootElements: insertAfterOriginal(page.rootElements ?? []),
      }))
    );
  };


  // Open rename modal.
  const handleOpenRename = () => {
    setRenameValue(formName);
    setRenameError("");
    setIsRenameMenuOpen(false);
    setIsRenameModalOpen(true);
  };

  // Close rename modal.
  const handleCloseRename = () => {
    if (isRenaming) return;

    setIsRenameModalOpen(false);
    setRenameError("");
  };

  // Save renamed form.


  const handleRenameForm = async () => {
    const newName = renameValue.trim();

    if (!newName) {
      setRenameError("Form name cannot be empty.");
      return;
    }

    if (newName.length > 30) {
      setRenameError("Form name cannot exceed 30 characters.");
      return;
    }

    if (newName === formName) {
      setIsRenameModalOpen(false);
      return;
    }

    // New form: update local state only.
    if (!formId) {
      setFormName(newName);
      setIsRenameModalOpen(false);
      setRenameError("");
      return;
    }

    try {
      setIsRenaming(true);
      setRenameError("");

      const response = await fetch(
        `/app/api/forms/${formId}/rename`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: newName,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to rename form.");
      }

      // Update only the separate form name.
      setFormName(result.form.name);
      setRenameValue(result.form.name);
      setIsRenameModalOpen(false);

    } catch (error) {
      console.error("Rename form error:", error);
      setRenameError(error.message);

    } finally {
      setIsRenaming(false);
    }
  };



  // ==================================================
  // 16. RENDER
  // ==================================================
  // Show loading while existing form data is being fetched.
  if (formId && !isExistingFormReady && !formLoadError) {
    return (
      <Box
        minHeight="100vh"
        width="100%"
        align="center"
        justify="center"
        padding="500"
      >
        <BlockStack align="center" gap="300">
          <Spinner size="large" />
          <Text variant="bodyMd" tone="subdued">
            Loading your form...
          </Text>
        </BlockStack>
      </Box>
    );
  }

  // Show error if form loading fails.
  if (formId && formLoadError) {
    return (
      <Box padding="500">
        <Text tone="critical">
          {formLoadError}
        </Text>
      </Box>
    );
  }
  return (
    <div className="template-editor">
      <div
        className={`template-editor__main
  ${isSidebarCollapsed ? "template-editor__main--collapsed" : ""}
  ${selectedOption === "After submit"
            ? afterSubmit.action === "redirect"
              ? "template-editor__main--after-submit-redirect"
              : "template-editor__main--after-submit"
            : selectedElement
              ? ["paragraph", "form_header", "form_footer", "consent"].includes(
                selectedElement.type
              )
                ? "template-editor__main--paragraph"
                : "template-editor__main--expanded"
              : selectedTarget?.type === "page" && isPageSettingsExpanded
                ? "template-editor__main--paragraph"
                : selectedOption === "Appearance"
                  ? "template-editor__main--appearance"
                  : "template-editor__main--expanded"
          }`}
      >

        {/* ============================================== */}
        {/* SIDEBAR */}
        {/* ============================================== */}

        <div
          className={`template-editor__sidebar ${isSidebarCollapsed
            ? "template-editor__sidebar--collapsed"
            : ""
            }`}
        >
          <div className="template-editor__sidebar-options">
            <BlockStack gap="100">
              {sidebarOptions.map((option, index) => {
                const optionButton = (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOption(option.label);

                      // Clear previous selection when switching main panels.
                      setSelectedElement(null);
                      setSelectedElementPageId(null);
                      setSelectedPreviewElementId(null);
                      setSelectedTarget(null);
                    }}
                    className={`template-editor__option ${selectedOption === option.label
                      ? "template-editor__option--selected"
                      : ""
                      } ${isSidebarCollapsed
                        ? "template-editor__option--collapsed"
                        : ""
                      }`}
                    aria-label={option.label}
                  >
                    <span className="template-editor__option-icon">
                      <Icon source={option.icon} />
                    </span>

                    {!isSidebarCollapsed && (
                      <span>{option.label}</span>
                    )}
                  </button>
                );

                return (
                  <React.Fragment key={option.label}>
                    {/* Divider before Mail and Translation. */}
                    {index === 4 || index === 7 ? (
                      <Box paddingBlock="200">
                        <Divider />
                      </Box>
                    ) : null}

                    {isSidebarCollapsed ? (
                      <Tooltip content={option.label} preferredPosition="above">
                        {optionButton}
                      </Tooltip>
                    ) : (
                      optionButton
                    )}
                  </React.Fragment>
                );
              })}
            </BlockStack>
          </div>

          {/* Collapse or expand sidebar. */}
          <div className="template-editor__collapse">
            <Divider />

            {isSidebarCollapsed ? (
              <Tooltip content="Expand sidebar" preferredPosition="above">
                <Button
                  fullWidth
                  variant="tertiary"
                  icon={MenuIcon}
                  onClick={() => setIsSidebarCollapsed(false)}
                  accessibilityLabel="Expand sidebar"
                />
              </Tooltip>
            ) : (
              <Button
                fullWidth
                variant="tertiary"
                icon={MenuIcon}
                onClick={() => setIsSidebarCollapsed(true)}
                accessibilityLabel="Collapse sidebar"
              >
                Collapse Sidebar
              </Button>
            )}
          </div>
        </div>


        {/* ============================================== */}
        {/* SETTINGS PANEL */}
        {/* ============================================== */}

        <div className="template-editor__settings">
          <div className="template-editor__settings-inner">
            {selectedElement ? (
              <ElementSettings
                element={selectedElement}
                pages={pages}
                onChange={updateSelectedElement}
                onDelete={() => handleDeleteElement(selectedElement)}
                onClose={() => {
                  setSelectedElement(null);
                  setSelectedElementPageId(null);
                  setSelectedPreviewElementId(null);
                }}
                products={shopifyProducts}
                productsLoading={productsLoading}
                hasMoreProducts={productPageInfo.hasNextPage}
                productsLoadingMore={productsLoadingMore}
                onLoadMoreProducts={loadMoreProducts}
              />
            ) : selectedTarget?.type === "page" && selectedPage ? (
              <PageSettings
                page={selectedPage}
                onChange={updateSelectedPage}
                onDelete={handleDeletePage}
                onClose={() => setSelectedTarget(null)}
              />
            ) : selectedTarget?.type === "row" && selectedRow ? (
              <RowSettings
                row={selectedRow}
                page={selectedPage}
                onChange={updateSelectedRow}
                onDelete={() =>
                  handleDeleteRow(
                    selectedTarget.pageId,
                    selectedTarget.rowId
                  )
                }
                onClose={() => setSelectedTarget(null)}
              />
            ) : (
              <Box paddingBlockStart="400">
                {/* Elements panel */}
                {selectedOption === "Elements" && (
                  <ElementsPanel
                    pages={pages}
                    setPages={setPages}
                    sensors={sensors}
                    handleDragEnd={handleDragEnd}
                    elementPickerOpen={elementPickerOpen}
                    setElementPickerOpen={setElementPickerOpen}
                    elementTarget={elementTarget}
                    setElementTarget={setElementTarget}
                    elementPickerPosition={elementPickerPosition}
                    setElementPickerPosition={setElementPickerPosition}
                    openElementPicker={openElementPicker}
                    onToggleElementVisibility={handleToggleElementVisibility}
                    onDuplicateElement={handleDuplicateElement}
                    onDeleteElement={handleDeleteElement}
                    onToggleRowVisibility={handleToggleRowVisibility}
                    onDuplicateRow={handleDuplicateRow}
                    onDeleteRow={handleDeleteRow}
                    onDuplicatePage={handleDuplicatePage}
                    header={header}
                    footer={footer}
                    onSelectElement={handleSelectPanelElement}
                    onSelectPage={handleSelectPage}
                    onSelectRow={handleSelectRow}
                    normalizeRows={normalizeRows}
                  />
                )}

                {/* Other sidebar panels */}
                {selectedOption === "Edit with AI" && (
                  <Text as="p">
                    Use AI to help build and customize your form.
                  </Text>
                )}

                {selectedOption === "Appearance" && (
                  <AppearancePanel
                    formSettings={formAppearance}
                    onChange={handleAppearanceChange}
                  />
                )}

                {selectedOption === "After submit" && (
                  <AfterSubmitPanel
                    afterSubmit={afterSubmit}
                    onChange={handleAfteSubmit}
                    pages={pages} />
                )}

                {selectedOption === "Mail" && (
                  <Text as="p">
                    Configure email notifications here.
                  </Text>
                )}

                {selectedOption === "Integration" && (
                  <Text as="p">
                    Connect your form with other apps here.
                  </Text>
                )}

                {selectedOption === "Settings" && (
                  <Text as="p">
                    Configure general form settings here.
                  </Text>
                )}

                {selectedOption === "Translation" && (
                  <Text as="p">
                    Manage form translations here.
                  </Text>
                )}
              </Box>
            )}
          </div>
        </div>

        {/* ============================================== */}
        {/* LIVE PREVIEW */}
        {/* ============================================== */}

        <div className="template-editor__preview">
          {/* Preview toolbar */}
          <div className="live-preview__toolbar">
            {/* Form title */}
            <div className="live-preview__toolbar-left">
              <InlineStack blockAlign="center" gap="200">
                <Text variant="bodyMd" fontWeight="semibold">
                  {formName?.trim() || formTitle?.trim() || templateTitle}
                </Text>

                <Badge
                  tone={formStatus === "Active" ? "success" : "new"}
                >
                  {formStatus === "Active" ? "Active" : "Draft"}
                </Badge>
                <div className="rename-popover">
                  <Popover
                    active={isRenameMenuOpen}
                    onClose={() => setIsRenameMenuOpen(false)}
                    preferredPosition="below"
                    preferredAlignment="end"
                    activator={
                      <Button
                        variant="plain"
                        icon={MenuHorizontalIcon}
                        onClick={() =>
                          setIsRenameMenuOpen((previous) => !previous)
                        }
                        accessibilityLabel="More options"
                      />
                    }
                  >
                    <div className="rename-popover__content">
                      <ActionList
                        items={[
                          {
                            content: "Rename",
                            prefix: <Icon source={EditIcon} />,
                            onAction: handleOpenRename,
                          },
                        ]}
                      />
                    </div>
                  </Popover>
                </div>
              </InlineStack>
            </div>

            {/* Language selector */}
            {/* <div className="live-preview__toolbar-center">
              <Button
                variant="plain"
                disclosure="down"
                icon={LanguageIcon}
              >
                English
              </Button>
            </div> */}

            {/* Preview controls and history */}
            <div className="live-preview__toolbar-right">
              <Tooltip
                content={
                  isModelPreview
                    ? "Mode editor"
                    : "Toggle model preview"
                }
              >
                <button
                  type="button"
                  className={`toolbar-icon-button ${isModelPreview ? "active" : ""
                    }`}
                  onClick={() => setIsModelPreview((prev) => !prev)}
                  aria-label={
                    isModelPreview
                      ? "Mode editor"
                      : "Toggle model preview"
                  }
                >
                  <Icon source={CursorIcon} />
                </button>
              </Tooltip>

              <Tooltip content="Mobile preview">
                <button
                  type="button"
                  className={`toolbar-icon-button ${isMobilePreview ? "active" : ""
                    }`}
                  onClick={() => setIsMobilePreview((prev) => !prev)}
                  aria-label="Mobile preview"
                >
                  <Icon source={MobileIcon} />
                </button>
              </Tooltip>

              <ButtonGroup>
                <Tooltip content="Undo (Ctrl + Z)">
                  <Button
                    icon={UndoIcon}
                    accessibilityLabel="Undo"
                    onClick={handleUndo}
                    disabled={!historyStatus.canUndo}
                  />
                </Tooltip>

                <Tooltip content="Redo (Ctrl + Shift + Z)">
                  <Button
                    icon={RedoIcon}
                    accessibilityLabel="Redo"
                    onClick={handleRedo}
                    disabled={!historyStatus.canRedo}
                  />
                </Tooltip>
              </ButtonGroup>
            </div>
          </div>

          {/* Live preview drag-and-drop context */}
          <DndContext
            sensors={sensors}
            collisionDetection={previewCollisionDetection}
            onDragStart={(event) => {
              document.body.classList.add("preview-dnd-active");

              const data = event.active.data.current;

              setActiveDragItemLive({
                label: data?.label || "Element",
                icon: data?.icon || FileIcon,
                type: data?.type,
              });
            }}
            onDragEnd={(event) => {
              handlePreviewDragEnd(event);
              setActiveDragItemLive(null);
              document.body.classList.remove("preview-dnd-active");
            }}
            onDragCancel={() => {
              setActiveDragItemLive(null);
              document.body.classList.remove("preview-dnd-active");
            }}
          >
            <LivePreview
              pages={pages}
              activePageId={activePageId}
              header={header}
              footer={footer}
              templateTitle={templateTitle}
              //  formSettings={selectedTemplate}
              formAppearance={formAppearance}
              afterSubmit={afterSubmit}
              selectedElementId={selectedPreviewElementId}
              onSelectElement={handleSelectPreviewElement}
              onDuplicateElement={handleDuplicateElement}
              onToggleElementVisibility={handleToggleElementVisibility}
              onDeleteElement={handleDeleteElement}
              onOpenElementPicker={openElementPicker}
              onChangeElement={updateSelectedElement}
              products={shopifyProducts}
              productsLoading={productsLoading}
              isMobilePreview={isMobilePreview}
              isModelPreview={isModelPreview}
            />

            {/* Floating drag preview */}
            <DragOverlay dropAnimation={null}>
              {activeDragItemLive && (
                <div className="live-drag-preview">
                  <span className="live-drag-preview__icon">
                    <Icon source={activeDragItemLive.icon} />
                  </span>

                  <span className="live-drag-preview__label">
                    {activeDragItemLive.label}
                  </span>
                </div>
              )}
            </DragOverlay>
          </DndContext>
        </div>

        {/* Shared element picker for sidebar and live preview */}
        <ElementPickerPopover
          open={elementPickerOpen}
          columnsCount={elementPickerColumns}
          position={elementPickerPosition}
          onClose={() => {
            setElementPickerOpen(false);
            setElementTarget(null);
          }}
          onSelect={handleSelectElement}
        />
      </div>

      {/* // Modal to change the title */}
      <Modal
        open={isRenameModalOpen}
        onClose={handleCloseRename}
        title="Name your form"
        primaryAction={{
          content: "Save",
          onAction: handleRenameForm,
          loading: isRenaming,
          disabled:
            isRenaming ||
            !renameValue.trim() ||
            renameValue.trim().length > 30 ||
            renameValue.trim() === formName,
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: handleCloseRename,
            disabled: isRenaming,
          },
        ]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <TextField
              label="Form name"
              labelHidden
              value={renameValue}
              onChange={(value) => {
                setRenameValue(value);
                setRenameError("");
              }}
              placeholder="Enter form name"
              maxLength={30}
              showCharacterCount
              autoComplete="off"
              autoFocus
              error={renameError || undefined}
            />

            <Text as="p" variant="bodySm" tone="subdued">
              This name is only used to identify your form in the dashboard.
            </Text>
          </BlockStack>
        </Modal.Section>
      </Modal>
    </div >
  );
}
