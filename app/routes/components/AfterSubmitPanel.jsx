
import React from "react";

import {
    BlockStack,
    Text,
    Select,
    TextField,
    Checkbox,
    Button,
    InlineStack,
} from "@shopify/polaris";

import "./AfterSubmitPanel.css";
import RichTextEditor from "./RichTextEditor/RichTextEditor";


// Collect available form fields from all pages.
function getFormFieldOptions(pages = []) {
    const options = [];
    const seen = new Set();

    const excludedTypes = [
        "form_header",
        "form_footer",
        "paragraph",
        "divider",
    ];

    const addField = (field) => {
        if (!field || typeof field !== "object") return;

        if (
            field.id == null ||
            !field.type ||
            excludedTypes.includes(field.type) ||
            seen.has(String(field.id))
        ) {
            return;
        }

        seen.add(String(field.id));

        options.push({
            label:
                field.label ||
                field.title ||
                field.name ||
                field.type,
            value: String(field.id),
        });
    };

    pages.forEach((page) => {
        // Elements inside rows
        (page.rows || []).forEach((row) => {
            (row.fields || []).forEach(addField);
            (row.elements || []).forEach(addField);
        });

        // Elements outside rows
        (page.rootElements || []).forEach(addField);
    });

    return options;
}

export default function AfterSubmitPanel({
    afterSubmit,
    onChange,
    pages = [],
}) {
const {
    redirectUrl = "",
    title = "Thanks for getting in touch!",
    message = `
        <p>
            We appreciate you contacting us.
            One of our colleagues will get back in touch with you soon.
        </p>
        <p>Have a great day!</p>
    `,
    discount = "",
} = afterSubmit || {};

const action = afterSubmit?.action || "clear_form";
;

    // Tags settings with safe defaults
    const tags = afterSubmit?.tags || {};

    const fixedTags = {
        enabled: false,
        values: "",
        ...(tags.fixedTags || {}),
    };

    const answerTags = {
        enabled: false,
        fields: [],
        ...(tags.answerTags || {}),
    };

    const ACTION_OPTIONS = [
        { label: "Clear form", value: "clear_form" },
        { label: "Redirect to page", value: "redirect" },
        { label: "Hide form", value: "hide_form" },
    ];

    const fieldOptions = getFormFieldOptions(pages);

    // Update the complete tags object.
    const updateTags = (updatedTags) => {
        onChange("tags", {
            ...tags,
            ...updatedTags,
        });
    };

    // Update fixed tag settings.
    const updateFixedTags = (key, value) => {
        updateTags({
            fixedTags: {
                ...fixedTags,
                [key]: value,
            },
        });
    };

    // Update answer-based tag settings.
    const updateAnswerTags = (key, value) => {
        updateTags({
            answerTags: {
                ...answerTags,
                [key]: value,
            },
        });
    };

    // Update one selected form field.
    const updateAnswerTagField = (index, value) => {
        const updatedFields = [...answerTags.fields];
        updatedFields[index] = value;

        updateAnswerTags("fields", updatedFields);
    };

    // Add another answer-based tag field.
    const addAnswerTagField = () => {
        updateAnswerTags("fields", [
            ...answerTags.fields,
            "",
        ]);
    };

    // Remove an answer-based tag field.
    const removeAnswerTagField = (index) => {
        const updatedFields = answerTags.fields.filter(
            (_, fieldIndex) => fieldIndex !== index
        );

        updateAnswerTags("fields", updatedFields);
    };

    return (
        <div className="after-submit-panel">

            <div className="after-submit-panel__header">
                <Text variant="headingMd" as="h2">
                    After submit
                </Text>
            </div>

            <div className="after-submit-panel__content">
                <BlockStack gap="400">

                    {/* ACTION DROPDOWN */}
                    <BlockStack gap="200">
                        <Text as="span" variant="bodySm">
                            Action
                        </Text>

                        <Select
                            label="Action"
                            labelHidden
                            options={ACTION_OPTIONS}
                            value={action}
                            onChange={(value) =>
                                onChange("action", value)
                            }
                        />
                    </BlockStack>

                    {/* REDIRECT SETTINGS */}
                    {action === "redirect" && (
                        <BlockStack gap="200">
                            <Text as="span" variant="bodySm">
                                Redirect URL
                            </Text>

                            <TextField
                                label="Redirect URL"
                                labelHidden
                                value={redirectUrl}
                                onChange={(value) =>
                                    onChange("redirectUrl", value)
                                }
                                placeholder="https://example.com/thank-you"
                                autoComplete="url"
                            />
                        </BlockStack>
                    )}

                    {/* SUCCESS MESSAGE SETTINGS */}
                    {action !== "redirect" && (
                        <BlockStack gap="300">

                            {/* SUCCESS TITLE */}
                            <BlockStack gap="200">
                                <Text as="span" variant="bodySm">
                                    Title
                                </Text>

                                <TextField
                                    label="Success message title"
                                    labelHidden
                                    value={title}
                                    onChange={(value) =>
                                        onChange("title", value)
                                    }
                                    placeholder="Thank you!"
                                    autoComplete="off"
                                />
                            </BlockStack>

                            {/* DISCOUNT */}
                            <BlockStack gap="200">
                                <Text as="span" variant="bodySm">
                                    Discount Code (Optional)
                                </Text>

                                <TextField
                                    label="Discount"
                                    labelHidden
                                    value={discount}
                                    onChange={(value) =>
                                        onChange("discount", value)
                                    }
                                    placeholder=""
                                    autoComplete="off"
                                />

                                <div className="after-submit-discount-help">
                                    Create a discount in Shopify, then paste its code here.{" "}
                                    <a
                                        href="https://help.shopify.com/en/manual/discounts/discount-types"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        How to create a discount
                                    </a>
                                </div>
                            </BlockStack>

                            {/* SUCCESS MESSAGE EDITOR */}
                            <BlockStack gap="200">
                                <Text as="span" variant="bodySm">
                                    Message
                                </Text>

                                <RichTextEditor
                                    value={message}
                                    onChange={(value) =>
                                        onChange("message", value)
                                    }
                                />
                            </BlockStack>

                        </BlockStack>
                    )}

                    {/* TAGS SETTINGS */}
                    <div className="after-submit-tags">

                        <div className="after-submit-tags__header">
                            {/* ENABLE TAGS */}
                            <Checkbox
                                label="Set tags for submission"
                                checked={Boolean(tags.enabled)}
                                onChange={(checked) =>
                                    updateTags({ enabled: checked })
                                }
                            />
                        </div>

                        {/* TAG OPTIONS */}
                        {tags.enabled && (
                            <>
                                <Text as="p" variant="bodySm">
                                    Add tags to submissions created through this form.
                                </Text>

                                <BlockStack gap="100">

                                    {/* FIXED TAGS */}
                                    <div className="after-submit-tags__option">
                                        <Checkbox
                                            label="Add fixed tags"
                                            checked={Boolean(fixedTags.enabled)}
                                            onChange={(checked) =>
                                                updateFixedTags("enabled", checked)
                                            }
                                        />

                                        <Text as="p" variant="bodySm" tone="subdued">
                                            Submissions created via this form will be
                                            tagged with fixed tags.
                                        </Text>

                                        {fixedTags.enabled && (
                                            <TextField
                                                label="Fixed tags"
                                                labelHidden
                                                value={fixedTags.values}
                                                onChange={(value) =>
                                                    updateFixedTags("values", value)
                                                }
                                                placeholder="Example: contact, website, customer"
                                                autoComplete="off"
                                                helpText="Separate multiple tags with commas."
                                            />
                                        )}
                                    </div>

                                    {/* ANSWER-BASED TAGS */}
                                    <div className="after-submit-tags__option">
                                        <Checkbox
                                            label="Add tags based on form's answer"
                                            checked={Boolean(answerTags.enabled)}
                                            onChange={(checked) =>
                                                updateAnswerTags("enabled", checked)
                                            }
                                        />

                                        <Text as="p" variant="bodySm" tone="subdued">
                                            Submissions created via this form will be tagged base on form field answer
                                        </Text>

                                        {answerTags.enabled && (
                                            <BlockStack gap="300">

                                                {answerTags.fields.map((fieldId, index) => {
                                                    const selectedOptions =
                                                        fieldOptions.filter(
                                                            (option) =>
                                                                option.value === fieldId ||
                                                                !answerTags.fields.includes(option.value)
                                                        );

                                                    return (
                                                        <InlineStack
                                                            key={index}
                                                            align="center"
                                                            blockAlign="center"
                                                            gap="200"
                                                            wrap={false}
                                                        >
                                                            <div className="after-submit-tags__field">
                                                                <Select
                                                                    label={`Form field ${index + 1}`}
                                                                    labelHidden
                                                                    placeholder="Select a form field"
                                                                    options={selectedOptions}
                                                                    value={fieldId}
                                                                    onChange={(value) =>
                                                                        updateAnswerTagField(index, value)
                                                                    }
                                                                />
                                                            </div>

                                                            <Button
                                                                icon={undefined}
                                                                variant="plain"
                                                                tone="critical"
                                                                onClick={() =>
                                                                    removeAnswerTagField(index)
                                                                }
                                                                accessibilityLabel="Remove field"
                                                            >
                                                                Remove
                                                            </Button>
                                                        </InlineStack>
                                                    );
                                                })}

                                                <Button
                                                    variant="tertiary"
                                                    onClick={addAnswerTagField}
                                                    disabled={
                                                        fieldOptions.length === 0 ||
                                                        answerTags.fields.length >= fieldOptions.length
                                                    }
                                                >
                                                    + Add another tag
                                                </Button>

                                                {fieldOptions.length === 0 && (
                                                    <Text as="p" variant="bodySm" tone="subdued">
                                                        No form fields are available to select.
                                                    </Text>
                                                )}

                                            </BlockStack>
                                        )}
                                    </div>

                                </BlockStack>
                            </>
                        )}

                    </div>

                </BlockStack>
            </div>
        </div>
    );
}
