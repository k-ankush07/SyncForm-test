
import { useState, useRef, useEffect, useCallback } from "react";

export function useFormHistory({
  pages,
  header,
  footer,
  setPages,
  setHeader,
  setFooter,
  setSelectedElement,
}) {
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

  const updateHistoryStatus = useCallback(() => {
    setHistoryStatus({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);

  const createFormSnapshot = useCallback(() => {
    return structuredClone({
      pages,
      header,
      footer,
    });
  }, [pages, header, footer]);

  // Automatically record form changes.
  useEffect(() => {
    const nextSnapshot = createFormSnapshot();
    const history = historyRef.current;

    if (!history.present) {
      history.present = nextSnapshot;
      updateHistoryStatus();
      return;
    }

    if (
      JSON.stringify(nextSnapshot) ===
      JSON.stringify(history.present)
    ) {
      return;
    }

    const now = Date.now();

    const isSameEditingGroup =
      now - history.lastChangeAt < 500;

    if (!isSameEditingGroup) {
      history.past.push(history.present);

      if (history.past.length > 50) {
        history.past.shift();
      }
    }

    history.present = nextSnapshot;
    history.future = [];
    history.lastChangeAt = now;

    updateHistoryStatus();
  }, [createFormSnapshot, updateHistoryStatus]);

  // Undo
  const handleUndo = useCallback(() => {
    const history = historyRef.current;

    if (history.past.length === 0) return;

    const previousSnapshot = history.past.pop();

    history.future.unshift(
      structuredClone(history.present)
    );

    history.present = previousSnapshot;
    history.lastChangeAt = 0;

    setPages(previousSnapshot.pages);
    setHeader(previousSnapshot.header);
    setFooter(previousSnapshot.footer);

    setSelectedElement(null);

    updateHistoryStatus();
  }, [
    setPages,
    setHeader,
    setFooter,
    setSelectedElement,
    updateHistoryStatus,
  ]);

  // Redo
  const handleRedo = useCallback(() => {
    const history = historyRef.current;

    if (history.future.length === 0) return;

    const nextSnapshot = history.future.shift();

    history.past.push(
      structuredClone(history.present)
    );

    history.present = nextSnapshot;
    history.lastChangeAt = 0;

    setPages(nextSnapshot.pages);
    setHeader(nextSnapshot.header);
    setFooter(nextSnapshot.footer);

    setSelectedElement(null);

    updateHistoryStatus();
  }, [
    setPages,
    setHeader,
    setFooter,
    setSelectedElement,
    updateHistoryStatus,
  ]);

  return {
    historyStatus,
    handleUndo,
    handleRedo,
  };
}
