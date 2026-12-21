
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useFetcher, useLocation, useNavigate } from "react-router";

import useFormSaveDiscard from "./hooks/useFormSaveDiscard";

import {
    Page,
    Layout,
    Card,
    Box,
    BlockStack,
    InlineStack,
    ButtonGroup,
    Text,
    Button,
    Badge,
    TextField,
    IndexTable,
    Modal as PolarisModal,
    Pagination,
    Divider,
    Icon,
} from "@shopify/polaris";

import {
    SearchIcon,
    SortIcon,
    ImportIcon,
    PlusIcon,
    ArrowUpIcon,
    ClipboardIcon,
    ViewIcon,
    CheckCircleIcon,
    QuestionCircleIcon,
    StarFilledIcon,
} from "@shopify/polaris-icons";

import {
    Modal,
    TitleBar,
    useAppBridge,
} from "@shopify/app-bridge-react";

import "../styles/forms.css";
import DiscardChangesModal from './components/DiscardModal/DiscardChangesModal';
import AddFormToStore from './components/AddFormToStore';

// ==================================================
// CONSTANTS
// ==================================================

const STATS = [
    {
        label: "MONTHLY SUBMISSIONS",
        value: "4,812",
        trend: "+14.2%",
        icon: ClipboardIcon,
        iconTone: "subdued",
    },
    {
        label: "ACTIVE FORM VIEWS",
        value: "28.4k",
        trend: "+8.6%",
        icon: ViewIcon,
        iconTone: "subdued",
    },
    {
        label: "SYNC WEBHOOKS",
        value: "99.98%",
        trend: "Optimal",
        icon: CheckCircleIcon,
        iconTone: "success",
    },
];

const TABS = [
    { id: "all", content: "All" },
    { id: "active", content: "Active" },
    { id: "draft", content: "Draft" },
];

const STATUS_MAP = {
    published: {
        label: "Active",
        key: "published",
    },
    limited: {
        label: "Limited",
        key: "limited",
    },
    draft: {
        label: "Draft",
        key: "draft",
    },
};

const PAGE_SIZE = 10;

// ==================================================
// HELPER FUNCTIONS
// ==================================================

