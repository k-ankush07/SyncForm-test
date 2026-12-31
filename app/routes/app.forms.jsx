import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useFetcher, useLocation, useNavigate } from "react-router";
import { downloadExcel } from "../utils/exportFormtoExcel.js";
import {
    Page,
    Card,
    Box,
    BlockStack,
    InlineStack,
    InlineGrid,
    Text,
    Button,
    Badge,
    Banner,
    EmptySearchResult,
    IndexFilters,
    IndexFiltersMode,
    IndexTable,
    Modal as PolarisModal,
    Pagination,
    Divider,
    Icon,
    Tooltip,
    useSetIndexFiltersMode,
} from "@shopify/polaris";
import { DropZone } from "@shopify/polaris";
import { readFormsFromExcel } from "../utils/importFormFromExcel.js";
import {
    ImportIcon,
    PlusIcon,
    ArrowUpIcon,
    ClipboardIcon,
    ViewIcon,
    CheckCircleIcon,
    QuestionCircleIcon,
    EditIcon,
    DuplicateIcon,
    ExportIcon,
    DeleteIcon,
} from "@shopify/polaris-icons";

import { Modal, TitleBar, useAppBridge } from "@shopify/app-bridge-react";
import useFormSaveDiscard from "./hooks/useFormSaveDiscard";
import DiscardChangesModal from "./components/DiscardModal/DiscardChangesModal";
import AddFormToStore from "./components/AddFormToStore";

// ==================================================
// CONSTANTS
// ==================================================

// Placeholder numbers. Replace with real analytics data when available.
const STATS = [
    { label: "MONTHLY SUBMISSIONS", value: "4,812", trend: "+14.2%", icon: ClipboardIcon },
    { label: "ACTIVE FORM VIEWS", value: "28.4k", trend: "+8.6%", icon: ViewIcon },
    { label: "SYNC WEBHOOKS", value: "99.98%", trend: "Optimal", icon: CheckCircleIcon, success: true },
];

const TABS = ["All", "Active", "Draft"];
const TAB_STATUS = [null, "published", "draft"];

const STATUS_MAP = {
    published: { label: "Active", tone: "success" },
    // limited: { label: "Limited", tone: "attention" },
    draft: { label: "Draft", tone: "info" },
};

const SORT_OPTIONS = [
    { label: "Created", value: "created asc", directionLabel: "Oldest to newest" },
    { label: "Created", value: "created desc", directionLabel: "Newest to oldest" },
    { label: "Title", value: "title asc", directionLabel: "A to Z" },
    { label: "Title", value: "title desc", directionLabel: "Z to A" },
];

const PAGE_SIZE = 10;

// ==================================================
// HELPERS
// ==================================================

const getFormId = (form) => String(form?.formId || form?.id || "");
const getName = (form) => String(form?.name || form?.title || "Untitled form");
const getStatusKey = (form) => String(form?.status || "draft").toLowerCase();

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";

    const pad = (number) => String(number).padStart(2, "0");

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// ==================================================
// COMPONENTS
// ==================================================

function StatCard({ stat }) {
    return (
        <Card padding="400">
            <Box minHeight="96px">
                <InlineStack align="space-between" blockAlign="center" wrap={false} gap="300">
                    <BlockStack gap="100">
                        <Text as="p" variant="bodySm" tone="subdued" fontWeight="semibold">
                            {stat.label}
                        </Text>

                        <InlineStack blockAlign="center" gap="200">
                            <Text as="p" variant="headingXl" fontWeight="semibold">
                                {stat.value}
                            </Text>

                            <InlineStack blockAlign="center" gap="050">
                                {!stat.success && <Icon source={ArrowUpIcon} tone="success" />}
                                <Text as="span" variant="bodySm" tone="success" fontWeight="medium">
                                    {stat.trend}
                                </Text>
                            </InlineStack>
                        </InlineStack>
                    </BlockStack>

                    <Box
                        background={stat.success ? "bg-surface-success" : "bg-surface-secondary"}
                        padding="300"
                        borderRadius="300"
                    >
                        <Icon source={stat.icon} tone={stat.success ? "success" : "subdued"} />
                    </Box>
                </InlineStack>
            </Box>
        </Card>
    );
}

