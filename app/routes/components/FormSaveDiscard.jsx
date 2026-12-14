
import React from "react";
import { Button, InlineStack } from "@shopify/polaris";

export default function FormSaveDiscard({
    hasUnsavedChanges,
    isSaving,
    onSave,
    onDiscard,
}) {
    if (!hasUnsavedChanges) return null;

    return (
        <div className="form-save-discard">
            <InlineStack align="center" gap="300">
                <Button
                    onClick={onDiscard}
                    disabled={isSaving}
                >
                    Discard
                </Button>

                <Button
                    variant="primary"
                    onClick={onSave}
                    loading={isSaving}
                    disabled={isSaving}
                >
                    Save
                </Button>
            </InlineStack>
        </div>
    );
}