function getFormId(form) {
    return String(form?._id || form?.id || "");
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "-";
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function getFormStatus(status) {
    return (
        STATUS_MAP[String(status || "").toLowerCase()] || {
            label: status || "Draft",
            key: "draft",
        }
    );
}

// ==================================================
// STAT CARD COMPONENT
// ==================================================

function StatCard({ stat }) {
    const StatIcon = stat.icon;

    return (
        <div className="forms-stat-card">
            <Card>
                <InlineStack
                    align="space-between"
                    blockAlign="center"
                    wrap={false}
                    gap="300"
                >
                    <BlockStack gap="100">
                        <Text
                            as="p"
                            variant="bodySm"
                            tone="subdued"
                            fontWeight="medium"
                        >
                            {stat.label}
                        </Text>

                        <InlineStack align="start" blockAlign="center" gap="200">
                            <Text as="p" variant="headingLg">
                                {stat.value}
                            </Text>

                            {stat.iconTone === "success" ? (
                                <Text as="span" variant="bodySm" tone="success">
                                    {stat.trend}
                                </Text>
                            ) : (
                                <InlineStack
                                    align="center"
                                    blockAlign="center"
                                    gap="050"
                                >
                                    <Icon source={ArrowUpIcon} tone="success" />

                                    <Text as="span" variant="bodySm" tone="success">
                                        {stat.trend}
                                    </Text>
                                </InlineStack>
                            )}
                        </InlineStack>
                    </BlockStack>

                    <Box
                        background={
                            stat.iconTone === "success"
                                ? "bg-surface-success"
                                : "bg-surface-secondary"
                        }
                        padding="200"
                        borderRadius="200"
                    >
                        <Icon source={StatIcon} tone={stat.iconTone} />
                    </Box>
                </InlineStack>
            </Card>
        </div>
    );
}

// ==================================================
// VIEW INSIGHT ACTION COMPONENT
// ==================================================

function ViewInsight({ onClick }) {
    return (
        <div className="forms-insight">
            <Button
                variant="plain"
                size="slim"
                onClick={(event) => {
                    event?.stopPropagation?.();
                    onClick?.(event);
                }}
            >
                <Text as="span" variant="bodySm">
                    View insight
                </Text>
            </Button>

            <span className="forms-insight-star">
                <Icon source={StarFilledIcon} />
            </span>
        </div>
    );
}

// ==================================================
// MAIN FORMS PAGE COMPONENT
// ==================================================

export default function FormsPage() {
    // --------------------------------------------------
    // ROUTER AND FETCHER
    // --------------------------------------------------

    const formsFetcher = useFetcher();
    const deleteFetcher = useFetcher();
    const duplicateFetcher = useFetcher();
    const statusFetcher = useFetcher();

    const navigate = useNavigate();
    const location = useLocation();

    // --------------------------------------------------
    // URL IS THE SINGLE SOURCE OF TRUTH
    // --------------------------------------------------

    const searchParams = useMemo(
        () => new URLSearchParams(location.search),
        [location.search]
    );

    const shopify = useAppBridge();

    const activeFormId = searchParams.get("formId");

    // --------------------------------------------------
    // LOCAL STATE
    // --------------------------------------------------

    const [createModalActive, setCreateModalActive] = useState(false);
    const [activeTab, setActiveTab] = useState(0);
    const [searchValue, setSearchValue] = useState("");
    const [sortDesc, setSortDesc] = useState(true);
    const [selectedIds, setSelectedIds] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    // Stores the form that was published for the first time.
    const [pendingPlacementForm, setPendingPlacementForm] = useState(null);
    // --------------------------------------------------
    // LOAD FORMS
    // --------------------------------------------------

    const loadForms = useCallback(() => {
        formsFetcher.load("/app/api/forms");
    }, [formsFetcher.load]);

    useEffect(() => {
        loadForms();
    }, [loadForms]);

    const forms = Array.isArray(formsFetcher.data?.forms)
        ? formsFetcher.data.forms
        : [];

    const activeForm = useMemo(() => {
        return forms.find(
            (form) => getFormId(form) === String(activeFormId)
        );
    }, [forms, activeFormId]);

    const isFormActive =
        String(activeForm?.status || "").toLowerCase() === "published";

    // --------------------------------------------------
    // SAVE AND DISCARD
    // --------------------------------------------------

    const {
        isSaving,
        handleSave,
        handleDiscard,
        hasUnsavedChanges,
    } = useFormSaveDiscard({
        onSaveSuccess: () => {
            loadForms();
        },
        onSaveError: (error) => {
            console.error("Form save failed:", error);
        },
    });

    // Open confirmation modal
    const handleOpenDiscardConfirmation = useCallback(() => {
        if (!hasUnsavedChanges || isSaving) return;

        shopify.modal.show("discard-confirmation-modal");
    }, [hasUnsavedChanges, isSaving, shopify]);

    // Continue editing
    const handleCancelDiscardConfirmation = useCallback(() => {
        shopify.modal.hide("discard-confirmation-modal");
    }, [shopify]);

    // Confirm discard
    const handleConfirmDiscard = useCallback(() => {
        shopify.modal.hide("discard-confirmation-modal");

        // Existing discard logic
        handleDiscard();
    }, [shopify, handleDiscard]);

    // --------------------------------------------------
    // EDITOR NAVIGATION
    // --------------------------------------------------

    const handleEditForm = useCallback(
        (formId) => {
            if (!formId) return;

            if (activeFormId === String(formId)) return;

            const nextParams = new URLSearchParams(location.search);

            nextParams.set("formId", String(formId));

            navigate(
                {
                    pathname: location.pathname,
                    search: `?${nextParams.toString()}`,
                    hash: location.hash,
                },
                {
                    preventScrollReset: true,
                    replace: false,
                }
            );
        },
        [
            activeFormId,
            location.pathname,
            location.search,
            location.hash,
            navigate,
        ]
    );

    const handleCloseEditor = useCallback(() => {
        const nextParams = new URLSearchParams(location.search);

        if (!nextParams.has("formId")) return;

        nextParams.delete("formId");

        navigate(
            {
                pathname: location.pathname,
                search: nextParams.toString()
                    ? `?${nextParams.toString()}`
                    : "",
                hash: location.hash,
            },
            {
                preventScrollReset: true,
                replace: true,
            }
        );
    }, [
        location.pathname,
        location.search,
        location.hash,
        navigate,
    ]);

    // --------------------------------------------------
    // BROADCAST CHANNEL
    // --------------------------------------------------

    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel("form-editor");

        channel.onmessage = (event) => {
            const { type, form, error } = event.data || {};
            console.log("Message received in FormsPage:", event.data);

            if (type === "FORM_SAVE_SUCCESS") {
                loadForms();
                console.log("Form saved successfully:", form);
            }

            if (type === "PUBLISH_SUCCESS") {
                loadForms();
                // Keep the published form while the editor closes.
                setPendingPlacementForm(form);
                handleCloseEditor();
            }

            if (type === "SAVE_SUCCESS") {
                loadForms();
                handleCloseEditor();
            }

            if (type === "SAVE_ERROR") {
                console.error("Form operation failed:", error);
            }
        };

        return () => {
            channel.close();
        };
    }, [loadForms, handleCloseEditor]);

    // --------------------------------------------------
    // FILTER AND SORT FORMS
    // --------------------------------------------------

    const filteredForms = useMemo(() => {
        let result = [...forms];

        if (activeTab === 1) {
            result = result.filter(
                (form) =>
                    String(form.status || "").toLowerCase() === "published"
            );
        }

        if (activeTab === 2) {
            result = result.filter(
                (form) =>
                    String(form.status || "").toLowerCase() === "draft"
            );
        }

        if (searchValue.trim()) {
            const search = searchValue.trim().toLowerCase();

            result = result.filter((form) => {
                const name = String(form.name || "").toLowerCase();
                const title = String(form.title || "").toLowerCase();
                const id = getFormId(form).toLowerCase();

                return (
                    name.includes(search) ||
                    title.includes(search) ||
                    id.includes(search)
                );
            });
        }

        result.sort((a, b) => {
            const dateA = new Date(a.createdAt || 0).getTime();
            const dateB = new Date(b.createdAt || 0).getTime();

            return sortDesc ? dateB - dateA : dateA - dateB;
        });

        return result;
    }, [forms, activeTab, searchValue, sortDesc]);

    // --------------------------------------------------
    // PAGINATION
    // --------------------------------------------------

    const totalPages = Math.max(
        1,
        Math.ceil(filteredForms.length / PAGE_SIZE)
    );

    const paginatedForms = filteredForms.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, searchValue]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // --------------------------------------------------
    // TABLE SELECTION
    // --------------------------------------------------

    const resourceName = {
        singular: "form",
        plural: "forms",
    };

    const selectedOnPage = paginatedForms.filter((form) =>
        selectedIds.includes(getFormId(form))
    ).length;

    const selectedItemsCount =
        paginatedForms.length > 0 && selectedOnPage === paginatedForms.length
            ? "All"
            : selectedOnPage;

    const handleSelectionChange = useCallback(
        (selectionType, isSelecting, selection) => {
            if (selectionType === "all" || selectionType === "page") {
                const pageIds = paginatedForms.map(getFormId);

                setSelectedIds((previous) => {
                    if (isSelecting) {
                        return [...new Set([...previous, ...pageIds])];
                    }

                    return previous.filter((id) => !pageIds.includes(id));
                });

                return;
            }

            if (selectionType === "single") {
                setSelectedIds((previous) => {
                    if (isSelecting) {
                        return [...new Set([...previous, selection])];
                    }

                    return previous.filter((id) => id !== selection);
                });

                return;
            }

            if (selectionType === "range" && Array.isArray(selection)) {
                const [start, end] = selection;
                const rangeIds = paginatedForms
                    .slice(start, end + 1)
                    .map(getFormId);

                setSelectedIds((previous) => {
                    if (isSelecting) {
                        return [...new Set([...previous, ...rangeIds])];
                    }

                    return previous.filter((id) => !rangeIds.includes(id));
                });
            }
        },
        [paginatedForms]
    );

    // --------------------------------------------------
    // BULK STATUS ACTIONS
    // --------------------------------------------------

    const handleSetAsActive = useCallback(() => {
        if (!selectedIds.length) return;

        statusFetcher.submit(
            {
                ids: selectedIds,
                status: "published",
            },
            {
                method: "PATCH",
                action: "/app/api/forms/status",
                encType: "application/json",
            }
        );
    }, [selectedIds, statusFetcher.submit]);

    const handleSetAsDraft = useCallback(() => {
        if (!selectedIds.length) return;

        statusFetcher.submit(
            {
                ids: selectedIds,
                status: "draft",
            },
            {
                method: "PATCH",
                action: "/app/api/forms/status",
                encType: "application/json",
            }
        );
    }, [selectedIds, statusFetcher.submit]);

    useEffect(() => {
        if (statusFetcher.state !== "idle" || !statusFetcher.data) {
            return;
        }

        if (statusFetcher.data.success) {
            setSelectedIds([]);
            loadForms();
        } else {
            console.error(
                "Status update failed:",
                statusFetcher.data.message
            );
        }
    }, [
        statusFetcher.state,
        statusFetcher.data,
        loadForms,
    ]);

    // --------------------------------------------------
    // BULK DUPLICATE ACTION
    // --------------------------------------------------

    const handleDuplicateSelected = useCallback(() => {
        if (!selectedIds.length) return;

        duplicateFetcher.submit(
            {
                ids: selectedIds,
            },
            {
                method: "POST",
                action: "/app/api/forms/duplicate",
                encType: "application/json",
            }
        );
    }, [selectedIds, duplicateFetcher.submit]);

    useEffect(() => {
        if (duplicateFetcher.state !== "idle" || !duplicateFetcher.data) {
            return;
        }

        if (duplicateFetcher.data.success) {
            setSelectedIds([]);
            loadForms();
        } else {
            console.error(
                "Form duplication failed:",
                duplicateFetcher.data.message
            );
        }
    }, [
        duplicateFetcher.state,
        duplicateFetcher.data,
        loadForms,
    ]);

    // --------------------------------------------------
    // BULK EXPORT ACTION
    // --------------------------------------------------

    const handleExportSelected = useCallback(() => {
        console.log("Export selected forms:", selectedIds);
    }, [selectedIds]);

    // --------------------------------------------------
    // BULK DELETE ACTION
    // --------------------------------------------------

    const handleDeleteSelected = useCallback(() => {
        if (!selectedIds.length) return;

        deleteFetcher.submit(
            {
                ids: selectedIds,
            },
            {
                method: "DELETE",
                action: "/app/api/forms/delete",
                encType: "application/json",
            }
        );
    }, [selectedIds, deleteFetcher.submit]);

    useEffect(() => {
        if (deleteFetcher.state !== "idle" || !deleteFetcher.data) {
            return;
        }

        if (deleteFetcher.data.success) {
            setSelectedIds([]);
            loadForms();
        } else {
            console.error(
                "Delete failed:",
                deleteFetcher.data.message
            );
        }
    }, [
        deleteFetcher.state,
        deleteFetcher.data,
        loadForms,
    ]);

    // --------------------------------------------------
    // PUBLISH ACTION
    // --------------------------------------------------

    const handlePublish = useCallback(() => {
        if (typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel("form-editor");

        channel.postMessage({
            type: "PUBLISH_FORM",
        });

        channel.close();
    }, []);

    // --------------------------------------------------
    // TAB CHANGE
    // --------------------------------------------------

    const handleTabChange = useCallback((selectedTabIndex) => {
        setActiveTab(selectedTabIndex);
        setSelectedIds([]);
    }, []);

    // --------------------------------------------------
    // HEADER AND OTHER ACTIONS
    // --------------------------------------------------

    const handleImport = () => {
        console.log("Import forms clicked");
    };

    const handleViewInsight = (formId) => {
        console.log("View insight:", formId);
    };

    const handleDocumentation = () => {
        console.log("Documentation clicked");
    };

    const handleIntegrations = () => {
        console.log("Integrations clicked");
    };

    const handleCreateWithAI = () => {
        console.log("Create with AI clicked");
    };

    const handleBrowseTemplates = () => {
        setCreateModalActive(false);
        navigate("/app/forms/formtemplate");
    };

    // --------------------------------------------------
    // TABLE ROWS
    // --------------------------------------------------

    const rowMarkup = paginatedForms.map((form, index) => {
        const id = getFormId(form);
        const status = getFormStatus(form.status);

        const isDraft =
            String(form.status || "").toLowerCase() === "draft";

        return (
            <IndexTable.Row
                id={id}
                key={id}
                position={index}
                selected={selectedIds.includes(id)}
                onClick={() => handleEditForm(id)}
            >
                <IndexTable.Cell>
                    <Text as="span" variant="bodySm" tone="subdued">
                        {id.slice(-8).toUpperCase()}
                    </Text>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <div className="forms-title">
                        <Button
                            variant="plain"
                            size="slim"
                            onClick={(event) => {
                                event?.stopPropagation?.();
                                handleEditForm(id);
                            }}
                        >
                            <Text
                                as="span"
                                variant="bodySm"
                                fontWeight="semibold"
                            >
                                {form.name || "Untitled form"}
                            </Text>
                        </Button>
                    </div>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <div
                        className={`forms-status-wrapper forms-status-${status.key}`}
                    >
                        <Badge>{status.label}</Badge>
                    </div>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <Text as="span" variant="bodySm" tone="subdued">
                        {formatDate(form.createdAt)}
                    </Text>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <div className="forms-table-action">
                        {isDraft ? (
                            <Button
                                variant="plain"
                                size="slim"
                                onClick={(event) => {
                                    event?.stopPropagation?.();
                                    handleEditForm(id);
                                }}
                            >
                                <Text as="span" variant="bodySm">
                                    Edit draft
                                </Text>
                            </Button>
                        ) : (
                            <ViewInsight
                                onClick={() => handleEditForm(id)}
                            />
                        )}
                    </div>
                </IndexTable.Cell>
            </IndexTable.Row>
        );
    });

    // ==================================================
    // RENDER
    // ==================================================

    return (
        <>
            <Page fullWidth>
                <div className="forms-page-shell">
                    <Box paddingBlockStart="400" paddingBlockEnd="800">
                        <BlockStack gap="400">

                            {/* HEADER */}

                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                                wrap={false}
                            >
                                <InlineStack
                                    align="center"
                                    blockAlign="center"
                                    gap="200"
                                >
                                    <Text as="h1" variant="headingXl">
                                        Forms
                                    </Text>

                                    <Badge>{forms.length} total</Badge>
                                </InlineStack>

                                <div className="forms-header-actions">
                                    <InlineStack
                                        gap="200"
                                        blockAlign="center"
                                        wrap={false}
                                    >
                                        <Button
                                            icon={ImportIcon}
                                            onClick={handleImport}
                                        >
                                            Import forms
                                        </Button>

                                        <Button
                                            variant="primary"
                                            icon={PlusIcon}
                                            onClick={() => setCreateModalActive(true)}
                                        >
                                            Create new form
                                        </Button>
                                    </InlineStack>
                                </div>
                            </InlineStack>

                            {/* DASHBOARD STATISTICS */}

                            <Layout>
                                {STATS.map((stat) => (
                                    <Layout.Section
                                        key={stat.label}
                                        variant="oneThird"
                                    >
                                        <StatCard stat={stat} />
                                    </Layout.Section>
                                ))}
                            </Layout>

                            {/* FORMS TABLE */}

                            <div className="forms-table-card">
                                <Card padding="0">
                                    <BlockStack gap="0">

                                        {/* TABLE TOOLBAR */}

                                        <Box padding="300">
                                            <InlineStack
                                                align="space-between"
                                                blockAlign="center"
                                                wrap={false}
                                                gap="300"
                                            >
                                                <div className="forms-tabs-segmented">
                                                    <ButtonGroup variant="segmented">
                                                        {TABS.map((tab, index) => (
                                                            <Button
                                                                key={tab.id}
                                                                size="micro"
                                                                pressed={activeTab === index}
                                                                onClick={() =>
                                                                    handleTabChange(index)
                                                                }
                                                            >
                                                                {tab.content}
                                                            </Button>
                                                        ))}
                                                    </ButtonGroup>
                                                </div>

                                                <InlineStack
                                                    align="end"
                                                    blockAlign="center"
                                                    gap="200"
                                                    wrap={false}
                                                >
                                                    <Box width="220px">
                                                        <TextField
                                                            label="Search forms"
                                                            labelHidden
                                                            placeholder="Search forms by title or ID..."
                                                            value={searchValue}
                                                            onChange={setSearchValue}
                                                            prefix={
                                                                <Icon source={SearchIcon} />
                                                            }
                                                            clearButton
                                                            onClearButtonClick={() =>
                                                                setSearchValue("")
                                                            }
                                                            autoComplete="off"
                                                        />
                                                    </Box>

                                                    <Button
                                                        icon={SortIcon}
                                                        accessibilityLabel="Sort by date"
                                                        onClick={() =>
                                                            setSortDesc((previous) => !previous)
                                                        }
                                                    />
                                                </InlineStack>
                                            </InlineStack>
                                        </Box>

                                        <Divider />

                                        {/* TABLE CONTENT */}

                                        {formsFetcher.state === "loading" &&
                                            forms.length === 0 ? (
                                            <Box padding="800">
                                                <InlineStack align="center">
                                                    <Text as="p" tone="subdued">
                                                        Loading forms...
                                                    </Text>
                                                </InlineStack>
                                            </Box>
                                        ) : filteredForms.length === 0 ? (
                                            <Box padding="800">
                                                <BlockStack
                                                    align="center"
                                                    gap="200"
                                                >
                                                    <Text
                                                        as="p"
                                                        variant="headingSm"
                                                    >
                                                        No forms found
                                                    </Text>

                                                    <Text
                                                        as="p"
                                                        tone="subdued"
                                                    >
                                                        Try changing your search or create a new form.
                                                    </Text>
                                                </BlockStack>
                                            </Box>
                                        ) : (
                                            <IndexTable
                                                resourceName={resourceName}
                                                itemCount={paginatedForms.length}
                                                selectedItemsCount={selectedItemsCount}
                                                onSelectionChange={handleSelectionChange}
                                                promotedBulkActions={[
                                                    {
                                                        content: "Set as active",
                                                        onAction: handleSetAsActive,
                                                    },
                                                    {
                                                        content: "Set as draft",
                                                        onAction: handleSetAsDraft,
                                                    },
                                                ]}
                                                bulkActions={[
                                                    {
                                                        content: "Duplicate selected form(s)",
                                                        onAction: handleDuplicateSelected,
                                                    },
                                                    {
                                                        content: "Export selected forms",
                                                        onAction: handleExportSelected,
                                                    },
                                                    {
                                                        content: "Delete selected forms",
                                                        destructive: true,
                                                        onAction: handleDeleteSelected,
                                                    },
                                                ]}
                                                headings={[
                                                    { title: "Id" },
                                                    { title: "Title" },
                                                    { title: "Status" },
                                                    { title: "Date created" },
                                                    {
                                                        title: "Action",
                                                        alignment: "",
                                                    },
                                                ]}
                                                selectable
                                                condensed={false}
                                            >
                                                {rowMarkup}
                                            </IndexTable>
                                        )}

                                        <Divider />

                                        {/* TABLE FOOTER AND PAGINATION */}

                                        <Box padding="300">
                                            <InlineStack
                                                align="space-between"
                                                blockAlign="center"
                                            >
                                                <Text
                                                    as="span"
                                                    variant="bodySm"
                                                    tone="subdued"
                                                >
                                                    {filteredForms.length === 0
                                                        ? "0 forms"
                                                        : `${(currentPage - 1) * PAGE_SIZE + 1}-${Math.min(
                                                            currentPage * PAGE_SIZE,
                                                            filteredForms.length
                                                        )} of ${filteredForms.length} forms`}
                                                </Text>

                                                <Pagination
                                                    hasPrevious={currentPage > 1}
                                                    onPrevious={() =>
                                                        setCurrentPage((page) =>
                                                            Math.max(1, page - 1)
                                                        )
                                                    }
                                                    hasNext={currentPage < totalPages}
                                                    onNext={() =>
                                                        setCurrentPage((page) =>
                                                            Math.min(totalPages, page + 1)
                                                        )
                                                    }
                                                />
                                            </InlineStack>
                                        </Box>
                                    </BlockStack>
                                </Card>
                            </div>

                            {/* INTEGRATION PROMO SECTION */}

                            <div className="forms-promo">
                                <Card padding="0">
                                    <div className="forms-promo-inner">

                                        <div className="forms-promo-left">
                                            <div className="forms-promo-icon">
                                                <Icon
                                                    source={QuestionCircleIcon}
                                                    tone="info"
                                                />
                                            </div>

                                            <div className="forms-promo-text">
                                                <Text
                                                    as="h2"
                                                    variant="headingSm"
                                                >
                                                    Need custom form logic or Klaviyo integration?
                                                </Text>

                                                <Text
                                                    as="p"
                                                    variant="bodySm"
                                                    tone="subdued"
                                                >
                                                    Connect your forms directly to Shopify Flow,
                                                    Mailchimp, or Klaviyo with multi-language liquid snippets.
                                                </Text>
                                            </div>
                                        </div>

                                        <div className="forms-promo-right">
                                            <Button onClick={handleDocumentation}>
                                                Documentation
                                            </Button>

                                            <div className="forms-promo-explore-wrapper">
                                                <Button
                                                    variant="primary"
                                                    onClick={handleIntegrations}
                                                >
                                                    Explore App Integrations
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </Card>
                            </div>

                        </BlockStack>
                    </Box>
                </div>
            </Page>

            {/* CREATE NEW FORM MODAL - POLARIS */}

            <PolarisModal
                open={createModalActive}
                onClose={() => setCreateModalActive(false)}
                title="Create a new form"
                primaryAction={{
                    content: "Browse pre-built forms",
                    onAction: handleBrowseTemplates,
                }}
                secondaryActions={[
                    {
                        content: "Cancel",
                        onAction: () => setCreateModalActive(false),
                    },
                ]}
            >
                <PolarisModal.Section>
                    <BlockStack gap="400">
                        <Text as="p" tone="subdued">
                            Choose how you want to create your form.
                        </Text>

                        <Card>
                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                            >
                                <BlockStack gap="100">
                                    <Text as="h3" variant="headingSm">
                                        Create with AI
                                    </Text>

                                    <Text
                                        as="p"
                                        variant="bodySm"
                                        tone="subdued"
                                    >
                                        Generate a form using AI.
                                    </Text>
                                </BlockStack>

                                <Button onClick={handleCreateWithAI}>
                                    Create with AI
                                </Button>
                            </InlineStack>
                        </Card>

                        <Card>
                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                            >
                                <BlockStack gap="100">
                                    <Text as="h3" variant="headingSm">
                                        Browse pre-built forms
                                    </Text>

                                    <Text
                                        as="p"
                                        variant="bodySm"
                                        tone="subdued"
                                    >
                                        Start with a ready-made template.
                                    </Text>
                                </BlockStack>

                                <Button onClick={handleBrowseTemplates}>
                                    Browse templates
                                </Button>
                            </InlineStack>
                        </Card>
                    </BlockStack>
                </PolarisModal.Section>
            </PolarisModal>

            {/* ADD FORM TO STORE MODAL */}

            <AddFormToStore
                formId={getFormId(pendingPlacementForm)}
                open={Boolean(pendingPlacementForm) && !activeFormId}
                onClose={() => setPendingPlacementForm(null)}
                onAddToTheme={(selection) => {
                    console.log("Add form placement selected:", selection);
                }}
            />

            {/* DISCARD CONFIRMATION MODAL - APP BRIDGE */}

            <Modal id="discard-confirmation-modal">
                <div style={{ padding: "12px 20px" }}>
                    <DiscardChangesModal />
                </div>

                <TitleBar title="Discard all unsaved changes">
                    <button onClick={handleCancelDiscardConfirmation}>
                        Continue editing
                    </button>

                    <button
                        variant="primary"
                        tone="critical"
                        onClick={handleConfirmDiscard}
                    >
                        Discard changes
                    </button>
                </TitleBar>
            </Modal>

            {/* FULL-SCREEN FORM EDITOR - APP BRIDGE */}

            {activeFormId && (
                <Modal
                    key={activeFormId}
                    open={true}
                    variant="max"
                    src={`/app/form-editor?formId=${encodeURIComponent(activeFormId)}`}
                    onHide={handleCloseEditor}
                >
                    <TitleBar title="Form editor">
                        <button
                            onClick={handlePublish}
                            disabled={isFormActive}
                        >
                            Publish
                        </button>
                    </TitleBar>

                    <ui-save-bar id="form-editor-save-bar">
                        <button
                            variant="primary"
                            onClick={handleSave}
                            disabled={isSaving}
                        >
                            Save
                        </button>

                        <button onClick={handleOpenDiscardConfirmation}>
                            Discard
                        </button>
                    </ui-save-bar>
                </Modal>
            )}
        </>
    );
}
