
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
  Icon,
  Popover,
  ActionList,
} from "@shopify/polaris";

import { EditIcon, SearchIcon } from "@shopify/polaris-icons";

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

const isConfirmationField = (label = "") => {
  const normalizedLabel = label
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ");

  return /\b(?:confirm|confirmation)\s*(?:email|password)\b|\b(?:email|password)\s*(?:confirm|confirmation)\b/i.test(
    normalizedLabel
  );
};

const formatAnswerValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (Array.isArray(value)) {
    return value.map(formatAnswerValue).join(", ");
  }

  if (typeof value === "object") {
    if (value.number !== undefined) {
      return `${value.dialCode || ""} ${value.number}`.trim();
    }

    if (value.type === "drawn") {
      return "Signature provided";
    }

    const visibleEntries = Object.entries(value).filter(([key]) => {
      return !isConfirmationField(key);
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

// Get initials from staff name
const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "S";

  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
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
  const [actionError, setActionError] = useState("");
  const [updatingReadStatus, setUpdatingReadStatus] = useState(false);

  // Comments
  const [comment, setComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  // Notes
  const [notes, setNotes] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  // Tags dropdown
  const [showTagDropdown, setShowTagDropdown] = useState(false);
  const [tagSearch, setTagSearch] = useState("");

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

        const data = result.submission;

        setSubmission(data);

        // Support both old string notes and new notes object
        setNotes(
          typeof data.notes === "string"
            ? data.notes
            : data.notes?.text || ""
        );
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
  // Common API update helper
  // --------------------------------------------------

  const updateSubmission = async (payload) => {
    setActionError("");

    const response = await fetch(`/app/api/submissions/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Failed to update submission"
      );
    }

    return result;
  };

  // --------------------------------------------------
  // Post comment
  // --------------------------------------------------

  const handlePostComment = async () => {
    const commentText = comment.trim();

    if (!commentText || postingComment) return;

    try {
      setPostingComment(true);
      setActionError("");

      const result = await updateSubmission({
        action: "addComment",
        comment: commentText,
      });

      if (result.submission) {
        setSubmission(result.submission);
      } else {
        // Fallback until the API returns the updated document
        setSubmission((previous) => ({
          ...previous,
          comments: [
            ...(previous.comments || []),
            {
              text: commentText,
              author: {
                name: "You",
              },
              createdAt: new Date().toISOString(),
            },
          ],
        }));
      }

      setComment("");
    } catch (error) {
      console.error("Post comment error:", error);
      setActionError(error.message);
    } finally {
      setPostingComment(false);
    }
  };

  // --------------------------------------------------
  // Save notes
  // --------------------------------------------------

  const handleSaveNotes = async () => {
    try {
      setSavingNotes(true);
      setActionError("");

      const result = await updateSubmission({
        action: "updateNotes",
        notes,
      });

      if (result.submission) {
        setSubmission(result.submission);

        const savedNotes = result.submission.notes;

        setNotes(
          typeof savedNotes === "string"
            ? savedNotes
            : savedNotes?.text || ""
        );
      } else {
        setSubmission((previous) => ({
          ...previous,
          notes,
        }));
      }

      setEditingNotes(false);
    } catch (error) {
      console.error("Save notes error:", error);
      setActionError(error.message);
    } finally {
      setSavingNotes(false);
    }
  };

  // --------------------------------------------------
  // Cancel notes editing
  // --------------------------------------------------

  const handleCancelNotes = () => {
    const savedNotes = submission.notes;

    setNotes(
      typeof savedNotes === "string"
        ? savedNotes
        : savedNotes?.text || ""
    );

    setEditingNotes(false);
  };

  // --------------------------------------------------
  // More actions
  // --------------------------------------------------

 
const handleToggleReadStatus = async () => {
  if (updatingReadStatus) return;

  try {
    setUpdatingReadStatus(true);
    setActionError("");

    const newIsRead = !submission.isRead;

    const response = await fetch(
      `/app/api/submissions/${id}/read-status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isRead: newIsRead,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Failed to update read status"
      );
    }

    setSubmission((previous) => ({
      ...previous,
      isRead: result.submission.isRead,
    }));

  } catch (error) {
    console.error("Update read status error:", error);
    setActionError(error.message);
  } finally {
    setUpdatingReadStatus(false);
  }
};


  // DELETE THE Form 

  const handleDeleteSubmission = async () => {
    try {
      const response = await fetch(`/app/api/submissions/delete/${id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete submission");
      }

      // Return to submissions list after successful deletion.
      navigate("/app/submissions");
    } catch (error) {
      console.error("Delete submission error:", error);
      setActionError(error.message);
    }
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
  // Filter answers
  // --------------------------------------------------

  const visibleAnswers = (submission.answers || []).filter(
    (answer) => !isConfirmationField(answer.label)
  );

  // --------------------------------------------------
  // Existing tags only
  // --------------------------------------------------

  const allTags = [
    ...new Set([
      ...(submission.tags?.fixed || []),
      ...(submission.tags?.answerBased || []),
    ]),
  ];

  const filteredTags = allTags.filter((tag) =>
    tag.toLowerCase().includes(tagSearch.trim().toLowerCase())
  );

  // --------------------------------------------------
  // Comments
  // --------------------------------------------------

  const comments = submission.comments || [];

  // --------------------------------------------------
  // Notes metadata
  // --------------------------------------------------

  const notesData =
    typeof submission.notes === "string"
      ? null
      : submission.notes;

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <Page
      title={`#${submission.formId || submission.id}`}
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
        content: submission.isRead
          ? "Mark as unread"
          : "Mark as read",
        onAction: handleToggleReadStatus,
        disabled: updatingReadStatus,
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

            {/* Timeline / Comments */}
            <BlockStack gap="200">
              <Text variant="headingMd">
                Timeline
              </Text>

              <Card padding="0">
                <BlockStack gap="0">

                  {/* Comment input */}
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
                    <BlockStack gap="300">

                      {/* Existing comments */}
                      {comments.length > 0 ? (
                        comments.map((item, index) => {
                          const author =
                            typeof item.author === "string"
                              ? item.author
                              : item.author?.name || "Staff member";

                          return (
                            <React.Fragment key={item._id || index}>
                              <InlineStack
                                align="start"
                                blockAlign="start"
                                gap="300"
                              >
                                <Avatar
                                  initials={getInitials(author)}
                                />

                                <div style={{ flex: 1 }}>
                                  <BlockStack gap="100">
                                    <InlineStack
                                      align="space-between"
                                      blockAlign="center"
                                    >
                                      <Text fontWeight="semibold">
                                        {author}
                                      </Text>

                                      <Text
                                        variant="bodySm"
                                        tone="subdued"
                                      >
                                        {formatDate(item.createdAt)}
                                      </Text>
                                    </InlineStack>

                                    <Text>
                                      {item.text}
                                    </Text>
                                  </BlockStack>
                                </div>
                              </InlineStack>

                              {index !== comments.length - 1 && (
                                <Divider />
                              )}
                            </React.Fragment>
                          );
                        })
                      ) : (
                        <Text tone="subdued" variant="bodySm">
                          No comments yet.
                        </Text>
                      )}

                      <InlineStack align="end">
                        <Button
                          variant="primary"
                          loading={postingComment}
                          disabled={!comment.trim() || postingComment}
                          onClick={handlePostComment}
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

                    {submission.formDeleted ? (
                      <Text fontWeight="medium" tone="subdued">
                        Form deleted
                      </Text>
                    ) : submission.formId ? (
                      <Button
                        variant="plain"
                        onClick={() =>
                          navigate(
                            `/app/forms?formId=${encodeURIComponent(submission.formId)}`
                          )
                        }
                      >
                        {submission.formTitle || "Untitled form"}
                      </Button>
                    ) : (
                      <Text fontWeight="medium">
                        {submission.formTitle || "—"}
                      </Text>
                    )}
                  </InlineStack>
                  <InlineStack gap="200" blockAlign="center">
                    <Text tone="subdued">Page –</Text>
                    <Text>—</Text>
                  </InlineStack>

                  <InlineStack gap="200" blockAlign="center">
                    <Text tone="subdued">IP –</Text>

                    <Text variant="bodyMd">
                      {submission.ipAddress || "Not available"}
                    </Text>
                  </InlineStack>
                </BlockStack>
              </BlockStack>
            </Card>

            {/* Notes */}
            <Card>
              <BlockStack gap="300">
                <InlineStack
                  align="space-between"
                  blockAlign="center"
                >
                  <Text variant="headingMd">
                    Notes
                  </Text>

                  {!editingNotes && (
                    <Button
                      variant="plain"
                      icon={EditIcon}
                      onClick={() => setEditingNotes(true)}
                    >
                      Add Note
                    </Button>
                  )}
                </InlineStack>

                {editingNotes ? (
                  <BlockStack gap="300">
                    <TextField
                      label="Notes"
                      labelHidden
                      value={notes}
                      onChange={setNotes}
                      placeholder="Add notes about this submission..."
                      multiline={4}
                      autoComplete="off"
                    />

                    <InlineStack align="end" gap="200">
                      <Button
                        variant="plain"
                        onClick={handleCancelNotes}
                        disabled={savingNotes}
                      >
                        Cancel
                      </Button>

                      <Button
                        variant="primary"
                        onClick={handleSaveNotes}
                        loading={savingNotes}
                      >
                        Save
                      </Button>
                    </InlineStack>
                  </BlockStack>
                ) : (
                  <BlockStack gap="100">
                    <Text
                      tone={
                        notesData?.text || notes
                          ? "default"
                          : "subdued"
                      }
                    >
                      {notes || "No notes about this submission"}
                    </Text>

                    {notesData?.updatedBy?.name && (
                      <Text variant="bodySm" tone="subdued">
                        Last edited by {notesData.updatedBy.name}
                        {notesData.updatedAt
                          ? ` · ${formatDate(notesData.updatedAt)}`
                          : ""}
                      </Text>
                    )}
                  </BlockStack>
                )}
              </BlockStack>
            </Card>


            {/* Tags */}
            <Card>
              <BlockStack gap="300">
                <Text variant="headingMd">
                  Tags
                </Text>

                <Popover
                  active={showTagDropdown}
                  onClose={() => {
                    setShowTagDropdown(false);
                    setTagSearch("");
                  }}
                  activator={
                    <Button
                      fullWidth
                      textAlign="start"
                      disclosure="select"
                      onClick={() => {
                        setShowTagDropdown((previous) => !previous);
                        setTagSearch("");
                      }}
                    >
                      {allTags.length > 0
                        ? `${allTags.length} tags`
                        : "Select tags"}
                    </Button>
                  }
                >
                  <div style={{ width: "280px", padding: "12px" }}>
                    <BlockStack gap="200">
                      <TextField
                        label="Search tags"
                        labelHidden
                        value={tagSearch}
                        onChange={setTagSearch}
                        placeholder="Search tags"
                        prefix={<Icon source={SearchIcon} />}
                        autoComplete="off"
                      />

                      <Divider />

                      {filteredTags.length > 0 ? (
                        <BlockStack gap="100">
                          {filteredTags.map((tag, index) => (
                            <div
                              key={`${tag}-${index}`}
                              style={{
                                padding: "8px",
                                borderRadius: "6px",
                                background: "#F1F1F1",
                              }}
                            >
                              <InlineStack
                                align="space-between"
                                blockAlign="center"
                              >
                                <Text>{tag}</Text>
                                <Badge tone="success">Added</Badge>
                              </InlineStack>
                            </div>
                          ))}
                        </BlockStack>
                      ) : (
                        <Text
                          tone="subdued"
                          alignment="center"
                        >
                          No matching tags found
                        </Text>
                      )}
                    </BlockStack>
                  </div>
                </Popover>
              </BlockStack>
            </Card>


          </BlockStack>
        </Layout.Section>
      </Layout>

      {/* API errors */}
      {actionError && (
        <div style={{ marginTop: "16px" }}>
          <Banner
            tone="critical"
            onDismiss={() => setActionError("")}
          >
            {actionError}
          </Banner>
        </div>
      )}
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
