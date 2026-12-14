
import React from "react";

export default function FormSaveDiscard({
    hasUnsavedChanges,
    isSaving,
    onSave,
    onDiscard,
}) {
    console.log("FormSaveDiscard Props:", {
    hasUnsavedChanges,
    isSaving,
});
    if (!hasUnsavedChanges) return null;

    return (
        <>
            <button
                disabled={isSaving}
                onClick={onDiscard}
            >
                Discard
            </button>

            <button
                variant="primary"
                disabled={isSaving}
                onClick={onSave}
            >
                {isSaving ? "Saving..." : "Save"}
            </button>
        </>
    );
}