function RowActions({ form, onEdit, onDuplicate, onExport, onDelete }) {
    const id = getFormId(form);

    return (
        <InlineStack align="center" blockAlign="center" gap="200" wrap={false}>
            <Tooltip content="Edit form" preferredPosition="above">
                <Button
                    variant="secondary"
                    size="slim"
                    icon={EditIcon}
                    accessibilityLabel="Edit form"
                    onClick={() => onEdit(id)}
                />
            </Tooltip>
            <Tooltip content="Duplicate" preferredPosition="above">
                <Button
                    variant="secondary"
                    size="slim"
                    icon={DuplicateIcon}
                    accessibilityLabel="Duplicate"
                    onClick={() => onDuplicate([id])}
                />
            </Tooltip>
            <Tooltip content="Export to Excel" preferredPosition="above">
                <Button
                    variant="secondary"
                    size="slim"
                    icon={ExportIcon}
                    accessibilityLabel="Export to Excel"
                    onClick={() => onExport([id])}
                />
            </Tooltip>
            <Tooltip content="Delete" preferredPosition="above">
                <Button
                    variant="secondary"
                    tone="critical"
                    size="slim"
                    icon={DeleteIcon}
                    accessibilityLabel="Delete"
                    onClick={() => onDelete([id])}
                />
            </Tooltip>
        </InlineStack>
    );
}

// ==================================================
// PAGE
// ==================================================

