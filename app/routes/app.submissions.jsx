import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Page,
    Card,
    IndexTable,
    Text,
    TextField,
    Button,
    Box,
    InlineStack,
    InlineGrid,
    BlockStack,
    Badge,
    Spinner,
    Banner,
    ProgressBar,
    Icon,
    Popover,
    ActionList,
    Modal,
    ChoiceList,
    useIndexResourceState,
} from "@shopify/polaris";
import {
    ExportIcon,
    RefreshIcon,
    PlusIcon,
    OrderIcon,
    ClockIcon,
    FlagIcon,
    ShieldCheckMarkIcon,
    SearchIcon,
    SortIcon,
    ViewIcon,
    MenuHorizontalIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ArrowUpIcon,
    StoreIcon,
    PersonIcon,
    ChatIcon,
} from "@shopify/polaris-icons";
import { useNavigate } from "react-router";

// --------------------------------------------------
// Constants
// --------------------------------------------------

const TABS = [
    { id: "all", content: "All" },
    { id: "unread", content: "Unread" },
    { id: "wholesale", content: "Wholesale", keyword: "wholesale" },
    { id: "vip", content: "VIP Leads", keyword: "vip" },
    { id: "spam", content: "Spam / Trash", keyword: "spam" },
];

const HEADINGS = [
    { title: "Form Name" },
    { title: "Email" },
    { title: "First Name" },
    { title: "Last Name" },
    { title: "Tags / Form" },
    { title: "Date created" },
    { title: "Actions" },
];

const SORT_CHOICES = [
    { label: "Date: Oldest to newest", value: "oldest" },
    { label: "Date: Newest to oldest", value: "newest" },
];

const DAY = 24 * 60 * 60 * 1000;

const CONFIRM_FIELD =
    /\b(?:confirm|confirmation)\s*(?:email|password)\b|\b(?:email|password)\s*(?:confirm|confirmation)\b/i;

// --------------------------------------------------
// Helpers (pure, so they live outside the component)
// --------------------------------------------------

const formatAnswer = (value) => {
    if (value === null || value === undefined || value === "") return "—";

    if (Array.isArray(value)) {
        return value.map(formatAnswer).join(", ") || "—";
    }

    if (typeof value === "object") {
        // Phone field
        if (value.number !== undefined) {
            return `${value.dialCode || ""} ${value.number}`.trim();
        }

        // Signature field
        if (value.type === "drawn") return "Signature";

        // Hide confirmation fields
        return (
            Object.entries(value)
                .filter(([key]) => !CONFIRM_FIELD.test(key.replace(/[_-]/g, " ")))
                .map(([, item]) => formatAnswer(item))
                .filter((item) => item !== "—")
                .join(", ") || "—"
        );
    }

    return String(value);
};

