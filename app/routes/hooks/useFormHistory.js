
import {
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";

export function useFormHistory({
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
  isReady = true,
}) {
  // ==================================================
  // 1. HISTORY STORAGE
  // ==================================================

  const historyRef = useRef({
    past: [],
    present: null,
    future: [],
    lastChangeAt: 0,
  });

  const isHistoryInitialized = useRef(false);

  // ==================================================
  // 2. UNDO / REDO BUTTON STATUS
  // ==================================================

  const [historyStatus, setHistoryStatus] = useState({
    canUndo: false,
    canRedo: false,
  });

  const updateHistoryStatus = useCallback(() => {
    setHistoryStatus({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);

  // ==================================================
  // 3. CREATE COMPLETE FORM SNAPSHOT
  // ==================================================

  const createFormSnapshot = useCallback(() => {
    return structuredClone({
      pages,
      header,
      footer,
      formAppearance,
      afterSubmit,
    });
  }, [
    pages,
    header,
    footer,
    formAppearance,
    afterSubmit,
  ]);

  // ==================================================
  // 4. INITIALIZE HISTORY
  // ==================================================

  const initializeHistory = useCallback(
    (formData) => {
      const snapshot = structuredClone(formData);

      historyRef.current = {
        past: [],
        present: snapshot,
        future: [],
        lastChangeAt: 0,
      };

      isHistoryInitialized.current = true;

      updateHistoryStatus();
    },
    [updateHistoryStatus]
  );

  // ==================================================
  // 5. AUTOMATICALLY TRACK FORM CHANGES
  // ==================================================

  useEffect(() => {
    if (!isReady) return;

    if (!isHistoryInitialized.current) {
      initializeHistory(createFormSnapshot());
      return;
    }

    const nextSnapshot = createFormSnapshot();
    const history = historyRef.current;

    // No change? Nothing to record.
    if (
      JSON.stringify(nextSnapshot) ===
      JSON.stringify(history.present)
    ) {
      return;
    }

    const now = Date.now();

    // Group quick edits within 500ms.
    const isSameEditingGroup =
      now - history.lastChangeAt < 500;

    if (!isSameEditingGroup) {
      history.past.push(
        structuredClone(history.present)
      );

      // Maximum 50 history states.
      if (history.past.length > 50) {
        history.past.shift();
      }
    }

    history.present = nextSnapshot;

    // New edit clears Redo history.
    history.future = [];

    history.lastChangeAt = now;

    updateHistoryStatus();
  }, [
    isReady,
    createFormSnapshot,
    initializeHistory,
    updateHistoryStatus,
  ]);

  // ==================================================
  // 6. UNDO
  // ==================================================

  const handleUndo = useCallback(() => {
    const history = historyRef.current;

    if (history.past.length === 0) return;

    const previousSnapshot = history.past.pop();

    // Store current state for Redo.
    history.future.unshift(
      structuredClone(history.present)
    );

    history.present = previousSnapshot;
    history.lastChangeAt = 0;

    // Restore all five form sections.
    setPages(previousSnapshot.pages);
    setHeader(previousSnapshot.header);
    setFooter(previousSnapshot.footer);
    setFormAppearance(previousSnapshot.formAppearance);
    setAfterSubmit(previousSnapshot.afterSubmit);

    setSelectedElement(null);

    updateHistoryStatus();
  }, [
    setPages,
    setHeader,
    setFooter,
    setFormAppearance,
    setAfterSubmit,
    setSelectedElement,
    updateHistoryStatus,
  ]);

  // ==================================================
  // 7. REDO
  // ==================================================

  const handleRedo = useCallback(() => {
    const history = historyRef.current;

    if (history.future.length === 0) return;

    const nextSnapshot = history.future.shift();

    // Store current state for Undo.
    history.past.push(
      structuredClone(history.present)
    );

    history.present = nextSnapshot;
    history.lastChangeAt = 0;

    // Restore all five form sections.
    setPages(nextSnapshot.pages);
    setHeader(nextSnapshot.header);
    setFooter(nextSnapshot.footer);
    setFormAppearance(nextSnapshot.formAppearance);
    setAfterSubmit(nextSnapshot.afterSubmit);

    setSelectedElement(null);

    updateHistoryStatus();
  }, [
    setPages,
    setHeader,
    setFooter,
    setFormAppearance,
    setAfterSubmit,
    setSelectedElement,
    updateHistoryStatus,
  ]);

  // ==================================================
  // 8. RETURN
  // ==================================================

  return {
    historyStatus,
    handleUndo,
    handleRedo,
    initializeHistory,
  };
}
