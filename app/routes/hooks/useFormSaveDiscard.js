
import { useCallback, useEffect, useRef, useState } from "react";

export default function useFormSaveDiscard({
    onSaveSuccess,
    onSaveError,
}) {
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState("idle");

    const channelRef = useRef(null);
    const saveTimeoutRef = useRef(null);
    const hideSaveBarTimerRef = useRef(null);

    const onSaveSuccessRef = useRef(onSaveSuccess);
    const onSaveErrorRef = useRef(onSaveError);

    // Always use the latest callbacks.
    useEffect(() => {
        onSaveSuccessRef.current = onSaveSuccess;
        onSaveErrorRef.current = onSaveError;
    }, [onSaveSuccess, onSaveError]);

    // Listen for messages from FormEditor.
    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel("form-editor");

        channelRef.current = channel;

        channel.onmessage = (event) => {
            const { type, form, error, payload } = event.data || {};

            switch (type) {
                case "FORM_DIRTY_STATE": {
                    const dirty = Boolean(payload?.hasUnsavedChanges);
                    setHasUnsavedChanges(dirty);
                    if (dirty) {
                        if (hideSaveBarTimerRef.current) {
                            clearTimeout(hideSaveBarTimerRef.current);
                            hideSaveBarTimerRef.current = null;
                        }
                        setSaveStatus((current) =>
                            current === "saving" ? current : "idle"
                        );
                    }
                    break;
                }

            case "FORM_SAVE_SUCCESS": {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    setIsSaving(false);
    setHasUnsavedChanges(false);
    setSaveStatus("idle");

    onSaveSuccessRef.current?.(form);
    break;
}

                case "SAVE_ERROR": {
                    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
                    setIsSaving(false);
                    setSaveStatus("error");

                    onSaveErrorRef.current?.(
                        error || payload || "Failed to save form."
                    );
                    break;
                }

                default:
                    break;
            }
        };

        return () => {
            channel.close();
            channelRef.current = null;
        };
    }, []);

    // Show or hide the Shopify Save Bar.
    useEffect(() => {
        if (!window.shopify?.saveBar) return;

        if (hasUnsavedChanges || isSaving || saveStatus === "saved") {
            window.shopify.saveBar.show("form-editor-save-bar");
        } else {
            window.shopify.saveBar.hide("form-editor-save-bar");
        }
    }, [hasUnsavedChanges, isSaving, saveStatus]);

    useEffect(() => () => {
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }
        if (hideSaveBarTimerRef.current) {
            clearTimeout(hideSaveBarTimerRef.current);
        }
    }, []);

    // Send commands to FormEditor.
    const sendCommand = useCallback((type) => {
        channelRef.current?.postMessage({ type });
    }, []);


const handleSave = useCallback(() => {
    if (isSaving) return;

    setIsSaving(true);
    setSaveStatus("saving");
    window.shopify?.saveBar?.show("form-editor-save-bar");
    sendCommand("SAVE_FORM");

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
        setIsSaving(false);
        setSaveStatus("error");
    }, 15000);
}, [isSaving, sendCommand]);

    const handleDiscard = useCallback(() => {
        if (!hasUnsavedChanges || isSaving) return;

        sendCommand("DISCARD_FORM");
    }, [hasUnsavedChanges, isSaving, sendCommand]);

    return {
        hasUnsavedChanges,
        isSaving,
        saveStatus,
        handleSave,
        handleDiscard,
    };
}