const normalizeFieldText = (value) =>
    String(value ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

const findAnswer = (submission, predicate) =>
    (submission.previewAnswers || []).find((answer) =>
        predicate({
            label: normalizeFieldText(answer.label),
            fieldId: normalizeFieldText(answer.fieldId),
            type: normalizeFieldText(answer.type),
        })
    );

const getIdentity = (submission) => {
    const email = findAnswer(
        submission,
        ({ label, fieldId, type }) =>
            type === "email" || label.includes("email") || fieldId.includes("email")
    )?.value;

    let firstName = findAnswer(submission, ({ label }) =>
        /^(first(?:\s*name)?|given(?:\s*name)?|forename)$/.test(label)
    )?.value;

    let lastName = findAnswer(submission, ({ label }) =>
        /^(last(?:\s*name)?|surname|family(?:\s*name)?)$/.test(label)
    )?.value;

    if (!firstName || !lastName) {
        const fullName = formatAnswer(
            findAnswer(
                submission,
                ({ label, fieldId }) =>
                    ["name", "full name", "your name"].includes(label) ||
                    fieldId === "name" ||
                    fieldId === "full name"
            )?.value
        );

        if (fullName !== "—") {
            const [first, ...rest] = fullName.trim().split(/\s+/);
            firstName = firstName || first;
            lastName = lastName || rest.join(" ");
        }
    }

    return { email, firstName, lastName };
};

const getTags = (submission) => [
    ...(submission.tags?.fixed || []),
    ...(submission.tags?.answerBased || []),
];

const formatDate = (date) => {
    if (!date) return "—";

    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "—";

    const month = parsed.toLocaleString("en-US", { month: "short" });
    const hh = String(parsed.getHours()).padStart(2, "0");
    const mm = String(parsed.getMinutes()).padStart(2, "0");

    return `${month} ${parsed.getDate()} ${hh}:${mm}`;
};

const escapeCsv = (value) => {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const downloadCsv = (filename, rows) => {
    const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const blob = new Blob([`\ufeff${csv}`], {
        type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};

const formatHour = (hour) => `${hour % 12 || 12}:00 ${hour >= 12 ? "PM" : "AM"}`;

const getStats = (submissions) => {
    const now = new Date();
    const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
    ).getTime();

    let today = 0;
    let thisWeek = 0;
    let lastWeek = 0;
    const hours = new Array(24).fill(0);

    submissions.forEach((submission) => {
        const time = new Date(submission.createdAt).getTime();
        if (Number.isNaN(time)) return;

        if (time >= startOfToday) {
            today += 1;
            hours[new Date(time).getHours()] += 1;
        }

        const age = now.getTime() - time;
        if (age >= 0 && age < 7 * DAY) thisWeek += 1;
        else if (age >= 7 * DAY && age < 14 * DAY) lastWeek += 1;
    });

    const max = Math.max(...hours);
    const peak = hours.indexOf(max);
    const peakLabel =
        max > 0
            ? `Peak ${formatHour(peak)} - ${formatHour((peak + 1) % 24)}`
            : "no activity yet";

    let trendLabel = "—";
    let trendUp = false;

    if (lastWeek > 0) {
        const change = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
        trendLabel = `${change >= 0 ? "+" : ""}${change}% vs lw`;
        trendUp = change >= 0;
    } else if (thisWeek > 0) {
        trendLabel = "+100% vs lw";
        trendUp = true;
    }

    const total = submissions.length;

    return {
        total,
        today,
        peakLabel,
        trendLabel,
        trendUp,
        totalProgress: Math.min(100, total),
        todayProgress: total > 0 ? Math.round((today / total) * 100) : 0,
    };
};

// One place for every API call and its error handling
const requestJson = async (url, options, fallbackMessage) => {
    const response = await fetch(url, options);
    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.success) {
        throw new Error(result?.message || fallbackMessage);
    }

    return result;
};

const patchReadStatus = (id, isRead) =>
    requestJson(
        `/app/api/submissions/${id}/read-status`,
        {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isRead }),
        },
        "Failed to update read status"
    );

// --------------------------------------------------
// Main component
// --------------------------------------------------

