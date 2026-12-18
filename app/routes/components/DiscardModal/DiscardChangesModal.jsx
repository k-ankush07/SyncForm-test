
import React from "react";
import { Modal, Text } from "@shopify/polaris";

const DiscardChangesModal = ({
    isOpen,
    onClose,
    onContinue,
    onDiscard,
}) => {
    return (
        <Modal
            open={isOpen}
            onClose={onClose}
            title="Discard all unsaved changes"
            primaryAction={{
                content: "Discard changes",
                destructive: true,
                onAction: onDiscard,
            }}
            secondaryActions={[
                {
                    content: "Continue editing",
                    onAction: onContinue,
                },
            ]}
        >
            <Modal.Section>
                <Text as="p">
                    If you discard changes, you’ll delete any edits
                    you made since you last saved.
                </Text>
            </Modal.Section>
        </Modal>
    );
};

export default DiscardChangesModal;
