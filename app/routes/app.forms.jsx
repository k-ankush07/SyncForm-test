
import React, { useEffect, useState } from "react";
import { useFetcher, useNavigate } from "react-router";
import {
    Page,
    Button,
    Text,
    BlockStack,
    Box,
    Badge,
    InlineStack,
    Image,
    Card,
    IndexTable,
    Tabs,
    TextField,
    Spinner,
    useIndexResourceState,
} from "@shopify/polaris";

import { Modal, TitleBar } from "@shopify/app-bridge-react";
import { SearchIcon } from "@shopify/polaris-icons";
import { Modal as PolarisModal } from "@shopify/polaris";
export default function FormsPage() {
    // --------------------------------------------------
    // 1. Hooks and state
    // --------------------------------------------------

    const navigate = useNavigate();
    const formsFetcher = useFetcher();

    // Controls the create form modal.
    const [active, setActive] = useState(false);

    // Controls the saved form editor modal.
    const [activeFormId, setActiveFormId] = useState(null);

    // Controls the selected tab and search input.
    const [activeTab, setActiveTab] = useState(0);
    const [searchValue, setSearchValue] = useState("");

    // --------------------------------------------------
    // 2. Fetch forms data
    // --------------------------------------------------

    const forms = formsFetcher.data?.forms ?? [];
    const loading = formsFetcher.state !== "idle";

    useEffect(() => {
        formsFetcher.load("/app/api/forms");
    }, []);

    // --------------------------------------------------
    // 3. Handle editor messages
    // --------------------------------------------------

    useEffect(() => {
        const handleEditorMessage = (event) => {
            const modal = document.getElementById("saved-form-editor");

            // Verify message origin and iframe source.
            if (event.origin !== window.location.origin) return;
            if (event.source !== modal?.contentWindow) return;

            if (event.data?.type === "SAVE_SUCCESS") {
                console.log("Form updated successfully:", event.data.form);

                setActiveFormId(null);

                // Refresh the forms listing.
                formsFetcher.load("/app/api/forms");
            }

            if (event.data?.type === "SAVE_ERROR") {
                console.error("Form save failed:", event.data.error);
            }
        };

        window.addEventListener("message", handleEditorMessage);

        return () => {
            window.removeEventListener("message", handleEditorMessage);
        };
    }, []);

    // --------------------------------------------------
    // 4. Tabs configuration
    // --------------------------------------------------

    const tabs = [
        { id: "all", content: "All" },
        { id: "active", content: "Active" },
        { id: "draft", content: "Draft" },
    ];

    // --------------------------------------------------
    // 5. Filter forms
    // --------------------------------------------------

    const filteredForms = forms.filter((form) => {
        const matchesTab =
            activeTab === 0 ||
            (activeTab === 1 && form.status === "published") ||
            (activeTab === 2 && form.status === "draft");

        const search = searchValue.toLowerCase();

        const matchesSearch =
            form.title?.toLowerCase().includes(search) ||
            form.id?.toLowerCase().includes(search);

        return matchesTab && matchesSearch;
    });

    // --------------------------------------------------
    // 6. Table selection
    // --------------------------------------------------

    const {
        selectedResources,
        allResourcesSelected,
        handleSelectionChange,
    } = useIndexResourceState(filteredForms);

    // --------------------------------------------------
    // 7. Modal handlers
    // --------------------------------------------------

    // Open the create form modal.
    const handleOpen = () => {
        setActive(true);
    };

    // Close the create form modal.
    const handleClose = () => {
        setActive(false);
    };

    // Open the saved form inside the full-screen editor modal.
    const handleEditForm = (formId) => {
        setActiveFormId(formId);
    };

    // Send save request to the editor iframe.
    // const handleSaveEditedForm = () => {
    //     const modal = document.getElementById("saved-form-editor");

    //     if (!modal?.contentWindow) {
    //         console.error("Form editor iframe is not available.");
    //         return;
    //     }

    //     modal.contentWindow.postMessage(
    //         { type: "SAVE_FORM" },
    //         window.location.origin
    //     );
    // };

    // --------------------------------------------------
    // 8. Render UI
    // --------------------------------------------------

    return (
        <Page title="Your Forms">
            {/* Create new form button */}
            <Button variant="primary" onClick={handleOpen}>
                Create new form
            </Button>

            {/* ------------------------------------------ */}
            {/* Create form modal */}
            {/* ------------------------------------------ */}

            <PolarisModal
                open={active}
                onClose={handleClose}
                title="Create new form"
                size="medium"
            >
                <PolarisModal.Section>
                    <BlockStack gap="400">
                        <Text as="p" variant="bodyMd">
                            How do you want to create your form?
                        </Text>

                        {/* AI-powered form builder option */}
                        <Box
                            borderColor="border"
                            borderWidth="025"
                            borderRadius="300"
                            padding="400"
                        >
                            <InlineStack align="space-between">
                                <BlockStack gap="200">
                                    <Text as="h3" variant="headingSm">
                                        AI-powered form builder{" "}
                                        <Badge tone="info">Beta</Badge>
                                    </Text>

                                    <Text as="p" tone="subdued">
                                        Create a form with AI assistance.
                                    </Text>
                                </BlockStack>

                                <Image
                                    source="sync-form-test/public/images/ai-agent.6144c7639612f84b3865.svg"
                                    alt="AI-powered form builder"
                                    width={90}
                                />
                            </InlineStack>
                        </Box>

                        {/* Browse pre-built forms option */}
                        <div
                            onClick={() => navigate("/app/forms/formtemplate")}
                            style={{ cursor: "pointer" }}
                        >
                            <Box
                                borderColor="border"
                                borderWidth="025"
                                borderRadius="300"
                                padding="400"
                            >
                                <InlineStack align="space-between">
                                    <BlockStack gap="200">
                                        <Text as="h3" variant="headingSm">
                                            Browse pre-built forms
                                        </Text>

                                        <Text as="p" tone="subdued">
                                            Choose from a variety of pre-built forms to get started.
                                        </Text>
                                    </BlockStack>

                                    <Image
                                        source="sync-form-test/public/images/templatesform.d12ce8b2dadc1d212cf5.svg"
                                        alt="Pre-built form builder"
                                        width={90}
                                    />
                                </InlineStack>
                            </Box>
                        </div>
                    </BlockStack>
                </PolarisModal.Section>
            </PolarisModal>
            {/* ------------------------------------------ */}
            {/* Edit saved form - Full-screen modal */}
            {/* ------------------------------------------ */}

            {activeFormId && (
                <Modal
                    id="saved-form-editor"
                    variant="max"
                    open={true}
                    src={`/app/form-editor?formId=${activeFormId}`}
                    onHide={() => setActiveFormId(null)}
                >
                    <TitleBar title="Edit form">
                        <button onClick={() => setActiveFormId(null)}>
                            Discard
                        </button>

                        <button
                            variant="primary"
                            onClick={() => {
                                const modal = document.getElementById("saved-form-editor");

                                if (!modal?.contentWindow) {
                                    console.error("Form editor modal is not available");
                                    return;
                                }

                                modal.contentWindow.postMessage(
                                    { type: "SAVE_FORM" },
                                    window.location.origin
                                );
                            }}
                        >
                            Save
                        </button>
                    </TitleBar>
                </Modal>
            )}
            {/* ------------------------------------------ */}
            {/* Forms listing */}
            {/* ------------------------------------------ */}

            <Box paddingBlockStart="500">
                <Card padding="0">
                    {/* Tabs and search input */}
                    <Box padding="300">
                        <InlineStack
                            align="space-between"
                            blockAlign="center"
                            gap="300"
                        >
                            <Tabs
                                tabs={tabs}
                                selected={activeTab}
                                onSelect={setActiveTab}
                            />

                            <Box minWidth="220px">
                                <TextField
                                    label="Search forms"
                                    labelHidden
                                    placeholder="Search forms..."
                                    prefix={<SearchIcon />}
                                    value={searchValue}
                                    onChange={setSearchValue}
                                    clearButton
                                    onClearButtonClick={() =>
                                        setSearchValue("")
                                    }
                                    autoComplete="off"
                                />
                            </Box>
                        </InlineStack>
                    </Box>

                    {/* Loading, error, empty and table states */}
                    {loading ? (
                        <Box padding="500">
                            <BlockStack align="center" gap="200">
                                <Spinner size="large" />
                                <Text tone="subdued">
                                    Loading forms...
                                </Text>
                            </BlockStack>
                        </Box>
                    ) : formsFetcher.data?.success === false ? (
                        <Box padding="400">
                            <Text tone="critical">
                                {formsFetcher.data.message ||
                                    "Unable to load forms."}
                            </Text>
                        </Box>
                    ) : filteredForms.length === 0 ? (
                        <Box padding="500">
                            <BlockStack align="center" gap="200">
                                <Text as="h3" variant="headingMd">
                                    No forms found
                                </Text>

                                <Text tone="subdued">
                                    Try changing your search or selecting
                                    another tab.
                                </Text>
                            </BlockStack>
                        </Box>
                    ) : (
                        <IndexTable
                            resourceName={{
                                singular: "form",
                                plural: "forms",
                            }}
                            itemCount={filteredForms.length}
                            selectedItemsCount={
                                allResourcesSelected
                                    ? "All"
                                    : selectedResources.length
                            }
                            onSelectionChange={handleSelectionChange}
                            headings={[
                                { title: "ID" },
                                { title: "Title" },
                                { title: "Status" },
                                { title: "Date created" },
                                {
                                    title: "Action",
                                    alignment: "end",
                                },
                            ]}
                        >
                            {filteredForms.map((form, index) => (
                                <IndexTable.Row
                                    id={form.id}
                                    key={form.id}
                                    position={index}
                                    selected={selectedResources.includes(
                                        form.id
                                    )}
                                >
                                    {/* Form ID */}
                                    <IndexTable.Cell>
                                        <Text variant="bodySm" as="span">
                                            {form.id}
                                        </Text>
                                    </IndexTable.Cell>

                                    {/* Form title */}
                                    <IndexTable.Cell>
                                        <Button
                                            variant="plain"
                                            onClick={() =>
                                                handleEditForm(form.id)
                                            }
                                        >
                                            {form.title}
                                        </Button>
                                    </IndexTable.Cell>

                                    {/* Form status */}
                                    <IndexTable.Cell>
                                        <Badge
                                            tone={
                                                form.status === "published"
                                                    ? "success"
                                                    : "attention"
                                            }
                                        >
                                            {form.status === "published"
                                                ? "Active"
                                                : "Draft"}
                                        </Badge>
                                    </IndexTable.Cell>

                                    {/* Form creation date */}
                                    <IndexTable.Cell>
                                        <Text as="span" variant="bodySm">
                                            {form.createdAt
                                                ? new Date(
                                                    form.createdAt
                                                ).toLocaleString()
                                                : "—"}
                                        </Text>
                                    </IndexTable.Cell>

                                    {/* Form actions */}
                                    <IndexTable.Cell>
                                        <InlineStack align="end">
                                            <Text tone="subdued" as="span">
                                                —
                                            </Text>
                                        </InlineStack>
                                    </IndexTable.Cell>
                                </IndexTable.Row>
                            ))}
                        </IndexTable>
                    )}
                </Card>
            </Box>
        </Page>
    );
}
