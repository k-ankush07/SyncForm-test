
import React from "react";
import { SaveBar } from "@shopify/app-bridge-react";

export default function FormSaveDiscard({
    hasUnsavedChanges,
    isSaving,
    onSave,
    onDiscard,
}) {
    if (!hasUnsavedChanges) return null;

    return (
        <SaveBar id="form-save-bar">
            <button
                type="button"
                onClick={onDiscard}
                disabled={isSaving}
            >
                Discard
            </button>

            <button
                type="button"
                variant="primary"
                onClick={onSave}
                disabled={isSaving}
            >
                {isSaving ? "Saving..." : "Save"}
            </button>
        </SaveBar>
    );
}
