
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import {
    Page,
    Card,
    IndexTable,
    Text,
    TextField,
    Button,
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
    FilterIcon,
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
import "../styles/Submissions.css";

// --------------------------------------------------
// Constants
// --------------------------------------------------

const ANSWER_SLOTS = [0, 1, 2];

const TABS = [
    { id: "all", content: "All" },
    { id: "unread", content: "Unread" },
    { id: "wholesale", content: "Wholesale" },
    { id: "vip", content: "VIP Leads" },
    { id: "spam", content: "Spam / Trash" },
];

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
    const [selectedTab, setSelectedTab] = useState("all");

    // show the loading api result loading 
    const [activeActionId, setActiveActionId] = useState(null);
    // show the loading api result loading 
    const [actionLoadingId, setActionLoadingId] = useState(null);


    const handleToggleReadStatus = async (submissionId, currentIsRead) => {
        try {
            setActionLoadingId(submissionId);
            setError("");

            const newIsRead = !currentIsRead;

            const response = await fetch(
                `/app/api/submissions/${submissionId}/read-status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        isRead: !currentIsRead,
                    }),
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to update read status"
                );
            }

            setSubmissions((previous) =>
                previous.map((submission) =>
                    submission.id === submissionId
                        ? {
                            ...submission,
                            isRead: result.submission.isRead,
                        }
                        : submission
                )
            );

            setActiveActionId(null);
        } catch (err) {
            console.error("Toggle read status error:", err);
            setError(err.message || "Failed to update submission");
        } finally {
            setActionLoadingId(null);
        }
    };


    const handleOpenSubmission = async (submission) => {
        // Only mark unread submissions as read.
        if (submission.isRead === false) {
            try {
                setActionLoadingId(submission.id);

                const response = await fetch(
                    `/app/api/submissions/${submission.id}/read-status`,
                    {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            isRead: true,
                        }),
                    }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Failed to mark submission as read"
                    );
                }

                // Update frontend state immediately.
                setSubmissions((previous) =>
                    previous.map((item) =>
                        item.id === submission.id
                            ? {
                                ...item,
                                isRead: true,
                            }
                            : item
                    )
                );
            } catch (err) {
                console.error("Mark submission as read error:", err);
                setError(err.message || "Failed to update read status");
            } finally {
                setActionLoadingId(null);
            }
        }

        // Open full submission details.
        navigate(`/app/submissions/${submission.id}`);
    };


    const handleDeleteSubmission = async (submissionId) => {
        try {
            setActionLoadingId(submissionId);
            setError("");

            const response = await fetch(
                `/app/api/submissions/delete/${submissionId}`,
                {
                    method: "DELETE",
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to delete submission"
                );
            }

            setSubmissions((previous) =>
                previous.filter(
                    (submission) => submission.id !== submissionId
                )
            );

            setActiveActionId(null);
        } catch (err) {
            console.error("Delete submission error:", err);
            setError(err.message || "Failed to delete submission");
        } finally {
            setActionLoadingId(null);
        }
    };


    // --------------------------------------------------
    // Fetch submissions
    // --------------------------------------------------

    const fetchSubmissions = useCallback(async (sortOrder) => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                `/app/api/submissions?order=${sortOrder}&page=1&limit=100`
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to load submissions"
                );
            }

            setSubmissions(result.submissions || []);
        } catch (err) {
            console.error("Submissions loading error:", err);
            setError(err.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSubmissions(order);
    }, [order, fetchSubmissions]);

    // --------------------------------------------------
    // Sorting
    // --------------------------------------------------

    const handleSortToggle = () => {
        setOrder((previous) =>
            previous === "newest" ? "oldest" : "newest"
        );
    };


    //handle
    const unreadCount = useMemo(() => {
        return submissions.filter(
            (submission) => submission.isRead === false
        ).length;
    }, [submissions]);

    // --------------------------------------------------
    // Format answer values
    // --------------------------------------------------

    const formatAnswer = (value) => {
        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {
            return "—";
        }

        if (Array.isArray(value)) {
            return value.map(formatAnswer).join(", ");
        }

        if (typeof value === "object") {
            // Phone field
            if (value.number !== undefined) {
                return `${value.dialCode || ""} ${value.number}`.trim();
            }

            // Signature field
            if (value.type === "drawn") {
                return "Signature";
            }

            // Remove confirmation fields
            const visibleEntries = Object.entries(value).filter(([key]) => {
                return !/\b(?:confirm|confirmation)\s*(?:email|password)\b|\b(?:email|password)\s*(?:confirm|confirmation)\b/i.test(
                    key.replace(/[_-]/g, " ")
                );
            });

            if (visibleEntries.length > 0) {
                return (
                    visibleEntries
                        .map(([, item]) => formatAnswer(item))
                        .filter((item) => item !== "—")
                        .join(", ") || "—"
                );
            }

            return "—";
        }

        return String(value);
    };

    // --------------------------------------------------
    // Format date
    // --------------------------------------------------

    const formatDate = (date) => {
        if (!date) return "—";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "—";
        }

        const day = parsedDate.getDate();

        const month = parsedDate.toLocaleString("en-US", {
            month: "short",
        });

        const hh = String(parsedDate.getHours()).padStart(2, "0");
        const mm = String(parsedDate.getMinutes()).padStart(2, "0");

        return `${month} ${day} ${hh}:${mm}`;
    };

    // --------------------------------------------------
    // Get submission tags
    // --------------------------------------------------

    const getTags = (submission) => [
        ...(submission.tags?.fixed || []),
        ...(submission.tags?.answerBased || []),
    ];

    // --------------------------------------------------
    // Format hour in AM / PM
    // --------------------------------------------------

    const formatHour = (hour) => {
        const period = hour >= 12 ? "PM" : "AM";
        const formattedHour = hour % 12 || 12;

        return `${formattedHour}:00 ${period}`;
    };

    // --------------------------------------------------
    // Statistics
    // --------------------------------------------------

    const stats = useMemo(() => {
        const now = new Date();

        const startOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        ).getTime();

        const DAY = 24 * 60 * 60 * 1000;

        let today = 0;
        let thisWeek = 0;
        let lastWeek = 0;

        const hourBuckets = new Array(24).fill(0);

        submissions.forEach((submission) => {
            const time = new Date(submission.createdAt).getTime();

            if (Number.isNaN(time)) return;

            if (time >= startOfToday) {
                today++;

                hourBuckets[new Date(time).getHours()]++;
            }

            const age = now.getTime() - time;

            if (age >= 0 && age < 7 * DAY) {
                thisWeek++;
            } else if (age >= 7 * DAY && age < 14 * DAY) {
                lastWeek++;
            }
        });

        const maxHourCount = Math.max(...hourBuckets);

        const peakHour =
            maxHourCount > 0
                ? hourBuckets.indexOf(maxHourCount)
                : null;

        const peakLabel =
            peakHour === null
                ? "no activity yet"
                : `Peak ${formatHour(peakHour)} - ${formatHour(
                    (peakHour + 1) % 24
                )}`;

        let trendLabel = "—";
        let trendUp = false;

        if (lastWeek > 0) {
            const change = Math.round(
                ((thisWeek - lastWeek) / lastWeek) * 100
            );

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
            todayProgress:
                total > 0
                    ? Math.round((today / total) * 100)
                    : 0,
        };
    }, [submissions]);

    // --------------------------------------------------
    // Search submissions
    // --------------------------------------------------

    const filteredSubmissions = useMemo(() => {
        let result = [...submissions];

        // Unread tab
        if (selectedTab === "unread") {
            result = result.filter(
                (submission) => submission.isRead === false
            );
        }

        // Search
        const search = searchValue.trim().toLowerCase();

        if (search) {
            result = result.filter((submission) => {
                const searchableValues = [
                    submission.id,
                    submission.formTitle,

                    ...(submission.previewAnswers || []).flatMap((answer) => [
                        answer.label,
                        formatAnswer(answer.value),
                    ]),

                    ...getTags(submission),
                ];

                return searchableValues.some((value) =>
                    String(value ?? "").toLowerCase().includes(search)
                );
            });
        }

        return result;
    }, [submissions, searchValue, selectedTab]);

    // --------------------------------------------------
    // Row selection
    // --------------------------------------------------

    const {
        selectedResources,
        allResourcesSelected,
        handleSelectionChange,
    } = useIndexResourceState(filteredSubmissions, {
        resourceIDResolver: (submission) => submission.id,
    });

    // --------------------------------------------------
    // Table headings
    // --------------------------------------------------

    const headings = [
        { title: "ID" },
        { title: "Email" },
        { title: "First Name" },
        { title: "Last Name" },
        { title: "Tags / Form" },
        { title: "Date created" },
        { title: "Actions" },
    ];

    // --------------------------------------------------
    // Render tag
    // --------------------------------------------------

    const renderTag = (tag, key) => {
        const lower = String(tag).toLowerCase();

        if (lower.includes("wholesale")) {
            return (
                <span className="sub-badge-tag" key={key}>
                    <Badge tone="success" icon={StoreIcon}>
                        {tag}
                    </Badge>
                </span>
            );
        }

        if (lower.includes("registration")) {
            return (
                <span className="sub-badge-tag" key={key}>
                    <Badge tone="info" icon={PersonIcon}>
                        {tag}
                    </Badge>
                </span>
            );
        }

        return (
            <span className="sub-badge-default" key={key}>
                <Badge>{tag}</Badge>
            </span>
        );
    };

    // --------------------------------------------------
    // Table rows
    // --------------------------------------------------

    const rowMarkup = filteredSubmissions.map(
        (submission, index) => {
            const tags = getTags(submission);

            return (
                <IndexTable.Row
                    id={submission.id}
                    key={submission.id}
                    position={index}
                    selected={selectedResources.includes(submission.id)}
                    onClick={() =>
                        handleOpenSubmission(submission)

                    }
                >
                    {/* ID */}
                    <IndexTable.Cell>
                        <Text as="span" variant="bodySm">
                            {submission.id}
                        </Text>
                    </IndexTable.Cell>

                    {/* Email, First Name, Last Name */}
                    {ANSWER_SLOTS.map((slot) => {
                        const answer = submission.previewAnswers?.[slot];

                        return (
                            <IndexTable.Cell key={slot}>
                                {slot === 0 ? (
                                    <InlineStack
                                        gap="150"
                                        blockAlign="center"
                                        wrap={false}
                                    >
                                        <span
                                            className="sub-dot"
                                            style={{
                                                background:
                                                    submission.isRead === false
                                                        ? "#2c6ecb"
                                                        : "transparent",
                                            }}
                                        />

                                        <Text as="span" variant="bodySm">
                                            {answer
                                                ? formatAnswer(answer.value)
                                                : "—"}
                                        </Text>
                                    </InlineStack>
                                ) : (
                                    <Text as="span" variant="bodySm">
                                        {answer
                                            ? formatAnswer(answer.value)
                                            : "—"}
                                    </Text>
                                )}
                            </IndexTable.Cell>
                        );
                    })}

                    {/* Tags / Form */}
                    <IndexTable.Cell>
                        <InlineStack
                            gap="100"
                            wrap={false}
                            blockAlign="center"
                        >
                            {tags.length > 0 ? (
                                <>
                                    {tags.slice(0, 2).map((tag, tagIndex) =>
                                        renderTag(
                                            tag,
                                            `${tag}-${tagIndex}`
                                        )
                                    )}

                                    {tags.length > 2 && (
                                        <Badge tone="info">
                                            +{tags.length - 2}
                                        </Badge>
                                    )}
                                </>
                            ) : (
                                renderTag(
                                    submission.formTitle || "Form submission",
                                    "form"
                                )
                            )}
                        </InlineStack>
                    </IndexTable.Cell>

                    {/* Date */}
                    <IndexTable.Cell>
                        <Text
                            as="span"
                            variant="bodySm"
                            tone="subdued"
                        >
                            {formatDate(submission.createdAt)}
                        </Text>
                    </IndexTable.Cell>

                    {/* Actions */}
                    <IndexTable.Cell>
                        <div
                            className="sub-actions"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <InlineStack gap="100" wrap={false} blockAlign="center">
                                <Button
                                    variant="tertiary"
                                    size="medium"
                                    icon={ViewIcon}
                                    accessibilityLabel="View submission"
                                    onClick={() => handleOpenSubmission(submission)}
                                />

                                <Popover
                                    active={activeActionId === submission.id}
                                    activator={
                                        <Button
                                            variant="tertiary"
                                            size="medium"
                                            icon={MenuHorizontalIcon}
                                            accessibilityLabel="More actions"
                                            disabled={actionLoadingId === submission.id}
                                            onClick={() =>
                                                setActiveActionId((previous) =>
                                                    previous === submission.id
                                                        ? null
                                                        : submission.id
                                                )
                                            }
                                        />
                                    }
                                    onClose={() => setActiveActionId(null)}
                                    preferredAlignment="right"
                                >
                                    <ActionList
                                        actionRole="menuitem"
                                        items={[
                                            {
                                                content: submission.isRead ? "Mark as unread" : "Mark as read",
                                                onAction: () =>
                                                    handleToggleReadStatus(submission.id, submission.isRead),
                                            },
                                            {
                                                content: "Delete submission",
                                                destructive: true,
                                                onAction: () =>
                                                    handleDeleteSubmission(submission.id),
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
    );

    // --------------------------------------------------
    // Render
    // --------------------------------------------------

    return (
        <div className="sub-root">
            <Page fullWidth>
                <div className="sub-content">
                    <BlockStack gap="400">

                        {/* Header */}

                        <InlineStack
                            align="space-between"
                            blockAlign="center"
                            wrap={false}
                            gap="300"
                            className="sub-header"
                        >
                            <InlineStack
                                gap="400"
                                blockAlign="center"
                                wrap={false}
                            >
                                <span className="sub-header-title">
                                    Submissions
                                </span>

                                <span className="sub-header-total">
                                    {stats.total} total
                                </span>

                                <span className="sub-header-live">
                                    Live sync active
                                </span>
                            </InlineStack>

                            <InlineStack
                                gap="150"
                                wrap={false}
                                className="sub-header-actions"
                            >
                                <Button
                                    size="slim"
                                    icon={ExportIcon}
                                    onClick={() => console.log("Export")}
                                >
                                    Export
                                </Button>

                                <Button
                                    size="slim"
                                    icon={RefreshIcon}
                                    onClick={() => console.log("Sync to Sheets")}
                                >
                                    Sync to Sheets
                                </Button>

                                <Button
                                    size="slim"
                                    variant="primary"
                                    icon={PlusIcon}
                                    onClick={() => console.log("Manual entry")}
                                >
                                    Manual entry
                                </Button>
                            </InlineStack>
                        </InlineStack>

                        {/* Error */}

                        {error && (
                            <Banner
                                tone="critical"
                                onDismiss={() => setError("")}
                            >
                                <p>{error}</p>
                            </Banner>
                        )}

                        {/* Statistics */}

                        <div className="sub-stat">
                            <InlineGrid
                                columns={{
                                    xs: 1,
                                    sm: 2,
                                    md: 4,
                                }}
                                gap="200"
                            >
                                <StatCard
                                    label="Total captured"
                                    icon={OrderIcon}
                                    iconColor="#777777"
                                    value={stats.total}
                                    valueColor="#303030"
                                    meta={stats.trendLabel}
                                    metaGreen={stats.trendUp}
                                    metaIcon={
                                        stats.trendUp ? ArrowUpIcon : null
                                    }
                                    progress={stats.totalProgress}
                                    barColor="#008060"
                                />

                                <StatCard
                                    label="Received today"
                                    icon={ClockIcon}
                                    iconColor="#2c6ecb"
                                    value={stats.today}
                                    valueColor="#303030"
                                    meta={stats.peakLabel}
                                    progress={stats.todayProgress}
                                    barColor="#2c6ecb"
                                />

                                {/* Review Card */}
                                <StatCard
                                    label="Needs review"
                                    icon={FlagIcon}
                                    iconColor="#e8730c"
                                    value={unreadCount}
                                    valueColor="#e8730c"
                                    metaNode={
                                        <span className="sub-pill">
                                            {unreadCount} unread
                                        </span>
                                    }
                                    progress={
                                        stats.total > 0
                                            ? Math.round((unreadCount / stats.total) * 100)
                                            : 0
                                    }
                                    barColor="#e8730c"
                                />

                                {/* Dummy data for now */}
                                <StatCard
                                    label="Shopify customer sync"
                                    icon={ShieldCheckMarkIcon}
                                    iconColor="#008060"
                                    value="100%"
                                    valueColor="#008060"
                                    meta="48 of 48 mapped"
                                    metaGreen
                                    progress={100}
                                    barColor="#008060"
                                />
                            </InlineGrid>
                        </div>

                        {/* Main table card */}

                        <div className="sub-main-card">
                            <Card padding="0">
                                <BlockStack gap="0">

                                    {/* Tabs + Search + Sort */}

                                    <div className="sub-toolbar">
                                        <div className="sub-toolbar-inner">

                                            <div className="sub-tabs">
                                                {TABS.map((tab) => (
                                                    <button
                                                        type="button"
                                                        key={tab.id}
                                                        className="sub-tab"
                                                        role="tab"
                                                        aria-selected={selectedTab === tab.id}
                                                        onClick={() => setSelectedTab(tab.id)}
                                                    >
                                                        {tab.id === "unread"
                                                            ? `Unread (${unreadCount})`
                                                            : tab.content}

                                                        {tab.id === "all" && (
                                                            <Icon source={SortIcon} tone="subdued" />
                                                        )}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="sub-search-group">
                                                <div className="sub-search">
                                                    <TextField
                                                        label="Search submissions"
                                                        labelHidden
                                                        placeholder="Search and filter"
                                                        value={searchValue}
                                                        onChange={setSearchValue}
                                                        prefix={
                                                            <Icon
                                                                source={SearchIcon}
                                                            />
                                                        }
                                                        suffix={
                                                            <Icon
                                                                source={FilterIcon}
                                                            />
                                                        }
                                                        clearButton
                                                        onClearButtonClick={() =>
                                                            setSearchValue("")
                                                        }
                                                        autoComplete="off"
                                                    />
                                                </div>

                                                <div className="sub-sort-button">
                                                    <Button
                                                        icon={SortIcon}
                                                        onClick={handleSortToggle}
                                                        accessibilityLabel={
                                                            order === "newest"
                                                                ? "Newest first. Switch to oldest first"
                                                                : "Oldest first. Switch to newest first"
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Active views */}

                                    <div className="sub-views">
                                        <InlineStack
                                            gap="300"
                                            blockAlign="center"
                                            wrap="wrap"
                                        >
                                            <span className="sub-muted">Active views:</span>

                                            <span className="sub-view-filter">
                                                Status: All Active
                                            </span>

                                            <span className="sub-view-filter">
                                                Channel: Shopify Online Store
                                            </span>

                                            <Button
                                                variant="plain"
                                                onClick={() => console.log("Save view")}
                                            >
                                                Save view
                                            </Button>
                                        </InlineStack>
                                    </div>

                                    {/* Loading / Empty / Table */}

                                    {loading ? (
                                        <div
                                            style={{
                                                padding: "48px",
                                                textAlign: "center",
                                            }}
                                        >
                                            <Spinner
                                                accessibilityLabel="Loading submissions"
                                                size="large"
                                            />
                                        </div>
                                    ) : filteredSubmissions.length === 0 ? (
                                        <div
                                            style={{
                                                padding: "48px 24px",
                                                textAlign: "center",
                                            }}
                                        >
                                            <BlockStack
                                                gap="200"
                                                align="center"
                                            >
                                                <Text
                                                    as="h2"
                                                    variant="headingMd"
                                                >
                                                    {searchValue
                                                        ? "No submissions found"
                                                        : "No submissions yet"}
                                                </Text>

                                                <Text
                                                    as="p"
                                                    tone="subdued"
                                                >
                                                    {searchValue
                                                        ? "Try changing your search."
                                                        : "When customers submit your forms, their submissions will appear here."}
                                                </Text>
                                            </BlockStack>
                                        </div>
                                    ) : (
                                        <div className="sub-table">
                                            <IndexTable
                                                resourceName={{
                                                    singular: "submission",
                                                    plural: "submissions",
                                                }}
                                                itemCount={
                                                    filteredSubmissions.length
                                                }
                                                selectedItemsCount={
                                                    allResourcesSelected
                                                        ? "All"
                                                        : selectedResources.length
                                                }
                                                onSelectionChange={
                                                    handleSelectionChange
                                                }
                                                headings={headings}
                                            >
                                                {rowMarkup}
                                            </IndexTable>
                                        </div>
                                    )}

                                    {/* Table footer */}

                                    <div className="sub-table-footer">
                                        <InlineStack
                                            align="space-between"
                                            blockAlign="center"
                                        >
                                            <InlineStack
                                                gap="200"
                                                blockAlign="center"
                                            >
                                                <span className="sub-footer-count">
                                                    {filteredSubmissions.length === 0
                                                        ? "0 submissions"
                                                        : `1-${filteredSubmissions.length} of ${submissions.length} submissions`}
                                                </span>

                                                <span className="sub-footer-page">
                                                    • Page 1 of 1
                                                </span>
                                            </InlineStack>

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
                                    </div>
                                </BlockStack>
                            </Card>
                        </div>

                        {/* Webhooks promo */}

                        <Card>
                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                                gap="300"
                                wrap={false}
                                className="sub-promo"
                            >
                                <InlineStack
                                    gap="300"
                                    blockAlign="center"
                                    wrap={false}
                                >
                                    <div className="sub-promo-ico">
                                        <Icon source={ChatIcon} />
                                    </div>

                                    <BlockStack gap="050">
                                        <span className="sub-promo-title">
                                            Real-time Form Syncing &amp; Webhooks
                                        </span>

                                        <span className="sub-promo-description">
                                            Push submissions instantly to Klaviyo,
                                            Google Sheets, or Slack whenever a
                                            customer hits submit.
                                        </span>
                                    </BlockStack>
                                </InlineStack>

                                <InlineStack
                                    gap="150"
                                    wrap={false}
                                    className="sub-promo-actions"
                                >
                                    <Button
                                        onClick={() =>
                                            console.log("Learn more")
                                        }
                                    >
                                        Learn more
                                    </Button>

                                    <Button
                                        variant="primary"
                                        onClick={() =>
                                            console.log("Configure Webhooks")
                                        }
                                    >
                                        Configure Webhooks
                                    </Button>
                                </InlineStack>
                            </InlineStack>
                        </Card>

                    </BlockStack>
                </div>
            </Page>
        </div>
    );
}

// --------------------------------------------------
// Stat Card Component
// --------------------------------------------------

function StatCard({
    label,
    icon,
    iconColor,
    value,
    valueColor,
    meta,
    metaGreen,
    metaIcon,
    metaNode,
    progress,
    barColor,
}) {
    return (
        <Card padding="300">
            <BlockStack gap="200">

                {/* Label + Icon */}

                <InlineStack
                    align="space-between"
                    blockAlign="center"
                    wrap={false}
                >
                    <span className="sub-label">
                        {label}
                    </span>

                    <span
                        className="sub-ico"
                        style={{
                            color: iconColor,
                            display: "inline-flex",
                        }}
                    >
                        <Icon source={icon} tone="inherit" />
                    </span>
                </InlineStack>

                {/* Value + Meta */}

                <InlineStack
                    align="space-between"
                    blockAlign="end"
                    wrap={false}
                >
                    <span
                        className="sub-value"
                        style={{
                            color: valueColor,
                        }}
                    >
                        {value}
                    </span>

                    {metaNode || (
                        <InlineStack
                            gap="050"
                            blockAlign="center"
                            wrap={false}
                        >
                            {metaIcon && (
                                <span
                                    className="sub-mini"
                                    style={{
                                        color: "#008060",
                                        display: "inline-flex",
                                    }}
                                >
                                    <Icon
                                        source={metaIcon}
                                        tone="inherit"
                                    />
                                </span>
                            )}

                            <span
                                className={`sub-meta ${metaGreen ? "sub-meta-green" : ""
                                    }`}
                            >
                                {meta}
                            </span>
                        </InlineStack>
                    )}
                </InlineStack>

                {/* Progress */}

                <div
                    className="sub-bar"
                    style={{
                        "--bar": barColor,
                    }}
                >
                    <ProgressBar
                        progress={progress}
                        size="small"
                    />
                </div>

            </BlockStack>
        </Card>
    );
}
