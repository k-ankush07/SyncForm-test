
import { useCallback, useEffect, useRef, useState } from "react";

export default function useFormSaveDiscard({
    onSaveSuccess,
    onSaveError,
}) {
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const channelRef = useRef(null);

    // Listen for messages from FormEditor
    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel("form-editor");
        channelRef.current = channel;

        channel.onmessage = (event) => {
            const { type, payload } = event.data || {};

            if (type === "FORM_DIRTY_STATE") {
                setHasUnsavedChanges(Boolean(payload?.hasUnsavedChanges));
            }

            if (type === "SAVE_SUCCESS") {
                setIsSaving(false);
                setHasUnsavedChanges(false);
                onSaveSuccess?.(payload);
            }

            if (type === "SAVE_ERROR") {
                setIsSaving(false);
                onSaveError?.(payload);
            }
        };

        return () => {
            channel.close();
            channelRef.current = null;
        };
    }, [onSaveSuccess, onSaveError]);

    // Send commands to FormEditor
    const sendCommand = useCallback((type) => {
        if (!channelRef.current) return;

        channelRef.current.postMessage({ type });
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
