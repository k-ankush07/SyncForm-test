
import { useState } from "react";

export function useFormSelection(pages) {
  // Current element selection
  const [selectedElement, setSelectedElement] = useState(null);

  // Preview toolbar selection
  const [selectedPreviewElementId, setSelectedPreviewElementId] =
    useState(null);

  // Page associated with a custom header/footer
  const [selectedElementPageId, setSelectedElementPageId] =
    useState(null);

  // Current page or row settings selection
  const [selectedTarget, setSelectedTarget] = useState(null);

  // Select a page
  const handleSelectPage = (page) => {
    setSelectedElement(null);

    setSelectedTarget({
      type: "page",
      pageId: page.id,
    });
  };

  // Select a row
  const handleSelectRow = (pageId, row) => {
    setSelectedElement(null);

    setSelectedTarget({
      type: "row",
      pageId,
      rowId: row.id,
    });
  };

  // Select an existing element
  const handleSelectExistingElement = (element, pageId = null) => {
    if (!element) {
      setSelectedElement(null);
      setSelectedElementPageId(null);
      setSelectedTarget(null);
      return;
    }

    const isHeader = element?.type === "form_header";
    const isFooter = element?.type === "form_footer";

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

    const resolvedPageId =
      pageId ?? matchingCustomPage?.id ?? null;

    setSelectedElement(element);
    setSelectedElementPageId(resolvedPageId);
    setSelectedTarget(null);
  };

  // ElementsPanel selection
  const handleSelectPanelElement = (element, pageId = null) => {
    setSelectedPreviewElementId(null);
    handleSelectExistingElement(element, pageId);
  };

  // LivePreview selection
  const handleSelectPreviewElement = (element, pageId = null) => {
    if (!element) {
      setSelectedPreviewElementId(null);
      handleSelectExistingElement(null);
      return;
    }

    if (String(selectedPreviewElementId) === String(element.id)) {
      setSelectedPreviewElementId(null);
      handleSelectExistingElement(null);
      return;
    }

    setSelectedPreviewElementId(element.id);
    handleSelectExistingElement(element, pageId);
  };

  return {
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
    handleSelectExistingElement,
    handleSelectPanelElement,
    handleSelectPreviewElement,
  };
}