export default function FormsPage() {
    const formsFetcher = useFetcher();
    const submissionsFetcher = useFetcher();
    const deleteFetcher = useFetcher();
    const duplicateFetcher = useFetcher();
    const statusFetcher = useFetcher();

    const navigate = useNavigate();
    const location = useLocation();
    const shopify = useAppBridge();
    const { mode, setMode } = useSetIndexFiltersMode(IndexFiltersMode.Default);

    const activeFormId = new URLSearchParams(location.search).get("formId");

    const [createModalActive, setCreateModalActive] = useState(false);
    const [activeTab, setActiveTab] = useState(0);
    const [searchValue, setSearchValue] = useState("");
    const [statusFilter, setStatusFilter] = useState([]);
    const [sortSelected, setSortSelected] = useState(["created desc"]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteIds, setDeleteIds] = useState([]);
    const [isExporting, setIsExporting] = useState(false);
    const [pendingPlacementForm, setPendingPlacementForm] = useState(null);
    //forms import 
    const [importModalActive, setImportModalActive] = useState(false);
    const [importFile, setImportFile] = useState(null);
    const [isImporting, setIsImporting] = useState(false);

    const notify = useCallback(
        (message, isError = false) => shopify.toast.show(message, { isError }),
        [shopify]
    );

    // --------------------------------------------------
    // LOAD FORMS
    // --------------------------------------------------

    const loadForms = useCallback(() => {
        formsFetcher.load("/app/api/forms");
    }, [formsFetcher.load]);

    useEffect(() => {
        loadForms();
    }, [loadForms]);

    const forms = useMemo(
        () => (Array.isArray(formsFetcher.data?.forms) ? formsFetcher.data.forms : []),
        [formsFetcher.data]
    );

    const loadSubmissions = useCallback(() => {
        submissionsFetcher.load("/app/api/submissions?limit=10");
    }, [submissionsFetcher.load]);

    useEffect(() => {
        loadSubmissions();
    }, [loadSubmissions]);

    const responseCounts = useMemo(() => {
        const counts = {};
        Object.entries(submissionsFetcher.data?.responseCounts || {}).forEach(([formId, count]) => {
            counts[String(formId)] = Number(count) || 0;
        });
        return counts;
    }, [submissionsFetcher.data]);

    // --------------------------------------------------
    // SAVE AND DISCARD
    // --------------------------------------------------

   const {
    isSaving,
    saveStatus,
    handleSave,
    handleDiscard,
    hasUnsavedChanges,
} = useFormSaveDiscard({
    enabled: Boolean(activeFormId),

    onSaveSuccess: loadForms,

    onSaveError: (error) => {
        console.error("Form save failed:", error);
    },
});
    useEffect(() => {
        const saveButton = document.getElementById("save-btn");
        if (!saveButton) return;

        if (saveStatus === "saving") {
            saveButton.setAttribute("loading", "");
        } else {
            saveButton.removeAttribute("loading");
        }
    }, [saveStatus]);

    const handleOpenDiscardConfirmation = () => {
        if (!hasUnsavedChanges || isSaving) return;
        shopify.modal.show("discard-confirmation-modal");
    };

    const handleCancelDiscard = () => shopify.modal.hide("discard-confirmation-modal");

    const handleConfirmDiscard = () => {
        shopify.modal.hide("discard-confirmation-modal");
        handleDiscard();
    };

    // --------------------------------------------------
    // EDITOR NAVIGATION
    // --------------------------------------------------

    const handleEditForm = (formId) => {
        if (!formId || activeFormId === formId) return;

        const params = new URLSearchParams(location.search);
        params.set("formId", formId);

        navigate(
            { pathname: location.pathname, search: `?${params}`, hash: location.hash },
            { preventScrollReset: true }
        );
    };

    const handleCloseEditor = useCallback(() => {
        const params = new URLSearchParams(location.search);
        if (!params.has("formId")) return;

        params.delete("formId");
        const search = params.toString();

        navigate(
            { pathname: location.pathname, search: search ? `?${search}` : "", hash: location.hash },
            { preventScrollReset: true, replace: true }
        );
    }, [location.pathname, location.search, location.hash, navigate]);

    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel("form-editor");

        channel.onmessage = (event) => {
            const { type, form, error } = event.data || {};

            if (type === "FORM_SAVE_SUCCESS") loadForms();

            if (type === "PUBLISH_SUCCESS") {
                loadForms();
                setPendingPlacementForm(form);
                handleCloseEditor();
            }

            if (type === "SAVE_SUCCESS") {
                loadForms();
                handleCloseEditor();
            }

            if (type === "SAVE_ERROR") console.error("Form operation failed:", error);
        };

        return () => channel.close();
    }, [loadForms, handleCloseEditor]);

    const handlePublish = () => {
        if (typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel("form-editor");
        channel.postMessage({ type: "PUBLISH_FORM" });
        channel.close();
    };

    // --------------------------------------------------
    // FILTER, SORT AND PAGINATE
    // --------------------------------------------------

    const filteredForms = useMemo(() => {
        const search = searchValue.trim().toLowerCase();
        const [sortKey, direction] = sortSelected[0].split(" ");

        const result = forms.filter((form) => {
            const status = getStatusKey(form);

            if (TAB_STATUS[activeTab] && status !== TAB_STATUS[activeTab]) return false;
            if (statusFilter.length && !statusFilter.includes(status)) return false;
            if (!search) return true;

            return [form.name, form.title, getFormId(form)].some((value) =>
                String(value || "").toLowerCase().includes(search)
            );
        });

        result.sort((a, b) => {
            const difference =
                sortKey === "title"
                    ? getName(a).localeCompare(getName(b))
                    : new Date(a.createdAt || 0) - new Date(b.createdAt || 0);

            return direction === "asc" ? difference : -difference;
        });

        return result;
    }, [forms, activeTab, statusFilter, searchValue, sortSelected]);

    const totalPages = Math.max(1, Math.ceil(filteredForms.length / PAGE_SIZE));
    const paginatedForms = filteredForms.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    // A new view starts on page 1.
    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, statusFilter, searchValue, sortSelected]);

    // Clear selection when rows are filtered, so hidden forms are never changed.
    useEffect(() => {
        setSelectedIds([]);
    }, [activeTab, statusFilter, searchValue]);

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    // --------------------------------------------------
    // SELECTION
    // --------------------------------------------------

    const selectedOnPage = paginatedForms.filter((form) =>
        selectedIds.includes(getFormId(form))
    ).length;

    const handleSelectionChange = (type, isSelecting, selection) => {
        let ids = [];

        if (type === "all" || type === "page") ids = paginatedForms.map(getFormId);
        else if (type === "single") ids = [selection];
        else if (Array.isArray(selection)) {
            ids = paginatedForms.slice(selection[0], selection[1] + 1).map(getFormId);
        }

        setSelectedIds((previous) =>
            isSelecting
                ? [...new Set([...previous, ...ids])]
                : previous.filter((id) => !ids.includes(id))
        );
    };

    // --------------------------------------------------
    // ACTIONS
    // --------------------------------------------------

    const submitJson = (fetcher, body, method, action) =>
        fetcher.submit(body, { method, action, encType: "application/json" });

    const handleStatus = (ids, status) =>
        submitJson(statusFetcher, { ids, status }, "PATCH", "/app/api/forms/status");

    const handleDuplicate = (ids) =>
        submitJson(duplicateFetcher, { ids }, "POST", "/app/api/forms/duplicate");

    const handleConfirmDelete = () =>
        submitJson(deleteFetcher, { ids: deleteIds }, "DELETE", "/app/api/forms/delete");

    const handleActionResult = useCallback(
        (fetcher, successMessage, errorMessage) => {
            if (fetcher.state !== "idle" || !fetcher.data) return;

            if (fetcher.data.success) {
                setSelectedIds([]);
                notify(successMessage);
                loadForms();
            } else {
                notify(fetcher.data.message || errorMessage, true);
            }
        },
        [loadForms, notify]
    );

    useEffect(() => {
        handleActionResult(statusFetcher, "Status updated", "Status update failed");
    }, [statusFetcher.state, statusFetcher.data, handleActionResult]);

    useEffect(() => {
        handleActionResult(duplicateFetcher, "Form duplicated", "Duplication failed");
    }, [duplicateFetcher.state, duplicateFetcher.data, handleActionResult]);

    useEffect(() => {
        handleActionResult(deleteFetcher, "Form deleted", "Delete failed");
        if (deleteFetcher.state === "idle" && deleteFetcher.data) setDeleteIds([]);
    }, [deleteFetcher.state, deleteFetcher.data, handleActionResult]);

    const handleExport = async (ids) => {
        if (!ids.length || isExporting) return;

        console.log("1. IDs sent:", ids);

        setIsExporting(true);
        notify("Preparing Excel file");

        try {
            const params = new URLSearchParams({
                export: "1",
                ids: ids.join(","),
            });

            const response = await fetch(`/app/api/forms?${params}`);
            const data = await response.json();

            console.log("2. API returned forms:", data.forms?.length);
            console.log(
                "3. Form names:",
                data.forms?.map((form) => form.name || form.title)
            );

            if (!response.ok || !data.success) {
                throw new Error(data.message);
            }

            await downloadExcel(data.forms);

        } catch (error) {
            console.error("Export failed:", error);
            notify("Export failed", true);
        } finally {
            setIsExporting(false);
        }
    };

    // handle impiort 

    const handleImportForms = async () => {
        if (!importFile || isImporting) return;

        setIsImporting(true);

        try {
            // 1. Convert Excel worksheets into form documents.
            const importedForms = await readFormsFromExcel(importFile);

            // 2. Send documents to our backend.
            const response = await fetch("/app/api/forms/import", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    forms: importedForms,
                }),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Import failed");
            }

            // 3. Refresh MongoDB-backed forms list.
            await formsFetcher.load("/app/api/forms");

            // 4. Reset import modal.
            setImportFile(null);
            setImportModalActive(false);
            setSelectedIds([]);
            setCurrentPage(1);

            notify(
                `${result.importedCount} forms imported successfully`
            );

        } catch (error) {
            console.error("Import failed:", error);
            notify(error.message || "Unable to import forms", true);
        } finally {
            setIsImporting(false);
        }
    };

    //copy the id 
    const handleCopyId = async (id) => {
        try {
            await navigator.clipboard.writeText(id);
            notify("Form ID copied");
        } catch {
            notify("Could not copy the form ID", true);
        }
    };

    // These buttons have no backend or page yet.
    const notAvailable = (feature) => () => notify(`${feature} is not available yet`);

    const handleBrowseTemplates = () => {
        setCreateModalActive(false);
        navigate("/app/forms/formtemplate");
    };



    // --------------------------------------------------
    // TABLE
    // --------------------------------------------------

    const rowMarkup = paginatedForms.map((form, index) => {
        const id = getFormId(form);
        const status = STATUS_MAP[getStatusKey(form)] || STATUS_MAP.draft;
        const responseCount = responseCounts[id] || 0;

        return (
            <IndexTable.Row
                id={id}
                key={id}
                position={index}
                selected={selectedIds.includes(id)}
                onClick={() => handleEditForm(id)}
            >
                <IndexTable.Cell>
                    <div onClick={(event) => event.stopPropagation()}>
                        <InlineStack align="start" blockAlign="center" gap="200" wrap={false}>
                            <Text as="span" variant="bodySm" tone="base" fontWeight="medium">
                                {/* {id.slice(-8).toUpperCase()} */}
                                {id}
                            </Text>
                            <Tooltip content="Copy form ID" preferredPosition="above">
                                <Button
                                    variant="plain"
                                    size="small"
                                    icon={ClipboardIcon}
                                    accessibilityLabel="Copy form ID"
                                    onClick={() => handleCopyId(id)}
                                />
                            </Tooltip>
                        </InlineStack>
                    </div>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <Text as="span" variant="bodySm" fontWeight="semibold">
                        {getName(form)}
                    </Text>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <Badge tone={status.tone}>{status.label}</Badge>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <Text as="span" variant="bodySm" tone="subdued">
                        {formatDate(form.createdAt)}
                    </Text>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    <InlineStack align="center" blockAlign="center" wrap={false}>
                        <Button
                            variant="plain"
                            onClick={(event) => {
                                event.stopPropagation();
                                navigate(`/app/submissions?formId=${encodeURIComponent(id)}`);
                            }}
                        >
                            {responseCount}
                        </Button>
                    </InlineStack>
                </IndexTable.Cell>

                <IndexTable.Cell>
                    {/* Stops action clicks from also opening the row. */}
                    <div onClick={(event) => event.stopPropagation()}>
                        <InlineStack align="center" blockAlign="center" wrap={false}>
                            <RowActions
                                form={form}
                                onEdit={handleEditForm}
                                onDuplicate={handleDuplicate}
                                onExport={handleExport}
                                onDelete={setDeleteIds}
                            />
                        </InlineStack>
                    </div>
                </IndexTable.Cell>
            </IndexTable.Row>
        );
    });

    const appliedFilters = statusFilter.length
        ? [
            {
                key: "status",
                label: `Status: ${statusFilter.map((key) => STATUS_MAP[key].label).join(", ")}`,
                onRemove: () => setStatusFilter([]),
            },
        ]
        : [];

    // ==================================================
    // RENDER
    // ==================================================

    return (
        <>
            <Page
                fullWidth
            >
                <InlineStack align="center">
                    <Box width="100%" maxWidth="1120px" paddingInline={{ xs: "300", sm: "400", md: "0" }} paddingBlockEnd="800">
                        <BlockStack gap="400">
                            <InlineStack align="space-between" blockAlign="center" wrap={false}>
                                <Text as="h1" variant="headingLg">
                                    Forms
                                </Text>
                                <InlineStack gap="200" wrap={false}>
                                    <Button
                                        icon={ImportIcon}
                                        onClick={() => setImportModalActive(true)}
                                    >
                                        Import forms
                                    </Button>
                                    <Button
                                        variant="primary"
                                        icon={PlusIcon}
                                        onClick={() => setCreateModalActive(true)}
                                    >
                                        Create Form
                                    </Button>
                                </InlineStack>
                            </InlineStack>

                            {formsFetcher.data?.success === false && (
                                <Banner tone="critical" action={{ content: "Retry", onAction: loadForms }}>
                                    {formsFetcher.data.message}
                                </Banner>
                            )}

                            <InlineGrid columns={{ xs: 1, md: 3 }} gap="400">
                                {STATS.map((stat) => (
                                    <StatCard key={stat.label} stat={stat} />
                                ))}
                            </InlineGrid>

                            <Card padding="0">
                                <IndexFilters
                                    tabs={TABS.map((content, index) => ({
                                        id: content.toLowerCase(),
                                        content,
                                        index,
                                        isLocked: true,
                                    }))}
                                    selected={activeTab}
                                    onSelect={setActiveTab}
                                    canCreateNewView={false}
                                    queryValue={searchValue}
                                    queryPlaceholder="Search forms by title or ID"
                                    onQueryChange={setSearchValue}
                                    onQueryClear={() => setSearchValue("")}
                                    sortOptions={SORT_OPTIONS}
                                    sortSelected={sortSelected}
                                    onSort={setSortSelected}
                                    hideFilters
                                    cancelAction={{
                                        onAction: () => {
                                            setSearchValue("");
                                            setStatusFilter([]);
                                        },
                                    }}
                                    mode={mode}
                                    setMode={setMode}
                                />

                                <div className="forms-index-table">
                                    <IndexTable
                                        resourceName={{ singular: "form", plural: "forms" }}
                                        itemCount={paginatedForms.length}
                                        loading={formsFetcher.state === "loading" || isExporting}
                                        emptyState={
                                            <EmptySearchResult
                                                title={formsFetcher.data ? "No forms found" : "Loading forms..."}
                                                description={
                                                    formsFetcher.data
                                                        ? "Try changing your search or create a new form."
                                                        : ""
                                                }
                                                withIllustration
                                            />
                                        }
                                        selectedItemsCount={
                                            paginatedForms.length > 0 && selectedOnPage === paginatedForms.length
                                                ? "All"
                                                : selectedIds.length
                                        }
                                        onSelectionChange={handleSelectionChange}
                                        promotedBulkActions={[
                                            { content: "Set as active", onAction: () => handleStatus(selectedIds, "published") },
                                            { content: "Set as draft", onAction: () => handleStatus(selectedIds, "draft") },
                                        ]}
                                        bulkActions={[
                                            { content: "Duplicate selected forms", onAction: () => handleDuplicate(selectedIds) },
                                            { content: "Export selected forms", onAction: () => handleExport(selectedIds) },
                                            { content: "Delete selected forms", destructive: true, onAction: () => setDeleteIds(selectedIds) },
                                        ]}
                                        headings={[
                                            { title: "Id" },
                                            { title: "Title" },
                                            { title: "Status" },
                                            { title: "Date created" },
                                            { title: "Responses", alignment: "center" },
                                            { title: "Action", alignment: "center" },
                                        ]}
                                    >
                                        {rowMarkup}
                                    </IndexTable>
                                </div>

                                <Divider />

                                <Box padding="300">
                                    <InlineStack align="space-between" blockAlign="center">
                                        <Text as="span" variant="bodySm" tone="subdued">
                                            {filteredForms.length === 0
                                                ? "0 forms"
                                                : `${(currentPage - 1) * PAGE_SIZE + 1}-${Math.min(currentPage * PAGE_SIZE, filteredForms.length)} of ${filteredForms.length} forms`}
                                        </Text>

                                        <Pagination
                                            hasPrevious={currentPage > 1}
                                            onPrevious={() => setCurrentPage((page) => page - 1)}
                                            hasNext={currentPage < totalPages}
                                            onNext={() => setCurrentPage((page) => page + 1)}
                                        />
                                    </InlineStack>
                                </Box>
                            </Card>

                            <Card>
                                <InlineStack align="space-between" blockAlign="center" gap="400">
                                    <InlineStack blockAlign="center" gap="300" wrap={false}>
                                        <Box background="bg-surface-info" padding="200" borderRadius="200">
                                            <Icon source={QuestionCircleIcon} tone="info" />
                                        </Box>

                                        <BlockStack gap="100">
                                            <Text as="h2" variant="headingSm">
                                                Need custom form logic or Klaviyo integration?
                                            </Text>
                                            <Text as="p" variant="bodySm" tone="subdued">
                                                Connect your forms directly to Shopify Flow, Mailchimp, or
                                                Klaviyo with multi-language liquid snippets.
                                            </Text>
                                        </BlockStack>
                                    </InlineStack>

                                    <InlineStack gap="200">
                                        <Button onClick={notAvailable("Documentation")}>Documentation</Button>
                                        <Button variant="primary" onClick={notAvailable("Integrations")}>
                                            Explore App Integrations
                                        </Button>
                                    </InlineStack>
                                </InlineStack>
                            </Card>
                        </BlockStack>
                    </Box>
                </InlineStack>
            </Page>

            <style>{`
                .forms-index-table .Polaris-IndexTable__TableCell--first,
                .forms-index-table .Polaris-IndexTable__TableCell--first + .Polaris-IndexTable__TableCell,
                .forms-index-table .Polaris-IndexTable__TableHeading--first,
                .forms-index-table .Polaris-IndexTable__TableHeading--second {
                    position: static !important;
                }
            `}</style>

            {/* DELETE CONFIRMATION */}

            <PolarisModal
                open={deleteIds.length > 0}
                onClose={() => setDeleteIds([])}
                title={deleteIds.length === 1 ? "Delete form?" : `Delete ${deleteIds.length} forms?`}
                primaryAction={{
                    content: "Delete",
                    destructive: true,
                    loading: deleteFetcher.state !== "idle",
                    onAction: handleConfirmDelete,
                }}
                secondaryActions={[{ content: "Cancel", onAction: () => setDeleteIds([]) }]}
            >
                <PolarisModal.Section>
                    <Text as="p">This can't be undone.</Text>
                </PolarisModal.Section>
            </PolarisModal>

            {/* CREATE NEW FORM */}

            <PolarisModal
                open={createModalActive}
                onClose={() => setCreateModalActive(false)}
                title="Create a new form"
                primaryAction={{ content: "Browse pre-built forms", onAction: handleBrowseTemplates }}
                secondaryActions={[{ content: "Cancel", onAction: () => setCreateModalActive(false) }]}
            >
                <PolarisModal.Section>
                    <BlockStack gap="400">
                        <Text as="p" tone="subdued">
                            Choose how you want to create your form.
                        </Text>

                        {[
                            { title: "Create with AI", text: "Generate a form using AI.", button: "Create with AI", action: notAvailable("Create with AI") },
                            { title: "Browse pre-built forms", text: "Start with a ready-made template.", button: "Browse templates", action: handleBrowseTemplates },
                        ].map((option) => (
                            <Card key={option.title}>
                                <InlineStack align="space-between" blockAlign="center">
                                    <BlockStack gap="100">
                                        <Text as="h3" variant="headingSm">{option.title}</Text>
                                        <Text as="p" variant="bodySm" tone="subdued">{option.text}</Text>
                                    </BlockStack>
                                    <Button onClick={option.action}>{option.button}</Button>
                                </InlineStack>
                            </Card>
                        ))}
                    </BlockStack>
                </PolarisModal.Section>
            </PolarisModal>

            <AddFormToStore
                formId={getFormId(pendingPlacementForm)}
                open={Boolean(pendingPlacementForm) && !activeFormId}
                onClose={() => setPendingPlacementForm(null)}
                onAddToTheme={(selection) => console.log("Add form placement selected:", selection)}
            />

            {/* DISCARD CONFIRMATION (APP BRIDGE) */}

            <Modal id="discard-confirmation-modal">
                <Box paddingBlock="300" paddingInline="500">
                    <DiscardChangesModal />
                </Box>

                <TitleBar title="Discard all unsaved changes">
                    <button onClick={handleCancelDiscard}>Continue editing</button>
                    <button variant="primary" tone="critical" onClick={handleConfirmDiscard}>
                        Discard changes
                    </button>
                </TitleBar>
            </Modal>


            {/* IMPORT FORMS */}

            <PolarisModal
                open={importModalActive}
                onClose={() => {
                    if (isImporting) return;

                    setImportModalActive(false);
                    setImportFile(null);
                }}
                title="Import forms"
                primaryAction={{
                    content: "Import forms",
                    onAction: handleImportForms,
                    loading: isImporting,
                    disabled: !importFile || isImporting,
                }}
                secondaryActions={[
                    {
                        content: "Cancel",
                        onAction: () => {
                            setImportModalActive(false);
                            setImportFile(null);
                        },
                        disabled: isImporting,
                    },
                ]}
            >
                <PolarisModal.Section>
                    <BlockStack gap="400">
                        <Text as="p" tone="subdued">
                            Upload an Excel file exported from SyncForm.
                            Your imported forms will be saved as drafts.
                        </Text>

                        <DropZone
                            accept=".xlsx"
                            type="file"
                            allowMultiple={false}
                            disabled={isImporting}
                            onDrop={(files) => {
                                setImportFile(files[0] || null);
                            }}
                        >
                            <DropZone.FileUpload
                                actionTitle="Add Excel file"
                                actionHint="Only .xlsx files are supported"
                            />
                        </DropZone>

                        {importFile && (
                            <Card padding="300">
                                <InlineStack
                                    align="space-between"
                                    blockAlign="center"
                                >
                                    <InlineStack gap="200" blockAlign="center">
                                        <Icon source={ImportIcon} />

                                        <BlockStack gap="050">
                                            <Text as="p" fontWeight="medium">
                                                {importFile.name}
                                            </Text>

                                            <Text as="p" variant="bodySm" tone="subdued">
                                                {(importFile.size / 1024).toFixed(1)} KB
                                            </Text>
                                        </BlockStack>
                                    </InlineStack>

                                    <Button
                                        variant="plain"
                                        tone="critical"
                                        disabled={isImporting}
                                        onClick={() => setImportFile(null)}
                                    >
                                        Remove
                                    </Button>
                                </InlineStack>
                            </Card>
                        )}

                        <Banner tone="info">
                            Existing forms will not be overwritten.
                            Imported forms receive new IDs and are saved as drafts.
                        </Banner>
                    </BlockStack>
                </PolarisModal.Section>
            </PolarisModal>


            {/* FULL-SCREEN FORM EDITOR (APP BRIDGE) */}

            {activeFormId && (
                <Modal
                    key={activeFormId}
                    open
                    variant="max"
                    src={`/app/form-editor?formId=${encodeURIComponent(activeFormId)}`}
                    onHide={handleCloseEditor}
                >
                    <TitleBar title="Form editor">
                        <button
                            variant="primary"
                            onClick={handlePublish}
                        >
                            Publish
                        </button>
                    </TitleBar>

                    <ui-save-bar id="form-editor-save-bar">
                        <button id="save-btn" variant="primary" onClick={handleSave} disabled={isSaving}>
                            {saveStatus === "saved" ? "Form saved" : "Save"}
                        </button>
                        <button onClick={handleOpenDiscardConfirmation} disabled={isSaving}>
                            Discard
                        </button>
                    </ui-save-bar>
                </Modal>


            )}
        </>
    );
}