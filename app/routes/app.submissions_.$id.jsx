
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";

import {
  Page,
  Card,
  BlockStack,
  InlineStack,
  Text,
  Spinner,
  Banner,
  Divider,
  Layout,
  Button,
  Badge,
  TextField,
  Avatar,
} from "@shopify/polaris";

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const formatDate = (date) => {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatObjectKey = (key) => {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]/g, " ")
    .replace(/^./, (char) => char.toUpperCase());
};

// Identify confirmation fields
const isConfirmationField = (label = "") => {
  return /\b(?:confirm|confirmation)\s*(?:email|password)\b|\b(?:email|password)\s*(?:confirm|confirmation)\b/i.test(
    label
  );
};

// Format submitted answer values
const formatAnswerValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  // Arrays, such as checkbox answers
  if (Array.isArray(value)) {
    return value.map(formatAnswerValue).join(", ");
  }

  if (typeof value === "object") {
    // Phone answer
    if (value.number !== undefined) {
      return `${value.dialCode || ""} ${value.number}`.trim();
    }

    // Signature answer
    if (value.type === "drawn") {
      return "Signature provided";
    }

    // Multiple values, such as email and confirm email
    const visibleEntries = Object.entries(value).filter(([key]) => {
      return !isConfirmationField(key.replace(/[_-]/g, " "));
    });

    return (
      visibleEntries
        .map(([key, item]) => {
          return `${formatObjectKey(key)}: ${formatAnswerValue(item)}`;
        })
        .join("\n") || "—"
    );
  }

  return String(value);
};

// --------------------------------------------------
// Main component
// --------------------------------------------------

