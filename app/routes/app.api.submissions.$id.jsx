
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";

import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Submission from "../../backend/models/Submission.server.js";
import Form from "../../backend/models/Form.server.js";

// --------------------------------------------------
// Field types that should not appear as answers
// --------------------------------------------------

const NON_INPUT_TYPES = new Set([
  "form_header",
  "form_footer",
  "heading",
  "paragraph",
  "html",
  "divider",
  "hidden",
  "row",
  "page",
  "container",
  "column",
]);

// --------------------------------------------------
// Collect all customer-input fields from the form
// --------------------------------------------------

function collectFormFields(formData) {
  const fields = [];
  const visited = new Set();

  function walk(value) {
    if (!value || typeof value !== "object") return;

    if (visited.has(value)) return;
    visited.add(value);

    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }

    if (
      value.id !== undefined &&
      value.id !== null &&
      value.type &&
      !NON_INPUT_TYPES.has(value.type)
    ) {
      fields.push({
        id: String(value.id),
        label:
          value.label ||
          value.placeholder ||
          value.name ||
          value.type,
        type: value.type,
        options: value.options || [],
        required: Boolean(value.required),
      });
    }

    Object.values(value).forEach(walk);
  }

  walk(formData?.pages || []);

  return fields;
}

// --------------------------------------------------
// Get authenticated Shopify staff identity
// --------------------------------------------------

function getStaffIdentity(session) {
  return {
    id: session.shop,
    name: session.shop,
    email: null,
  };
}

// --------------------------------------------------
// Build consistent submission response
// Used by GET and PATCH
// --------------------------------------------------

function formatSubmission(submission, form) {
  const formFields = collectFormFields(form.formData);
  const savedAnswers = submission.answers || {};

  const formattedAnswers = formFields.map((field) => {
    const hasAnswer = Object.prototype.hasOwnProperty.call(
      savedAnswers,
      field.id
    );

    return {
      fieldId: field.id,
      label: field.label,
      type: field.type,
      options: field.options,
      required: field.required,
      value: hasAnswer ? savedAnswers[field.id] : null,
      hasAnswer,
    };
  });

  return {
    id: submission._id.toString(),

    formId: form._id.toString(),
    formTitle: form.title,

    answers: formattedAnswers,

    ipAddress: submission.ipAddress || null,

    tags: {
      fixed: submission.tags?.fixed || [],
      answerBased: submission.tags?.answerBased || [],
    },

    customerId: submission.customerId || null,

    // Notes are stored as an object.
    notes: submission.notes || {
      text: "",
      updatedBy: null,
      updatedAt: null,
    },

    // Each comment contains its author and creation date.
    comments: (submission.comments || []).map((comment) => ({
      id: comment._id?.toString(),
      text: comment.text,
      author: comment.author,
      createdAt: comment.createdAt,
    })),

    createdAt: submission.createdAt,
    updatedAt: submission.updatedAt,
  };
}

// --------------------------------------------------
// Helper: Find submission and its associated form
// --------------------------------------------------

async function findSubmissionAndForm(id, shop) {
  const submission = await Submission.findOne({
    _id: id,
    shop,
  });

  if (!submission) {
    return {
      error: "Submission not found",
      status: 404,
    };
  }

  const form = await Form.findOne({
    _id: submission.formId,
    shop,
  })
    .select("_id title formData")
    .lean();

  if (!form) {
    return {
      error: "Associated form not found",
      status: 404,
    };
  }

  return { submission, form };
}

// --------------------------------------------------
// GET /app/api/submissions/:id
// Fetch submission details
// --------------------------------------------------

export async function loader({ request, params }) {
  try {
    const { session } = await authenticate.admin(request);
    const { id } = params;

    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        {
          success: false,
          message: "Invalid submission ID",
        },
        { status: 400 }
      );
    }

    await connectMongoDB();

    const submission = await Submission.findOne({
      _id: id,
      shop: session.shop,
    }).lean();

    if (!submission) {
      return Response.json(
        {
          success: false,
          message: "Submission not found",
        },
        { status: 404 }
      );
    }

    const form = await Form.findOne({
      _id: submission.formId,
      shop: session.shop,
    })
      .select("_id title formData")
      .lean();

    if (!form) {
      return Response.json(
        {
          success: false,
          message: "Associated form not found",
        },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      submission: formatSubmission(submission, form),
    });
  } catch (error) {
    console.error("Submission details GET error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to fetch submission details",
      },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// PATCH /app/api/submissions/:id
// Add comment or update notes
// --------------------------------------------------

export async function action({ request, params }) {
  try {
    // Always authenticate the Shopify admin.
    const { session } = await authenticate.admin(request);

    const { id } = params;

    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        {
          success: false,
          message: "Invalid submission ID",
        },
        { status: 400 }
      );
    }

    const body = await request.json();

    const { action: actionType } = body;

    await connectMongoDB();

    // Find submission belonging to the authenticated shop.
    const result = await findSubmissionAndForm(id, session.shop);

    if (result.error) {
      return Response.json(
        {
          success: false,
          message: result.error,
        },
        { status: result.status }
      );
    }

    const { submission, form } = result;

    // Get staff identity from Shopify's authenticated session.
    // Never trust staff information sent by the frontend.
    const staff = getStaffIdentity(session);

    // ----------------------------------------------
    // ACTION 1: Add comment
    // ----------------------------------------------

    if (actionType === "addComment") {
      const commentText =
        typeof body.comment === "string"
          ? body.comment.trim()
          : "";

      if (!commentText) {
        return Response.json(
          {
            success: false,
            message: "Comment cannot be empty",
          },
          { status: 400 }
        );
      }

      if (commentText.length > 5000) {
        return Response.json(
          {
            success: false,
            message: "Comment cannot exceed 5000 characters",
          },
          { status: 400 }
        );
      }

      submission.comments.push({
        text: commentText,
        author: staff,
        createdAt: new Date(),
      });

      await submission.save();

      return Response.json({
        success: true,
        message: "Comment added successfully",
        submission: formatSubmission(submission, form),
      });
    }

    // ----------------------------------------------
    // ACTION 2: Update notes
    // ----------------------------------------------

    if (actionType === "updateNotes") {
      if (typeof body.notes !== "string") {
        return Response.json(
          {
            success: false,
            message: "Notes must be text",
          },
          { status: 400 }
        );
      }

      if (body.notes.length > 10000) {
        return Response.json(
          {
            success: false,
            message: "Notes cannot exceed 10000 characters",
          },
          { status: 400 }
        );
      }

      submission.notes = {
        text: body.notes,
        updatedBy: staff,
        updatedAt: new Date(),
      };

      await submission.save();

      return Response.json({
        success: true,
        message: "Notes updated successfully",
        submission: formatSubmission(submission, form),
      });
    }

    // ----------------------------------------------
    // Unsupported action
    // ----------------------------------------------

    return Response.json(
      {
        success: false,
        message: "Invalid submission action",
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("Submission details PATCH error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to update submission",
      },
      { status: 500 }
    );
  }
}


