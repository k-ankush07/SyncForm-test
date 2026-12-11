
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
    BlockStack,
    Badge,
    Spinner,
    Banner,
    useIndexResourceState,
} from "@shopify/polaris";

import {
    SortIcon,
    SearchIcon,
} from "@shopify/polaris-icons";
import { useNavigate } from "react-router";

const ANSWER_SLOTS = [0, 1, 2];

export default function Submissions() {
    const navigate = useNavigate();
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [searchValue, setSearchValue] = useState("");
    const [order, setOrder] = useState("newest");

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

    // Fetch on page load and whenever sorting changes.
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

            // Handle structured values like email and confirm email
            const visibleEntries = Object.entries(value).filter(([key]) => {
                return !/\b(?:confirm|confirmation)\s*(?:email|password)\b|\b(?:email|password)\s*(?:confirm|confirmation)\b/i.test(
                    key.replace(/[_-]/g, " ")
                );
            });

            if (visibleEntries.length > 0) {
                return visibleEntries
                    .map(([, item]) => formatAnswer(item))
                    .filter((item) => item !== "—")
                    .join(", ") || "—";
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

        return new Intl.DateTimeFormat("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        }).format(parsedDate);
    };

    // --------------------------------------------------
    // Get submission tags
    // --------------------------------------------------

    const getTags = (submission) => [
        ...(submission.tags?.fixed || []),
        ...(submission.tags?.answerBased || []),
    ];

    // --------------------------------------------------
    // Search submissions
    // --------------------------------------------------

    const filteredSubmissions = useMemo(() => {
        const search = searchValue.trim().toLowerCase();

        if (!search) {
            return submissions;
        }

        return submissions.filter((submission) => {
            const searchableValues = [
                submission.id,
                submission.formTitle,

                // Search through the first three displayed answers.
                ...(submission.previewAnswers || []).flatMap((answer) => [
                    answer.label,
                    formatAnswer(answer.value),
                ]),

                // Search through tags.
                ...getTags(submission),
            ];

            return searchableValues.some((value) =>
                String(value ?? "").toLowerCase().includes(search)
            );
        });
    }, [submissions, searchValue]);

    // --------------------------------------------------
    // Polaris row selection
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
        { title: "Submission ID" },
        { title: "Answer 1" },
        { title: "Answer 2" },
        { title: "Answer 3" },
        { title: "Tags" },
        { title: "Date created" },
    ];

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
                        navigate(`/app/submissions/${submission.id}`)
                    }
                >
                    {/* Submission ID */}
                    <IndexTable.Cell>
                        <BlockStack gap="100">
                            <Text
                                as="span"
                                variant="bodyMd"
                                fontWeight="medium"
                            >
                                #{submission.id}
                            </Text>

                            <Text
                                as="span"
                                variant="bodySm"
                                tone="subdued"
                            >
                                {submission.formTitle || "Form submission"}
                            </Text>
                        </BlockStack>
                    </IndexTable.Cell>

                    {/* First three submitted answers */}
                    {ANSWER_SLOTS.map((slot) => {
                        const answer = submission.previewAnswers?.[slot];

                        return (
                            <IndexTable.Cell key={slot}>
                                {answer ? (
                                    <BlockStack gap="100">
                                        <Text
                                            as="span"
                                            variant="bodySm"
                                            tone="subdued"
                                        >
                                            {answer.label || "Answer"}
                                        </Text>

                                        <Text
                                            as="span"
                                            variant="bodyMd"
                                        >
                                            {formatAnswer(answer.value)}
                                        </Text>
                                    </BlockStack>
                                ) : (
                                    <Text as="span" tone="subdued">
                                        —
                                    </Text>
                                )}
                            </IndexTable.Cell>
                        );
                    })}

                    {/* Tags */}
                    <IndexTable.Cell>
                        <InlineStack gap="100" wrap={false} blockAlign="center">
                            {tags.length > 0 ? (
                                <>
                                    {tags.slice(0, 2).map((tag, tagIndex) => (
                                        <Badge key={`${tag}-${tagIndex}`}>
                                            {tag}
                                        </Badge>
                                    ))}

                                    {tags.length > 2 && (
                                        <Badge tone="info">
                                            +{tags.length - 2}
                                        </Badge>
                                    )}
                                </>
                            ) : (
                                <Text as="span" tone="subdued">
                                    —
                                </Text>
                            )}
                        </InlineStack>
                    </IndexTable.Cell>

                    {/* Date created */}
                    <IndexTable.Cell>
                        <Text as="span" variant="bodyMd">
                            {formatDate(submission.createdAt)}
                        </Text>
                    </IndexTable.Cell>
                </IndexTable.Row>
            );
        }
    );
    // --------------------------------------------------
    // Render
    // --------------------------------------------------
    return (
        <Page title="Submissions">
            <BlockStack gap="400">
                {error && (
                    <Banner
                        tone="critical"
                        onDismiss={() => setError("")}
                    >
                        <p>{error}</p>
                    </Banner>
                )}

                <Card padding="0">
                    <BlockStack gap="0">
                        {/* Toolbar */}
                        <BoxToolbar
                            searchValue={searchValue}
                            setSearchValue={setSearchValue}
                            order={order}
                            onSortToggle={handleSortToggle}
                        />

                        {/* Loading */}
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
                            <IndexTable
                                resourceName={{
                                    singular: "submission",
                                    plural: "submissions",
                                }}
                                itemCount={filteredSubmissions.length}
                                selectedItemsCount={
                                    allResourcesSelected
                                        ? "All"
                                        : selectedResources.length
                                }
                                onSelectionChange={handleSelectionChange}
                                headings={headings}
                            >
                                {rowMarkup}
                            </IndexTable>
                        )}
                    </BlockStack>
                </Card>

                {/* Footer information */}
                <Text
                    as="p"
                    tone="subdued"
                    variant="bodySm"
                >
                    Showing {filteredSubmissions.length} of{" "}
                    {submissions.length} loaded submissions
                    {" · "}
                    {order === "newest"
                        ? "Newest first"
                        : "Oldest first"}
                </Text>
            </BlockStack>
        </Page>
    );
}

// --------------------------------------------------
// Toolbar component
// --------------------------------------------------

function BoxToolbar({
    searchValue,
    setSearchValue,
    order,
    onSortToggle,
}) {
    return (
        <div
            style={{
                padding: "16px",
                borderBottom: "1px solid #E3E3E3",
            }}
        >
            <InlineStack
                align="space-between"
                blockAlign="center"
                gap="300"
            >
                <div style={{ width: "320px", maxWidth: "100%" }}>
                    <TextField
                        label="Search submissions"
                        labelHidden
                        placeholder="Search submissions..."
                        value={searchValue}
                        onChange={setSearchValue}
                        prefix={<SearchIcon />}
                        clearButton
                        onClearButtonClick={() => setSearchValue("")}
                        autoComplete="off"
                    />
                </div>

                <Button
                    icon={SortIcon}
                    onClick={onSortToggle}
                    accessibilityLabel={
                        order === "newest"
                            ? "Newest first. Switch to oldest first"
                            : "Oldest first. Switch to newest first"
                    }
                >
                    {order === "newest"
                        ? "Newest first"
                        : "Oldest first"}
                </Button>
            </InlineStack>
        </div>
    );
}