export default function Submissions() {
    const navigate = useNavigate();

    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [order, setOrder] = useState("newest");
    const [sortPopoverOpen, setSortPopoverOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [selectedTab, setSelectedTab] = useState("all");
    const [activeActionId, setActiveActionId] = useState(null);
    const [actionLoadingId, setActionLoadingId] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const [deleteIds, setDeleteIds] = useState([]);
    const [bulkLoading, setBulkLoading] = useState(false);
    const latestRequest = useRef(0);

    // ---------- Data ----------

    const fetchSubmissions = useCallback(async (sortOrder) => {
        // Ignore slow, outdated responses when sort is toggled quickly
        const requestId = ++latestRequest.current;

        try {
            setLoading(true);
            setError("");

            const result = await requestJson(
                `/app/api/submissions?order=${sortOrder}&page=1&limit=100`,
                undefined,
                "Failed to load submissions"
            );

            if (requestId === latestRequest.current) {
                setSubmissions(result.submissions || []);
            }
        } catch (err) {
            console.error("Submissions loading error:", err);
            if (requestId === latestRequest.current) {
                setError(err.message || "Something went wrong");
            }
        } finally {
            if (requestId === latestRequest.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSubmissions(order);
    }, [order, fetchSubmissions]);

    const setReadStatus = async (id, isRead) => {
        try {
            setActionLoadingId(id);
            setError("");

            const result = await patchReadStatus(id, isRead);

            setSubmissions((previous) =>
                previous.map((item) =>
                    item.id === id
                        ? { ...item, isRead: result.submission?.isRead ?? isRead }
                        : item
                )
            );
        } catch (err) {
            console.error("Read status error:", err);
            setError(err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const openSubmission = async (submission) => {
        if (submission.isRead === false) {
            await setReadStatus(submission.id, true);
        }
        navigate(`/app/submissions/${submission.id}`);
    };

    // ---------- Derived data ----------

    const stats = useMemo(() => getStats(submissions), [submissions]);

    const unreadCount = useMemo(
        () => submissions.filter((item) => item.isRead === false).length,
        [submissions]
    );

    const filteredSubmissions = useMemo(() => {
        const keyword = TABS.find((tab) => tab.id === selectedTab)?.keyword;
        const search = searchValue.trim().toLowerCase();

        return submissions.filter((submission) => {
            if (selectedTab === "unread" && submission.isRead !== false) {
                return false;
            }

            if (
                keyword &&
                !getTags(submission).some((tag) =>
                    String(tag).toLowerCase().includes(keyword)
                )
            ) {
                return false;
            }

            if (!search) return true;

            return [
                submission.id,
                submission.formId,
                submission.formTitle,
                submission.formName,
                ...(submission.previewAnswers || []).flatMap((answer) => [
                    answer.label,
                    formatAnswer(answer.value),
                ]),
                ...getTags(submission),
            ].some((value) => String(value ?? "").toLowerCase().includes(search));
        });
    }, [submissions, searchValue, selectedTab]);

    const {
        selectedResources,
        allResourcesSelected,
        handleSelectionChange,
        clearSelection,
        removeSelectedResources,
    } = useIndexResourceState(filteredSubmissions);

    const handleTabChange = (tabId) => {
        setSelectedTab(tabId);
        clearSelection();
    };

    const closeSearch = () => {
        setSearchValue("");
        setSearchOpen(false);
    };

    const handleDelete = async () => {
        const ids = deleteId ? [deleteId] : deleteIds;
        if (ids.length === 0) return;

        try {
            if (deleteId) setActionLoadingId(deleteId);
            else setBulkLoading(true);
            setError("");

            await Promise.all(
                ids.map((id) =>
                    requestJson(
                        `/app/api/submissions/delete/${id}`,
                        { method: "DELETE" },
                        "Failed to delete submission"
                    )
                )
            );

            setSubmissions((previous) =>
                previous.filter((item) => !ids.includes(item.id))
            );
            removeSelectedResources(ids);
            if (deleteIds.length > 0) clearSelection();
        } catch (err) {
            console.error("Delete submission error:", err);
            setError(err.message);
        } finally {
            setActionLoadingId(null);
            setBulkLoading(false);
            setDeleteId(null);
            setDeleteIds([]);
        }
    };

    const handleBulkReadStatus = async (isRead) => {
        if (selectedResources.length === 0) return;

        try {
            setBulkLoading(true);
            setError("");
            await Promise.all(
                selectedResources.map((id) => patchReadStatus(id, isRead))
            );
            setSubmissions((previous) =>
                previous.map((item) =>
                    selectedResources.includes(item.id)
                        ? { ...item, isRead }
                        : item
                )
            );
            clearSelection();
        } catch (err) {
            console.error("Bulk read status error:", err);
            setError(err.message);
        } finally {
            setBulkLoading(false);
        }
    };

    const handleExportSelected = () => {
        const selected = filteredSubmissions.filter((submission) =>
            selectedResources.includes(submission.id)
        );
        if (selected.length === 0) return;

        const rows = [
            [
                "Form Name",
                "Email",
                "First Name",
                "Last Name",
                "Tags / Form",
                "Date created",
                "Read status",
            ],
            ...selected.map((submission) => {
                const identity = getIdentity(submission);
                return [
                    submission.formName || "Deleted form",
                    formatAnswer(identity.email),
                    formatAnswer(identity.firstName),
                    formatAnswer(identity.lastName),
                    getTags(submission).join(", "),
                    formatDate(submission.createdAt),
                    submission.isRead === false ? "Unread" : "Read",
                ];
            }),
        ];
        downloadCsv("selected-submissions.csv", rows);
    };

    const isFiltered = Boolean(searchValue.trim()) || selectedTab !== "all";

    // ---------- Render ----------

    return (
        <div style={{ width: "100%", maxWidth: "1200px", margin: "0 auto" }}>
        <Page
            fullWidth
            title="Submissions"
            primaryAction={{
                content: "Manual entry",
                icon: PlusIcon,
                onAction: () => console.log("Manual entry"),
            }}
            secondaryActions={[
                {
                    content: "Export",
                    icon: ExportIcon,
                    onAction: () => console.log("Export"),
                },
                {
                    content: "Sync to Sheets",
                    icon: RefreshIcon,
                    onAction: () => console.log("Sync to Sheets"),
                },
            ]}
        >
            <Box paddingBlockEnd="600">
                <BlockStack gap="400">
                    {error && (
                        <Banner tone="critical" onDismiss={() => setError("")}>
                            <p>{error}</p>
                        </Banner>
                    )}

                    {/* Statistics */}
                    <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="200">
                        <StatCard
                            label="Total captured"
                            icon={OrderIcon}
                            iconTone="subdued"
                            value={stats.total}
                            meta={
                                <InlineStack gap="050" blockAlign="center" wrap={false}>
                                    {stats.trendUp && (
                                        <Icon source={ArrowUpIcon} tone="success" />
                                    )}
                                    <Text
                                        as="span"
                                        variant="bodySm"
                                        tone={stats.trendUp ? "success" : "subdued"}
                                    >
                                        {stats.trendLabel}
                                    </Text>
                                </InlineStack>
                            }
                            progress={stats.totalProgress}
                            barTone="success"
                        />

                        <StatCard
                            label="Received today"
                            icon={ClockIcon}
                            iconTone="info"
                            value={stats.today}
                            meta={
                                <Text as="span" variant="bodySm" tone="subdued">
                                    {stats.peakLabel}
                                </Text>
                            }
                            progress={stats.todayProgress}
                            barTone="highlight"
                        />

                        <StatCard
                            label="Needs review"
                            icon={FlagIcon}
                            iconTone="warning"
                            value={unreadCount}
                            valueTone="caution"
                            meta={<Badge tone="warning">{`${unreadCount} unread`}</Badge>}
                            progress={
                                stats.total > 0
                                    ? Math.round((unreadCount / stats.total) * 100)
                                    : 0
                            }
                            barTone="critical"
                        />

                        {/* Dummy data for now */}
                        <StatCard
                            label="Shopify customer sync"
                            icon={ShieldCheckMarkIcon}
                            iconTone="success"
                            value="100%"
                            valueTone="success"
                            meta={
                                <Text as="span" variant="bodySm" tone="success">
                                    48 of 48 mapped
                                </Text>
                            }
                            progress={100}
                            barTone="success"
                        />
                    </InlineGrid>

                    {/* Main table card */}
                    <Card padding="0">
                        {/* Tabs + search + sort */}
                        <Box
                            padding="300"
                            borderBlockEndWidth="025"
                            borderColor="border"
                        >
                            <InlineGrid columns="1fr auto" gap="200" alignItems="center">
                                {searchOpen ? (
                                    <InlineGrid
                                        columns="1fr auto"
                                        gap="200"
                                        alignItems="center"
                                        style={{
                                            animation:
                                                "submissions-search-expand 220ms ease-out",
                                            transformOrigin: "left center",
                                        }}
                                    >
                                        <TextField
                                            label="Search submissions"
                                            labelHidden
                                            placeholder="Search and filter"
                                            value={searchValue}
                                            onChange={setSearchValue}
                                            prefix={<Icon source={SearchIcon} />}
                                            clearButton
                                            onClearButtonClick={() => setSearchValue("")}
                                            autoComplete="off"
                                            autoFocus
                                            onBlur={() => {
                                                if (!searchValue) setSearchOpen(false);
                                            }}
                                        />
                                        <Button variant="tertiary" onClick={closeSearch}>
                                            Cancel
                                        </Button>
                                    </InlineGrid>
                                ) : (
                                    <InlineStack
                                        align="space-between"
                                        blockAlign="center"
                                        gap="200"
                                    >
                                        <InlineStack gap="100">
                                            {TABS.map((tab) => (
                                                <Button
                                                    key={tab.id}
                                                    variant="tertiary"
                                                    pressed={selectedTab === tab.id}
                                                    icon={tab.id === "all" ? SortIcon : undefined}
                                                    onClick={() => handleTabChange(tab.id)}
                                                >
                                                    {tab.id === "unread"
                                                        ? `Unread (${unreadCount})`
                                                        : tab.content}
                                                </Button>
                                            ))}
                                        </InlineStack>
                                        <Button
                                            icon={SearchIcon}
                                            onClick={() => setSearchOpen(true)}
                                            accessibilityLabel="Search and filter"
                                        />
                                    </InlineStack>
                                )}

                                <Popover
                                    active={sortPopoverOpen}
                                    activator={
                                        <Button
                                            icon={SortIcon}
                                            onClick={() =>
                                                setSortPopoverOpen((previous) => !previous)
                                            }
                                            accessibilityLabel="Sort submissions"
                                        />
                                    }
                                    onClose={() => setSortPopoverOpen(false)}
                                    preferredAlignment="right"
                                >
                                    <Box padding="300">
                                        <ChoiceList
                                            title="Sort by"
                                            choices={SORT_CHOICES}
                                            selected={[order]}
                                            onChange={([value]) => {
                                                setOrder(value);
                                                setSortPopoverOpen(false);
                                            }}
                                        />
                                    </Box>
                                </Popover>
                            </InlineGrid>
                        </Box>

                        {/* Active views */}
                        <Box
                            paddingInline="300"
                            paddingBlock="200"
                            background="bg-surface-secondary"
                            borderBlockEndWidth="025"
                            borderColor="border"
                        >
                            <InlineStack gap="300" blockAlign="center">
                                <Text as="span" variant="bodySm" tone="subdued">
                                    Active views:
                                </Text>
                                <Badge>Status: All Active</Badge>
                                <Badge>Channel: Shopify Online Store</Badge>
                                <Button
                                    variant="plain"
                                    onClick={() => console.log("Save view")}
                                >
                                    Save view
                                </Button>
                            </InlineStack>
                        </Box>

                        {/* Loading / empty / table */}
                        {loading ? (
                            <Box padding="1200">
                                <InlineStack align="center">
                                    <Spinner
                                        accessibilityLabel="Loading submissions"
                                        size="large"
                                    />
                                </InlineStack>
                            </Box>
                        ) : filteredSubmissions.length === 0 ? (
                            <Box padding="1200">
                                <BlockStack gap="200" inlineAlign="center">
                                    <Text as="h2" variant="headingMd">
                                        {isFiltered
                                            ? "No submissions found"
                                            : "No submissions yet"}
                                    </Text>
                                    <Text as="p" tone="subdued" alignment="center">
                                        {isFiltered
                                            ? "Try changing your search or tab."
                                            : "When customers submit your forms, their submissions will appear here."}
                                    </Text>
                                </BlockStack>
                            </Box>
                        ) : (
                            <IndexTable
                                resourceName={{
                                    singular: "submission",
                                    plural: "submissions",
                                }}
                                itemCount={filteredSubmissions.length}
                                selectedItemsCount={
                                    allResourcesSelected ? "All" : selectedResources.length
                                }
                                onSelectionChange={handleSelectionChange}
                                loading={bulkLoading}
                                promotedBulkActions={[
                                    {
                                        content: "Mark as read",
                                        onAction: () => handleBulkReadStatus(true),
                                    },
                                    {
                                        content: "Mark as unread",
                                        onAction: () => handleBulkReadStatus(false),
                                    },
                                ]}
                                bulkActions={[
                                    {
                                        content: "Export submissions(s)",
                                        onAction: handleExportSelected,
                                    },
                                    {
                                        content: "Delete submission(s)",
                                        destructive: true,
                                        onAction: () =>
                                            setDeleteIds([...selectedResources]),
                                    },
                                ]}
                                headings={HEADINGS}
                            >
                                {filteredSubmissions.map((submission, index) => (
                                    <SubmissionRow
                                        key={submission.id}
                                        submission={submission}
                                        position={index}
                                        selected={selectedResources.includes(submission.id)}
                                        menuOpen={activeActionId === submission.id}
                                        busy={actionLoadingId === submission.id}
                                        onOpen={() => openSubmission(submission)}
                                        onToggleMenu={() =>
                                            setActiveActionId((previous) =>
                                                previous === submission.id
                                                    ? null
                                                    : submission.id
                                            )
                                        }
                                        onCloseMenu={() => setActiveActionId(null)}
                                        onToggleRead={() => {
                                            setActiveActionId(null);
                                            setReadStatus(submission.id, !submission.isRead);
                                        }}
                                        onDelete={() => {
                                            setActiveActionId(null);
                                            setDeleteId(submission.id);
                                        }}
                                    />
                                ))}
                            </IndexTable>
                        )}

                        {/* Footer */}
                        <Box
                            padding="300"
                            borderBlockStartWidth="025"
                            borderColor="border"
                        >
                            <InlineStack align="space-between" blockAlign="center">
                                <Text as="span" variant="bodySm" tone="subdued">
                                    {filteredSubmissions.length === 0
                                        ? "0 submissions"
                                        : `1-${filteredSubmissions.length} of ${submissions.length} submissions`}
                                    {" • Page 1 of 1"}
                                </Text>
                                <InlineStack gap="100">
                                    <Button
                                        variant="tertiary"
                                        icon={ChevronLeftIcon}
                                        disabled
                                        accessibilityLabel="Previous page"
                                    />
                                    <Button
                                        variant="tertiary"
                                        icon={ChevronRightIcon}
                                        disabled
                                        accessibilityLabel="Next page"
                                    />
                                </InlineStack>
                            </InlineStack>
                        </Box>
                    </Card>

                    {/* Webhooks promo */}
                    <Card>
                        <InlineStack
                            align="space-between"
                            blockAlign="center"
                            gap="300"
                        >
                            <InlineStack gap="300" blockAlign="center" wrap={false}>
                                <Box
                                    background="bg-surface-secondary"
                                    padding="200"
                                    borderRadius="200"
                                >
                                    <Icon source={ChatIcon} />
                                </Box>
                                <BlockStack gap="050">
                                    <Text as="h3" variant="headingSm">
                                        Real-time Form Syncing &amp; Webhooks
                                    </Text>
                                    <Text as="p" variant="bodySm" tone="subdued">
                                        Push submissions instantly to Klaviyo, Google
                                        Sheets, or Slack whenever a customer hits submit.
                                    </Text>
                                </BlockStack>
                            </InlineStack>
                            <InlineStack gap="150">
                                <Button onClick={() => console.log("Learn more")}>
                                    Learn more
                                </Button>
                                <Button
                                    variant="primary"
                                    onClick={() => console.log("Configure Webhooks")}
                                >
                                    Configure Webhooks
                                </Button>
                            </InlineStack>
                        </InlineStack>
                    </Card>
                </BlockStack>
            </Box>

            <Modal
                open={deleteId !== null || deleteIds.length > 0}
                onClose={() => {
                    setDeleteId(null);
                    setDeleteIds([]);
                }}
                title={
                    deleteIds.length > 1
                        ? "Delete submissions?"
                        : "Delete submission?"
                }
                primaryAction={{
                    content: "Delete",
                    destructive: true,
                    loading:
                        (deleteId !== null && actionLoadingId === deleteId) ||
                        bulkLoading,
                    onAction: handleDelete,
                }}
                secondaryActions={[
                    {
                        content: "Cancel",
                        onAction: () => {
                            setDeleteId(null);
                            setDeleteIds([]);
                        },
                    },
                ]}
            >
                <Modal.Section>
                    <Text as="p">This cannot be undone.</Text>
                </Modal.Section>
            </Modal>
        </Page>
        <style>{`
            @keyframes submissions-search-expand {
                from {
                    opacity: 0;
                    transform: scaleX(0.15);
                }
                to {
                    opacity: 1;
                    transform: scaleX(1);
                }
            }
        `}</style>
        </div>
    );
}

// --------------------------------------------------
// Table row
// --------------------------------------------------

function SubmissionRow({
    submission,
    position,
    selected,
    menuOpen,
    busy,
    onOpen,
    onToggleMenu,
    onCloseMenu,
    onToggleRead,
    onDelete,
}) {
    const tags = getTags(submission);
    const identity = getIdentity(submission);
    const unread = submission.isRead === false;

    return (
        <IndexTable.Row
            id={submission.id}
            position={position}
            selected={selected}
            onClick={onOpen}
        >
            <IndexTable.Cell>
                <Text as="span" variant="bodySm">
                    {submission.formName || "Deleted form"}
                </Text>
            </IndexTable.Cell>

            <IndexTable.Cell>
                <InlineStack gap="150" blockAlign="center" wrap={false}>
                    {/* Unread dot */}
                    <Box
                        width="8px"
                        minHeight="8px"
                        borderRadius="full"
                        background={unread ? "bg-fill-emphasis" : "bg-fill-transparent"}
                    />
                    <Text
                        as="span"
                        variant="bodySm"
                        fontWeight={unread ? "semibold" : "regular"}
                    >
                        {formatAnswer(identity.email)}
                    </Text>
                </InlineStack>
            </IndexTable.Cell>

            <IndexTable.Cell>
                <Text as="span" variant="bodySm">
                    {formatAnswer(identity.firstName)}
                </Text>
            </IndexTable.Cell>

            <IndexTable.Cell>
                <Text as="span" variant="bodySm">
                    {formatAnswer(identity.lastName)}
                </Text>
            </IndexTable.Cell>

            <IndexTable.Cell>
                <InlineStack gap="100" wrap={false} blockAlign="center">
                    {tags.length > 0 ? (
                        tags
                            .slice(0, 2)
                            .map((tag, index) => (
                                <TagBadge key={`${tag}-${index}`} tag={tag} />
                            ))
                    ) : (
                        <TagBadge tag={submission.formTitle || "Form submission"} />
                    )}
                    {tags.length > 2 && (
                        <Badge tone="info">{`+${tags.length - 2}`}</Badge>
                    )}
                </InlineStack>
            </IndexTable.Cell>

            <IndexTable.Cell>
                <Text as="span" variant="bodySm" tone="subdued">
                    {formatDate(submission.createdAt)}
                </Text>
            </IndexTable.Cell>

            <IndexTable.Cell>
                {/* Plain wrapper (no styling): stops the row click */}
                <div onClick={(event) => event.stopPropagation()}>
                    <InlineStack gap="100" wrap={false} blockAlign="center">
                        <Button
                            icon={ViewIcon}
                            accessibilityLabel="View submission"
                            onClick={onOpen}
                        />
                        <Popover
                            active={menuOpen}
                            preferredAlignment="right"
                            onClose={onCloseMenu}
                            activator={
                                <Button
                                    icon={MenuHorizontalIcon}
                                    accessibilityLabel="More actions"
                                    loading={busy}
                                    onClick={onToggleMenu}
                                />
                            }
                        >
                            <ActionList
                                actionRole="menuitem"
                                items={[
                                    {
                                        content: unread ? "Mark as read" : "Mark as unread",
                                        onAction: onToggleRead,
                                    },
                                    {
                                        content: "Delete submission",
                                        destructive: true,
                                        onAction: onDelete,
                                    },
                                ]}
                            />
                        </Popover>
                    </InlineStack>
                </div>
            </IndexTable.Cell>
        </IndexTable.Row>
    );
}

function TagBadge({ tag }) {
    const lower = String(tag).toLowerCase();

    if (lower.includes("wholesale")) {
        return (
            <Badge tone="success" icon={StoreIcon}>
                {tag}
            </Badge>
        );
    }

    if (lower.includes("registration")) {
        return (
            <Badge tone="info" icon={PersonIcon}>
                {tag}
            </Badge>
        );
    }

    return <Badge>{tag}</Badge>;
}

// --------------------------------------------------
// Stat card
// --------------------------------------------------

function StatCard({
    label,
    icon,
    iconTone,
    value,
    valueTone,
    meta,
    progress,
    barTone,
}) {
    return (
        <Card padding="300">
            <BlockStack gap="200">
                <InlineStack align="space-between" blockAlign="center" wrap={false}>
                    <Text as="span" variant="bodySm" tone="subdued">
                        {label}
                    </Text>
                    <Box>
                        <Icon source={icon} tone={iconTone} />
                    </Box>
                </InlineStack>

                <InlineStack align="space-between" blockAlign="end" wrap={false}>
                    <Text as="span" variant="headingXl" tone={valueTone}>
                        {value}
                    </Text>
                    {meta}
                </InlineStack>

                <ProgressBar progress={progress} size="small" tone={barTone} />
            </BlockStack>
        </Card>
    );
}