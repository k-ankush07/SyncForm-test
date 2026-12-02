
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useFetcher, useSearchParams } from "react-router";

// Shopify Polaris UI components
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
} from "@shopify/polaris";

// Shopify Polaris icons
import {
  MenuHorizontalIcon,
  LanguageIcon,
  CursorIcon,
  MobileIcon,
  UndoIcon,
  RedoIcon,
  FormsIcon,
  PaintBrushFlatIcon,
  CheckCircleIcon,
  EmailIcon,
  AppsIcon,
  SettingsIcon,
  FileIcon,
  MagicIcon,
  LanguageTranslateIcon,
  MenuIcon,
} from "@shopify/polaris-icons";


// Drag & drop
import {
  DndContext,
  pointerWithin,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";

// Project components
import ElementsPanel from "../routes/components/ElementsPanel";
import LivePreview from "../routes/components/LivePreview";
import ElementSettings from "../routes/components/ElementSettings.jsx";
import ElementPickerPopover from "../routes/components/ElementPickerPopover.jsx";
import PageSettings from '../routes/components/elementsettings/groups/PageSettings.jsx'
import RowSettings from '../routes/components/elementsettings/groups/RowSettings.jsx';

// Project utilities / data
import { normalizeFormPages } from "../utils/normalizeFormPages.js";
import { createElementConfig } from "../utils/elementHelpers.js";
import { templates } from "../utils/templates.js";


// =====================================================================
// 2. CONSTANTS
// =====================================================================

// Left sidebar menu. A divider is drawn before index 4 and index 7.
const sidebarOptions = [
  { label: "Elements", icon: FormsIcon },
  { label: "Edit with AI", icon: MagicIcon },
  { label: "Appearance", icon: PaintBrushFlatIcon },
  { label: "After submit", icon: CheckCircleIcon },
  { label: "Mail", icon: EmailIcon },
  { label: "Integration", icon: AppsIcon },
  { label: "Settings", icon: SettingsIcon },
  { label: "Translation", icon: LanguageTranslateIcon },
];

// Default Header settings (used when the template has no header).
const defaultHeader = {
  id: 100,
  type: "form_header",
  label: "form_header",

  title: "Contact us",
  description: "Leave your message and we'll get back to you shortly.",

  showHeader: true,
  headingTag: "h2",
  alignment: "center",

  visible: true,
};

// Default Footer settings (used when the template has no footer).
const defaultFooter = {
  id: 104,
  type: "form_footer",
  label: "form_footer",

  // Footer content
  text: "",
  content: "",
  bottomDescription: "",

  // Navigation buttons
  showPreviousButton: false,
  showNextButton: false,
  previousText: "Previous",
  nextText: "Next",

  // Submit button
  submitText: "Send message",

  // Reset button
  showResetButton: false,
  resetButtonText: "Reset",

  // Footer description
  showDescriptionAtBottom: true,

  // Submit button appearance
  fullWidthButton: true,
  buttonBackgroundColor: "#2E4E49",
  buttonTextColor: "#ffffff",
  buttonAlignment: "left",

  visible: true,
};

// Default page used when no template is selected.
// A function is used so every call returns a fresh object.
const getDefaultPage = () => ({
  id: 1,
  label: "Page 1",
  open: true,

  rows: [
    {
      id: 101,
      fields: ["First Name", "Last Name"],
      elements: [],
    },
    {
      id: 102,
      fields: ["Email", "Phone"],
      elements: [],
    },
  ],

  rootElements: [],

  // Default submit button for this page.
  submitButton: {
    label: "Submit",
    enabled: true,
  },
});


// ---------------------------------------------------------------------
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

const normalizeRows = (pages) =>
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
const createDuplicateElement = (element) => {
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
const createDuplicateRow = (row) => ({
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
const updateElementInPages = (currentPages, elementId, updater) =>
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



// =====================================================================
// 4. FORM EDITOR COMPONENT
// =====================================================================

export default function FormEditor() {
  // -------------------------------------------------------------------
  // 4.1 TEMPLATE + CORE STATES
  // -------------------------------------------------------------------

  const [searchParams] = useSearchParams();

  const templateId = searchParams.get("templateId");
  const templateTitle = searchParams.get("title") || "Form editor";
  // form id for update 
  const formId = searchParams.get("formId");
  const [isFormLoading, setIsFormLoading] = useState(
    Boolean(formId)
  );

  const [formTitle, setFormTitle] = useState(templateTitle);
  const [loadError, setLoadError] = useState("");

  const selectedTemplate = templates.find(
    (template) => String(template.id) === templateId
  );

  // Header and Footer from the selected template (if any).
  // Templates without them fall back to the defaults.
  const templateHeader = selectedTemplate?.pages?.find(
    (page) => page.header
  )?.header;

  const templateFooter = selectedTemplate?.pages?.find(
    (page) => page.footer
  )?.footer;

  // Preview toolbar toggles.
  const [isModelPreview, setIsModelPreview] = useState(false);
  const [isMobilePreview, setIsMobilePreview] = useState(false);

  // Sidebar state.
  const [selectedOption, setSelectedOption] = useState("Elements");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Element currently opened in the settings panel.
  const [selectedElement, setSelectedElement] = useState(null);
  const [selectedPreviewElementId, setSelectedPreviewElementId] = useState(null);
  // This tells the editor whether the selected header or footer belongs to a particular page.
  const [selectedElementPageId, setSelectedElementPageId] = useState(null);

  // This state is for selecting pages and rows.
  const [selectedTarget, setSelectedTarget] = useState(null);

  // Drag & Drop show 
  const [activeDragItemLive, setActiveDragItemLive] = useState(null);

  // Element picker popover state.
  const [elementPickerOpen, setElementPickerOpen] = useState(false);
  const [elementTarget, setElementTarget] = useState(null);
  const [elementPickerColumns, setElementPickerColumns] = useState(4);
  const [elementPickerPosition, setElementPickerPosition] = useState({
    top: 150,
    left: 490,
  });

  // Shared Header state.
  // Template settings override defaults; missing properties use defaultHeader.
  const [header, setHeader] = useState(() => ({
    ...defaultHeader,
    ...(templateHeader ?? {}),
  }));

  // Shared Footer state.
  // Existing template settings are preserved; missing ones use defaults.
  const [footer, setFooter] = useState(() => ({
    ...defaultFooter,
    ...(templateFooter ?? {}),

    // Ensure these appearance defaults exist on older templates.
    fullWidthButton: templateFooter?.fullWidthButton ?? true,
    buttonBackgroundColor:
      templateFooter?.buttonBackgroundColor ?? "#2E4E49",
    buttonTextColor:
      templateFooter?.buttonTextColor ?? "#ffffff",
  }));

  // Pages state. Header/footer are shared, so they are removed
  // from each page.
  // Pages state. Header/footer are shared by default.
  // A page only stores its own header/footer when custom mode is used.
  const [pages, setPages] = useState(() =>
    normalizeFormPages(
      selectedTemplate?.pages ?? [getDefaultPage()]
    ).map((page) => ({
      ...page,

      // Decide whether this page uses its own header/footer.
      useCustomHeader: page.useCustomHeader ?? false,
      useCustomFooter: page.useCustomFooter ?? false,

      // Preserve existing custom settings without creating unnecessary
      // page-specific copies for pages using the shared defaults.
      ...(page.header ? {
        header: {
          ...defaultHeader,
          ...page.header,
        },
      } : {}),

      ...(page.footer ? {
        footer: {
          ...defaultFooter,
          ...page.footer,
        },
      } : {}),
    }))
  );

  // The page currently open (visible) in the preview.
  const activePageId = pages.find(
    (page) => page.open && page.visible !== false
  )?.id;

  // Load an existing form when the editor is opened in edit mode.
  useEffect(() => {
    if (!formId) {
      setIsFormLoading(false);
      return;
    }

    const loadSavedForm = async () => {
      try {
        setIsFormLoading(true);
        setLoadError("");

        const response = await fetch(
          `/app/api/forms/${formId}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load saved form"
          );
        }

        const savedForm = result.form;
        const savedFormData = savedForm.formData || {};

        // Restore the saved form title.
        setFormTitle(savedForm.title || templateTitle);

        // Restore shared header.
        setHeader({
          ...defaultHeader,
          ...(savedFormData.header || {}),
        });

        // Restore shared footer.
        const savedFooter = savedFormData.footer || {};

        setFooter({
          ...defaultFooter,
          ...savedFooter,
          fullWidthButton: savedFooter.fullWidthButton ?? true,
          buttonBackgroundColor:
            savedFooter.buttonBackgroundColor ?? "#2E4E49",
          buttonTextColor:
            savedFooter.buttonTextColor ?? "#ffffff",
        });

        // Restore the complete page structure.
        // This preserves rows, rootElements and their position anchors.
        setPages(
          normalizeFormPages(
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
          }))
        );

      } catch (error) {
        console.error("Error loading saved form:", error);
        setLoadError(error.message);
      } finally {
        setIsFormLoading(false);
      }
    };

    loadSavedForm();
  }, [formId]);

  // handle save form this run when the parent send the click via braodcast and effect reun below 
 const handleSaveForm = useCallback(async () => {
    try {
        const formData = {
            pages,
            header,
            footer,
        };

        const response = await fetch("/app/api/forms", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                title: formTitle || templateTitle,
                templateId,
                status: "draft",
                formData,
            }),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to save form");
        }

        console.log("Form saved successfully:", result.form);
        console.log("CHILD: API save successful");

        // Send success response to parent
        const channel = new BroadcastChannel("form-editor");

        channel.postMessage({
            type: "SAVE_SUCCESS",
            form: result.form,
        });

        channel.close();

    } catch (error) {
        console.error("Error saving form:", error);

        // Send error response to parent
        const channel = new BroadcastChannel("form-editor");

        channel.postMessage({
            type: "SAVE_ERROR",
            error: error.message,
        });

        channel.close();
    }
}, [pages, header, footer, templateId, formTitle, templateTitle]);


  // this saves the click save button request from the parent and on clcik of this child kow to run the handl save message 
 useEffect(() => {
    const channel = new BroadcastChannel("form-editor");

    channel.onmessage = (event) => {
        if (event.data?.type === "SAVE_FORM") {
            console.log("Save request received from parent");

            handleSaveForm();
        }
    };

    return () => {
        channel.close();
    };
}, [handleSaveForm]);

const handlePublishForm = useCallback(async () => {
    try {
        // 1. Make sure we have an existing form ID.
        if (!formId) {
            throw new Error("Form ID is missing");
        }

        // 2. Prepare the latest editor data.
        const formData = {
            pages,
            header,
            footer,
        };

        // 3. PATCH the existing form.
        const response = await fetch(`/app/api/forms/${formId}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                title: formTitle || templateTitle,
                templateId,
                status: "published",
                formData,
            }),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to publish form");
        }

        console.log("Form published successfully:", result.form);

        // 4. Notify the parent that publishing succeeded.
        const channel = new BroadcastChannel("form-editor");

        channel.postMessage({
            type: "SAVE_SUCCESS",
            form: result.form,
        });

        channel.close();

    } catch (error) {
        console.error("Error publishing form:", error);

        // 5. Notify the parent that publishing failed.
        const channel = new BroadcastChannel("form-editor");

        channel.postMessage({
            type: "SAVE_ERROR",
            error: error.message,
        });

        channel.close();
    }
}, [formId, pages, header, footer, templateId, formTitle, templateTitle]);

useEffect(() => {
    const channel = new BroadcastChannel("form-editor");

    channel.onmessage = (event) => {
        if (event.data?.type === "SAVE_FORM") {
            handleSaveForm();
        }

        if (event.data?.type === "PUBLISH_FORM") {
            console.log("Publish request received from parent");
            handlePublishForm();
        }
    };

    return () => {
        channel.close();
    };
}, [handleSaveForm, handlePublishForm]);

  // -------------------------------------------------------------------
  // 4.2 SHOPIFY PRODUCTS (fetch + pagination)
  // -------------------------------------------------------------------

  const productFetcher = useFetcher();

  const [shopifyProducts, setShopifyProducts] = useState([]);

  const [productPageInfo, setProductPageInfo] = useState({
    hasNextPage: false,
    endCursor: null,
  });

  //
  // ======================================================
  // FIND SELECTED PAGE AND ROW
  // ======================================================

  // Get the latest selected page from pages state.
  const selectedPage = pages.find(
    (page) =>
      String(page.id) === String(selectedTarget?.pageId)
  );

  // Get the selected row from that page.
  const selectedRow = selectedPage?.rows?.find(
    (row) =>
      String(row.id) === String(selectedTarget?.rowId)
  );

  // ======================================================
  // DELETE SELECTED PAGE AND OPEN PREVIOUS PAGE
  // ======================================================

  const handleDeletePage = () => {
    const pageId = selectedTarget?.pageId;

    if (!pageId) return;

    setPages((previousPages) => {
      const selectedIndex = previousPages.findIndex(
        (page) => String(page.id) === String(pageId)
      );

      if (selectedIndex === -1) return previousPages;

      // Never delete the last remaining page.
      if (previousPages.length <= 1) return previousPages;

      // Remove selected page.
      const updatedPages = previousPages.filter(
        (page) => String(page.id) !== String(pageId)
      );

      // Find previous page (or next page if first page was deleted).
      const nextSelectedIndex = Math.max(0, selectedIndex - 1);

      const nextPage = updatedPages[nextSelectedIndex];

      // Close all pages and open the previous page.
      const finalPages = updatedPages.map((page) => ({
        ...page,
        open: String(page.id) === String(nextPage.id),
      }));

      // Update selected page settings target.
      setSelectedTarget({
        type: "page",
        pageId: nextPage.id,
      });

      return finalPages;
    });
  };
  const updateSelectedPage = (updates) => {
    setPages((previousPages) =>
      previousPages.map((page) => {
        // Only update the page currently selected in PageSettings.
        if (String(page.id) !== String(selectedTarget?.pageId)) {
          return page;
        }

        const updatedPage = {
          ...page,
          ...updates,
        };
        // ---------------------------------------------------
        // CASE 1: Enable custom header for this page.
        // Create an independent copy of the shared header.
        // Preserve an existing custom header when switching
        // custom mode off and on again.
        // ---------------------------------------------------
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

        // ---------------------------------------------------
        // CASE 2: Enable custom footer for this page.
        // Create an independent copy of the shared footer.
        // Preserve an existing custom footer when switching
        // custom mode off and on again.
        // ---------------------------------------------------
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
  // ======================================================
  // UPDATE SELECTED ROW
  // ======================================================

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

  // True when the next response should be appended to the list
  // (set by "Load more"), false when it should replace the list.
  const appendProductsRef = useRef(false);

  // Fetch the first 5 products on mount.
  useEffect(() => {
    if (productFetcher.state === "idle" && !productFetcher.data) {
      productFetcher.load("/app/products");
    }
  }, []);

  // Receive products from Shopify.
  useEffect(() => {
    if (!productFetcher.data) return;

    const newProducts = productFetcher.data.products || [];

    // Capture the value BEFORE resetting the ref.
    const shouldAppend = appendProductsRef.current;

    setShopifyProducts((previousProducts) => {
      if (!shouldAppend) {
        return newProducts;
      }

      const existingIds = new Set(
        previousProducts.map((product) => product.id)
      );

      const uniqueNewProducts = newProducts.filter(
        (product) => !existingIds.has(product.id)
      );

      return [...previousProducts, ...uniqueNewProducts];
    });

    setProductPageInfo(
      productFetcher.data.pageInfo || {
        hasNextPage: false,
        endCursor: null,
      }
    );

    appendProductsRef.current = false;
  }, [productFetcher.data]);

  // Fetch the next 5 products ONLY when "Load more" is clicked.
  const loadMoreProducts = () => {
    if (
      !productPageInfo.hasNextPage ||
      !productPageInfo.endCursor ||
      productFetcher.state !== "idle"
    ) {
      return;
    }

    appendProductsRef.current = true;

    const params = new URLSearchParams({
      after: productPageInfo.endCursor,
    });

    productFetcher.load(`/app/products?${params.toString()}`);
  };

  // Loading states.
  const productsLoading =
    productFetcher.state === "loading" &&
    shopifyProducts.length === 0;

  const productsLoadingMore =
    productFetcher.state === "loading" &&
    shopifyProducts.length > 0;


  // -------------------------------------------------------------------
  // 4.3 UNDO / REDO HISTORY + KEYBOARD SHORTCUTS
  // Tracks changes to pages, header and footer.
  // -------------------------------------------------------------------

  const historyRef = useRef({
    past: [],
    present: null,
    future: [],
    lastChangeAt: 0,
  });

  const [historyStatus, setHistoryStatus] = useState({
    canUndo: false,
    canRedo: false,
  });

  const updateHistoryStatus = () => {
    setHistoryStatus({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  };

  // Create an independent snapshot of the form data.
  const createFormSnapshot = () =>
    structuredClone({
      pages,
      header,
      footer,
    });

  // Automatically record form changes.
  useEffect(() => {
    const nextSnapshot = createFormSnapshot();
    const history = historyRef.current;

    // Save the initial form state.
    if (!history.present) {
      history.present = nextSnapshot;
      updateHistoryStatus();
      return;
    }

    // Ignore unchanged data.
    if (
      JSON.stringify(nextSnapshot) ===
      JSON.stringify(history.present)
    ) {
      return;
    }

    const now = Date.now();

    // Group rapid changes (e.g. typing) into one undo step.
    const isSameEditingGroup =
      now - history.lastChangeAt < 500;

    if (!isSameEditingGroup) {
      history.past.push(history.present);

      // Keep a maximum of 50 undo steps.
      if (history.past.length > 50) {
        history.past.shift();
      }
    }

    history.present = nextSnapshot;
    history.future = [];
    history.lastChangeAt = now;

    updateHistoryStatus();
  }, [pages, header, footer]);

  // UNDO
  const handleUndo = () => {
    const history = historyRef.current;

    if (history.past.length === 0) return;

    const previousSnapshot = history.past.pop();

    // Save the current state for Redo.
    history.future.unshift(
      structuredClone(history.present)
    );

    history.present = previousSnapshot;
    history.lastChangeAt = 0;

    // Restore the form data.
    setPages(previousSnapshot.pages);
    setHeader(previousSnapshot.header);
    setFooter(previousSnapshot.footer);

    // Clear selection because it may refer to an old element version.
    setSelectedElement(null);

    updateHistoryStatus();
  };

  // REDO
  const handleRedo = () => {
    const history = historyRef.current;

    if (history.future.length === 0) return;

    const nextSnapshot = history.future.shift();

    // Save the current state for Undo.
    history.past.push(
      structuredClone(history.present)
    );

    history.present = nextSnapshot;
    history.lastChangeAt = 0;

    // Restore the form data.
    setPages(nextSnapshot.pages);
    setHeader(nextSnapshot.header);
    setFooter(nextSnapshot.footer);

    setSelectedElement(null);

    updateHistoryStatus();
  };

  // Keyboard shortcuts:
  //   Ctrl/Cmd + Z          = Undo
  //   Ctrl/Cmd + Shift + Z  = Redo
  //   Ctrl/Cmd + Y          = Redo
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

      // Undo: Ctrl/Cmd + Z
      if (event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      }

      // Redo: Ctrl/Cmd + Shift + Z
      else if (
        event.key.toLowerCase() === "z" &&
        event.shiftKey
      ) {
        event.preventDefault();
        handleRedo();
      }

      // Redo: Ctrl/Cmd + Y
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


  // -------------------------------------------------------------------
  // 4.4 ELEMENT PICKER (open + add element)
  // -------------------------------------------------------------------

  // Opens the same picker from ElementsPanel (sidebar) or LivePreview.
  //   Sidebar call : (pageId, rowId, event, extraTarget)
  //   Preview call : (targetObject, event)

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

      // Give row-triggered popovers a little more horizontal spacing.
      const isRowAddButton =
        !isPreviewTarget &&
        target.rowId != null &&
        event.currentTarget.classList.contains("element-tree__add");

      const horizontalGap = isRowAddButton ? 150 : 8;

      left = buttonRect.right + horizontalGap;

      // Flip to the left if there isn't enough space.
      if (left + modalWidth > window.innerWidth - 12) {
        left = buttonRect.left - modalWidth - horizontalGap;
      }

      // Keep the popover inside the viewport.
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


  // Select a page.
  const handleSelectPage = (page) => {
    setSelectedElement(null);

    setSelectedTarget({
      type: "page",
      pageId: page.id,
    });
  };

  // Select a row.
  const handleSelectRow = (pageId, row) => {
    setSelectedElement(null);

    setSelectedTarget({
      type: "row",
      pageId,
      rowId: row.id,
    });
  };
  // ======================================================
  // SELECT AN EXISTING ELEMENT
  // Used when clicking First Name, Email, Phone, headers,
  // footers, and other elements in the preview.
  // ======================================================

  const handleSelectExistingElement = (element, pageId = null) => {
    // Allow outside-click handler to clear the selection.
    if (!element) {
      setSelectedElement(null);
      setSelectedElementPageId(null);
      setSelectedTarget(null);
      return;
    }

    const isHeader = element?.type === "form_header";
    const isFooter = element?.type === "form_footer";

    // Find the page that owns this custom header/footer.
    const matchingCustomPage = pages.find((page) => {
      if (isHeader) {
        return (
          page.useCustomHeader === true &&
          String(page.header?.id) === String(element?.id)
        );
      }

      if (isFooter) {
        return (
          page.useCustomFooter === true &&
          String(page.footer?.id) === String(element?.id)
        );
      }

      return false;
    });

    // A page ID is used only for a custom header/footer.
    // Shared header/footer always use null.
    const resolvedPageId =
      pageId ?? matchingCustomPage?.id ?? null;

    setSelectedElement(element);
    setSelectedElementPageId(resolvedPageId);
    setSelectedTarget(null);
  };
  // ElementsPanel: open settings only, never show the preview toolbar.
  const handleSelectPanelElement = (element, pageId = null) => {
    setSelectedPreviewElementId(null);
    handleSelectExistingElement(element, pageId);
  };

  // LivePreview: open settings and control the floating toolbar.
  const handleSelectPreviewElement = (element, pageId = null) => {
    // Outside click: clear both selections.
    if (!element) {
      setSelectedPreviewElementId(null);
      handleSelectExistingElement(null);
      return;
    }

    // Clicking the currently selected preview element toggles it off.
    if (String(selectedPreviewElementId) === String(element.id)) {
      setSelectedPreviewElementId(null);
      handleSelectExistingElement(null);
      return;
    }

    // Select the new preview element.
    setSelectedPreviewElementId(element.id);
    handleSelectExistingElement(element, pageId);
  };

  // Adds the picked element at the requested position
  // (or appends it when added from the sidebar).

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

        // CASE 0: INSERT A STANDALONE ELEMENT BETWEEN ROWS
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

        // CASE 0.5: INSERT BETWEEN STANDALONE ELEMENTS
        if (
          collection === "rootElements" &&
          referenceElementId != null &&
          (placement === "before" || placement === "after")
        ) {
          const rootElements = [...(page.rootElements || [])];

          const targetIndex = rootElements.findIndex(
            (element) => String(element.id) === String(referenceElementId)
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

        // CASE 1: INSERT INTO A ROW AT THE EXACT SELECTED POSITION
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

              const insertIndex =
                placement === "before"
                  ? targetIndex
                  : targetIndex + 1;

              items.splice(insertIndex, 0, newElement);

              return {
                ...row,
                [targetCollection]: items,
              };
            }),
          };
        }

        // CASE 2: PREVIEW INSERTION BESIDE A ROOT ELEMENT
        // Convert the target and new element into a row
        // while preserving the target's exact visual position.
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

          // Remove the target from rootElements.
          let rootElements = originalRootElements.filter(
            (element) => String(element.id) !== String(elementId)
          );

          // Remove old positioning metadata from the target.
          const updatedTarget = { ...targetElement };

          delete updatedTarget.insertBeforeRowId;
          delete updatedTarget.insertAfterRowId;

          // Generate the new row ID before assigning anchors.
          const newRowId = crypto.randomUUID();

          let insertAt = rows.length;

          // Find the target's existing anchor row.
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

          // CASE A: Target is anchored BEFORE an existing row.
          if (beforeRowIndex !== -1) {
            insertAt = beforeRowIndex;

            // Move only the preceding elements from the same
            // before-row group to immediately before the new row.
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

          // CASE B: Target is anchored AFTER an existing row.
          else if (afterRowIndex !== -1) {
            insertAt = afterRowIndex + 1;

            // Elements after the target in the same after-row
            // group must move after the new row.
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

            // Keep standalone elements before the target
            // immediately before the new row, and elements
            // after the target immediately after the new row.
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

          // Create the new row at the target's visual position.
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

        // CASE 3: PREVIEW INSERTION ABOVE OR BELOW A ROOT ELEMENT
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

        // CASE 4: SIDEBAR ADD ELEMENT INTO A ROW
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

        // CASE 5: SIDEBAR INSERTION AT A SPECIFIC POSITION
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

        // CASE 6: NORMAL SIDEBAR ADD ELEMENT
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


  // -------------------------------------------------------------------
  // 4.5 ELEMENT / ROW / PAGE ACTIONS
  // -------------------------------------------------------------------

  // UPDATE SELECTED ELEMENT (used by ElementSettings)
  // Header and footer update their shared state.
  // Normal elements update inside pages.
  // UPDATE SELECTED ELEMENT (used by ElementSettings)
  // Page-specific headers/footers update inside the selected page.
  // Otherwise, they update the shared default header/footer.
  // Normal elements update inside pages.

  // UPDATE SELECTED ELEMENT (used by ElementSettings)
  // Page-specific headers/footers update inside their own page.
  // Otherwise, headers/footers update the shared default.
  // Normal elements update inside pages.

  const updateSelectedElement = (updatedElement) => {
    // Find the page associated with the selected custom element.
    const selectedCustomPage = pages.find(
      (page) =>
        String(page.id) === String(selectedElementPageId)
    );

    // ---------------------------------------------------
    // PAGE-SPECIFIC HEADER
    // ---------------------------------------------------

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

    // ---------------------------------------------------
    // PAGE-SPECIFIC FOOTER
    // ---------------------------------------------------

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

    // ---------------------------------------------------
    // SHARED HEADER
    // This works from Page 1, Page 2, Page 3, etc.
    // ---------------------------------------------------

    if (updatedElement.type === "form_header") {
      setHeader((previousHeader) => ({
        ...previousHeader,
        ...updatedElement,
      }));

      setSelectedElement(updatedElement);
      setSelectedElementPageId(null);
      return;
    }

    // ---------------------------------------------------
    // SHARED FOOTER
    // This works from any page displaying the shared footer.
    // ---------------------------------------------------

    if (updatedElement.type === "form_footer") {
      setFooter((previousFooter) => ({
        ...previousFooter,
        ...updatedElement,
      }));

      setSelectedElement(updatedElement);
      setSelectedElementPageId(null);
      return;
    }

    // ---------------------------------------------------
    // NORMAL PAGE ELEMENT
    // ---------------------------------------------------

    setPages((previousPages) =>
      updateElementInPages(
        previousPages,
        updatedElement.id,
        () => updatedElement
      )
    );

    setSelectedElement(updatedElement);
  };



  // SHOW OR HIDE ELEMENT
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

  // DELETE ELEMENT
  // After deleting:
  //  - Empty rows are removed.
  //  - Rows with one remaining element become root elements.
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

      // Normalize rows after deleting the element.
      return normalizeRows(updatedPages);
    });

    setSelectedElement(null);
  };

  // DUPLICATE ELEMENT
  // Inserts the duplicate immediately after the original element.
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

    // Returns a copy of `items` with the duplicate placed after the original.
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

  // SHOW OR HIDE ROW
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

  // DUPLICATE ROW (inserted right after the original row)
  const handleDuplicateRow = (pageId, rowId) => {
    setPages((previousPages) =>
      previousPages.map((page) => {
        if (page.id !== pageId) return page;

        const rowIndex = (page.rows ?? []).findIndex(
          (row) => row.id === rowId
        );

        if (rowIndex === -1) return page;

        const duplicateRow = createDuplicateRow(page.rows[rowIndex]);

        const updatedRows = [...page.rows];

        updatedRows.splice(rowIndex + 1, 0, duplicateRow);

        return {
          ...page,
          rows: updatedRows,
        };
      })
    );
  };

  // DELETE ROW

  const handleDeleteRow = (pageId, rowId) => {
    // Collect IDs of elements inside the deleted row.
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

        // Remove the row.
        const updatedRows = originalRows.filter(
          (row) => String(row.id) !== String(rowId)
        );

        const survivingRowIds = new Set(
          updatedRows.map((row) => String(row.id))
        );

        // Find the nearest surviving rows.
        const nextRow = originalRows
          .slice(deletedIndex + 1)
          .find((row) => survivingRowIds.has(String(row.id)));

        const previousRow = originalRows
          .slice(0, deletedIndex)
          .reverse()
          .find((row) => survivingRowIds.has(String(row.id)));

        // Repair standalone elements pointing to the deleted row.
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

            // No rows remain, so make it an unanchored root element.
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
    // Return to the same page's settings.
    setSelectedTarget({
      type: "page",
      pageId,
    });
    setSelectedTarget(null);
  };
  // DUPLICATE PAGE (page + all its rows and elements)

  const handleDuplicatePage = (pageId) => {
    setPages((previousPages) => {
      const pageIndex = previousPages.findIndex(
        (page) => page.id === pageId
      );

      if (pageIndex === -1) return previousPages;

      const originalPage = previousPages[pageIndex];

      // 1. Duplicate rows and remember each old row ID's new ID.
      const rowIdMap = new Map();

      const duplicatedRows = (originalPage.rows ?? []).map((row) => {
        const duplicatedRow = createDuplicateRow(row);

        rowIdMap.set(String(row.id), duplicatedRow.id);

        return duplicatedRow;
      });

      // 2. Duplicate standalone elements and update their row anchors.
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

      // 3. Create the duplicated page.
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

      // 4. Close other pages and insert the duplicate after the original.
      const updatedPages = previousPages.map((page) => ({
        ...page,
        open: false,
      }));

      updatedPages.splice(pageIndex + 1, 0, duplicatePage);

      return updatedPages;
    });

    setSelectedElement(null);
  };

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

  // =====================================================================
  // PREVIEW COLLISION DETECTION
  //
  // Priority:
  // 1. previewRowInsert
  // 2. previewDrop
  // 3. rootDrop
  //
  // This ensures small insertion zones are selected before the
  // large general preview drop area.
  // =====================================================================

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
    // Priority only resolves equal-distance targets.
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


  // Expand settings panel when custom header/footer is enabled
  // and its text editor is displayed in PageSettings.
  const isPageSettingsExpanded =
    selectedTarget?.type === "page" &&
    (
      selectedPage?.useCustomHeader === true ||
      selectedPage?.useCustomFooter === true
    );


  // -------------------------------------------------------------------
  // 4.7 RENDER
  // Layout: [ Sidebar ] [ Settings panel ] [ Live preview ]
  // -------------------------------------------------------------------

  return (
    <div className="template-editor">

      {/* Main content */}
      <div
        className={`template-editor__main ${isSidebarCollapsed
          ? "template-editor__main--collapsed"
          : (
            isPageSettingsExpanded ||
            ["paragraph", "form_header", "form_footer", "consent"].includes(
              selectedElement?.type
            )
          )
            ? "template-editor__main--paragraph"
            : "template-editor__main--expanded"
          }`}
      >

        {/* ---------------------------------------------------------- */}
        {/* SIDEBAR                                                    */}
        {/* ---------------------------------------------------------- */}
        <div
          className={`template-editor__sidebar ${isSidebarCollapsed
            ? "template-editor__sidebar--collapsed"
            : ""
            }`}
        >
          <div className="template-editor__sidebar-options">
            <BlockStack gap="100">
              {sidebarOptions.map((option, index) => (
                <React.Fragment key={option.label}>
                  {/* Divider before "Mail" and "Translation" */}
                  {index === 4 || index === 7 ? (
                    <Box paddingBlock="200">
                      <Divider />
                    </Box>
                  ) : null}

                  <Tooltip
                    content={option.label}
                    disabled={!isSidebarCollapsed}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedOption(option.label)}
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
                  </Tooltip>
                </React.Fragment>
              ))}
            </BlockStack>
          </div>

          {/* Collapse / expand sidebar */}
          <div className="template-editor__collapse">
            <Divider />

            <Tooltip
              content={
                isSidebarCollapsed
                  ? "Expand sidebar"
                  : "Collapse sidebar"
              }
            >
              <Button
                fullWidth
                variant="tertiary"
                icon={MenuIcon}
                onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                accessibilityLabel={
                  isSidebarCollapsed
                    ? "Expand sidebar"
                    : "Collapse sidebar"
                }
              >
                {isSidebarCollapsed ? "" : "Collapse Sidebar"}
              </Button>
            </Tooltip>
          </div>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* SETTINGS PANEL                                             */}
        {/* Shows ElementSettings when an element is selected,         */}
        {/* otherwise the panel for the chosen sidebar option.         */}
        {/* ---------------------------------------------------------- */}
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
                    // Element picker popover
                    elementPickerOpen={elementPickerOpen}
                    setElementPickerOpen={setElementPickerOpen}
                    elementTarget={elementTarget}
                    setElementTarget={setElementTarget}
                    elementPickerPosition={elementPickerPosition}
                    setElementPickerPosition={setElementPickerPosition}
                    openElementPicker={openElementPicker}
                    // Element toolbox actions
                    onToggleElementVisibility={handleToggleElementVisibility}
                    onDuplicateElement={handleDuplicateElement}
                    onDeleteElement={handleDeleteElement}
                    // Row toolbox actions
                    onToggleRowVisibility={handleToggleRowVisibility}
                    onDuplicateRow={handleDuplicateRow}
                    onDeleteRow={handleDeleteRow}
                    // Page toolbox actions
                    onDuplicatePage={handleDuplicatePage}
                    header={header}
                    footer={footer}
                    //select handlers pass to pannel 
                    onSelectElement={handleSelectPanelElement}
                    onSelectPage={handleSelectPage}
                    onSelectRow={handleSelectRow}
                    normalizeRows={normalizeRows}
                  />
                )}

                {/* Placeholder panels for the other sidebar options */}
                {selectedOption === "Edit with AI" && (
                  <Text as="p">
                    Use AI to help build and customize your form.
                  </Text>
                )}

                {selectedOption === "Appearance" && (
                  <Text as="p">
                    Customize colors, fonts, and form styles here.
                  </Text>
                )}

                {selectedOption === "After submit" && (
                  <Text as="p">
                    Configure the message shown after submission.
                  </Text>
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

        {/* ---------------------------------------------------------- */}
        {/* LIVE PREVIEW                                               */}
        {/* ---------------------------------------------------------- */}
        <div className="template-editor__preview">

          {/* Toolbar (outside the preview card) */}
          <div className="live-preview__toolbar">

            {/* LEFT: Form title */}
            <div className="live-preview__toolbar-left">
              <InlineStack blockAlign="center" gap="200">
                <Text variant="bodyMd" fontWeight="semibold">
                  {templateTitle}
                </Text>

                <Badge tone="secondary">Draft</Badge>

                <Button
                  variant="plain"
                  icon={MenuHorizontalIcon}
                  accessibilityLabel="More options"
                />
              </InlineStack>
            </div>

            {/* CENTER: Language */}
            <div className="live-preview__toolbar-center">
              <Button
                variant="plain"
                disclosure="down"
                icon={LanguageIcon}
              >
                English
              </Button>
            </div>

            {/* RIGHT: Preview toggles and undo / redo */}
            <div className="live-preview__toolbar-right">

              {/* Editor mode / model preview toggle */}
              <Tooltip content={isModelPreview ? "Mode editor" : "Toggle model preview"}>
                <button
                  type="button"
                  className={`toolbar-icon-button ${isModelPreview ? "active" : ""}`}
                  onClick={() => setIsModelPreview((prev) => !prev)}
                  aria-label={isModelPreview ? "Mode editor" : "Toggle model preview"}
                >
                  <Icon source={CursorIcon} />
                </button>
              </Tooltip>

              {/* Mobile preview toggle */}
              <Tooltip content="Mobile preview">
                <button
                  type="button"
                  className={`toolbar-icon-button ${isMobilePreview ? "active" : ""}`}
                  onClick={() => setIsMobilePreview((prev) => !prev)}
                  aria-label="Mobile preview"
                >
                  <Icon source={MobileIcon} />
                </button>
              </Tooltip>

              {/* Undo / Redo */}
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

          {/* Preview with its own drag & drop context */}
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
              formSettings={selectedTemplate}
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

        {/* Shared element picker (used by both the sidebar and the preview) */}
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
    </div>
  );
}