export default function SubmissionDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [comment, setComment] = useState("");

  // --------------------------------------------------
  // Fetch submission
  // --------------------------------------------------

  useEffect(() => {
    const fetchSubmission = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/app/api/submissions/${id}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to fetch submission"
          );
        }

        setSubmission(result.submission);
      } catch (error) {
        console.error("Submission fetch error:", error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchSubmission();
    }
  }, [id]);

  // --------------------------------------------------
  // More actions (console only for now)
  // --------------------------------------------------

  const handleMarkAsUnread = () => {
    console.log("Mark as unread clicked");
  };

  const handleDeleteSubmission = () => {
    console.log("Delete submission clicked");
  };

  // --------------------------------------------------
  // Loading state
  // --------------------------------------------------

  if (loading) {
    return (
      <Page title="Submission details">
        <Card>
          <BlockStack align="center" gap="300">
            <Spinner accessibilityLabel="Loading submission" />
            <Text>Loading submission...</Text>
          </BlockStack>
        </Card>
      </Page>
    );
  }

  // --------------------------------------------------
  // Error state
  // --------------------------------------------------

  if (error) {
    return (
      <Page title="Submission details">
        <Banner tone="critical">
          {error}
        </Banner>
      </Page>
    );
  }

  if (!submission) return null;

  // --------------------------------------------------
  // Filter confirmation fields
  // --------------------------------------------------

  const visibleAnswers = (submission.answers || []).filter(
    (answer) => !isConfirmationField(answer.label)
  );

  // --------------------------------------------------
  // Tags
  // --------------------------------------------------

  const allTags = [
    ...(submission.tags?.fixed || []),
    ...(submission.tags?.answerBased || []),
  ];

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <Page
      title={`#${submission.id}`}
      subtitle={`${formatDate(submission.createdAt)} from ${submission.formTitle}`}
      backAction={{
        content: "Submissions",
        onAction: () => navigate("/app/submissions"),
      }}
      actionGroups={[
        {
          title: "More actions",
          actions: [
            {
              content: "Mark as unread",
              onAction: handleMarkAsUnread,
            },
            {
              content: "Delete submission",
              destructive: true,
              onAction: handleDeleteSubmission,
            },
          ],
        },
      ]}
    >
      <Layout>
        {/* LEFT COLUMN */}
        <Layout.Section>
          <BlockStack gap="400">

            {/* Submission answers */}
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd">
                  Submission detail
                </Text>

                {visibleAnswers.length > 0 ? (
                  visibleAnswers.map((answer, index) => (
                    <React.Fragment key={answer.fieldId}>
                      <InlineStack
                        align="start"
                        blockAlign="start"
                        gap="400"
                        wrap={false}
                      >
                        <div
                          style={{
                            width: "35%",
                            minWidth: "110px",
                          }}
                        >
                          <Text fontWeight="semibold">
                            {answer.label}
                          </Text>
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <Text>
                            {formatAnswerValue(answer.value)}
                          </Text>
                        </div>
                      </InlineStack>

                      {index !== visibleAnswers.length - 1 && (
                        <Divider />
                      )}
                    </React.Fragment>
                  ))
                ) : (
                  <Text tone="subdued">
                    No answers found.
                  </Text>
                )}
              </BlockStack>
            </Card>

            {/* Timeline */}
            <BlockStack gap="200">
              <Text variant="headingMd">
                Timeline
              </Text>

              <Card padding="0">
                <BlockStack gap="0">
                  <BoxPlaceholder>
                    <InlineStack
                      align="start"
                      blockAlign="center"
                      gap="300"
                    >
                      <Avatar initials="Me" />

                      <div style={{ flex: 1 }}>
                        <TextField
                          label="Comment"
                          labelHidden
                          value={comment}
                          onChange={setComment}
                          placeholder="Leave a comment..."
                          autoComplete="off"
                          multiline={2}
                        />
                      </div>
                    </InlineStack>
                  </BoxPlaceholder>

                  <Divider />

                  <div style={{ padding: "16px" }}>
                    <BlockStack gap="200">
                      <Text tone="subdued" variant="bodySm">
                        Comments will be available soon.
                      </Text>

                      <InlineStack align="end">
                        <Button
                          disabled={!comment.trim()}
                          onClick={() => {
                            console.log("Post comment clicked");
                          }}
                        >
                          Post
                        </Button>
                      </InlineStack>
                    </BlockStack>
                  </div>
                </BlockStack>
              </Card>

              <Text
                tone="subdued"
                alignment="center"
                variant="bodySm"
              >
                Only you and other staff can see comments
              </Text>
            </BlockStack>

          </BlockStack>
        </Layout.Section>

        {/* RIGHT COLUMN */}
        <Layout.Section variant="oneThird">
          <BlockStack gap="400">

            {/* Information */}
            <Card>
              <BlockStack gap="300">
                <Text variant="headingMd">
                  Information
                </Text>

                <BlockStack gap="200">
                  <InlineStack gap="200" blockAlign="center">
                    <Text tone="subdued">Form –</Text>

                    <Text fontWeight="medium">
                      {submission.formTitle || "—"}
                    </Text>
                  </InlineStack>

                  <InlineStack gap="200" blockAlign="center">
                    <Text tone="subdued">Page –</Text>
                    <Text>—</Text>
                  </InlineStack>

                  <InlineStack gap="200" blockAlign="center">
                    <Text tone="subdued">IP –</Text>
                    <Text>—</Text>
                  </InlineStack>
                </BlockStack>
              </BlockStack>
            </Card>

            {/* Notes */}
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between">
                  <Text variant="headingMd">
                    Notes
                  </Text>

                  <Button
                    variant="plain"
                    onClick={() => console.log("Edit notes clicked")}
                  >
                    Edit
                  </Button>
                </InlineStack>

                <Text tone="subdued">
                  No notes about this submission
                </Text>
              </BlockStack>
            </Card>

            {/* Tags */}
            <Card>
              <BlockStack gap="300">
                <Text variant="headingMd">
                  Tags
                </Text>

                {allTags.length > 0 ? (
                  <InlineStack gap="200" wrap>
                    {allTags.map((tag, index) => (
                      <Badge key={`${tag}-${index}`}>
                        {tag}
                      </Badge>
                    ))}
                  </InlineStack>
                ) : (
                  <Text tone="subdued">
                    No tags
                  </Text>
                )}

                <Button
                  variant="plain"
                  onClick={() => console.log("Search tags clicked")}
                >
                  Add tags
                </Button>
              </BlockStack>
            </Card>

          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

// --------------------------------------------------
// Small wrapper for consistent padding
// --------------------------------------------------

function BoxPlaceholder({ children }) {
  return (
    <div style={{ padding: "16px" }}>
      {children}
    </div>
  );
}
