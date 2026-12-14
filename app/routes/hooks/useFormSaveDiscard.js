
import { useCallback, useEffect, useRef, useState } from "react";

export default function useFormSaveDiscard({
    onSaveSuccess,
    onSaveError,
}) {
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const channelRef = useRef(null);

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
                    setHasUnsavedChanges(
                        Boolean(payload?.hasUnsavedChanges)
                    );
                    break;
                }

                case "FORM_SAVE_SUCCESS": {
                    setIsSaving(false);
                    setHasUnsavedChanges(false);

                    onSaveSuccessRef.current?.(form);
                    break;
                }

                case "SAVE_ERROR": {
                    setIsSaving(false);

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

        if (hasUnsavedChanges) {
            window.shopify.saveBar.show("form-editor-save-bar");
        } else {
            window.shopify.saveBar.hide("form-editor-save-bar");
        }

        return () => {
            window.shopify?.saveBar?.hide("form-editor-save-bar");
        };
    }, [hasUnsavedChanges]);

    // Send commands to FormEditor.
    const sendCommand = useCallback((type) => {
        channelRef.current?.postMessage({ type });
    }, []);

    const handleSave = useCallback(() => {
        if (!hasUnsavedChanges || isSaving) return;

        setIsSaving(true);
        sendCommand("SAVE_FORM");
    }, [hasUnsavedChanges, isSaving, sendCommand]);

    const handleDiscard = useCallback(() => {
        if (!hasUnsavedChanges || isSaving) return;

        sendCommand("DISCARD_FORM");
    }, [hasUnsavedChanges, isSaving, sendCommand]);

    return {
        hasUnsavedChanges,
        isSaving,
        handleSave,
        handleDiscard,
    };
}
