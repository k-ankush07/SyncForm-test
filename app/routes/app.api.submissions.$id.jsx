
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
    if (!value || typeof value !== "object") {
      return;
    }

    if (visited.has(value)) {
      return;
    }

    visited.add(value);

    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }

    // Check whether this object represents a form field.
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

    // Recursively inspect nested rows, fields and elements.
    Object.values(value).forEach(walk);
  }

  walk(formData?.pages || []);

  return fields;
}

// --------------------------------------------------
// GET /app/api/submissions/:id
// --------------------------------------------------

export async function loader({ request, params }) {
  try {
    // 1. Authenticate Shopify admin.
    const { session } = await authenticate.admin(request);

    // 2. Get submission ID from URL.
    const { id } = params;

    // 3. Validate MongoDB ObjectId.
    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        {
          success: false,
          message: "Invalid submission ID",
        },
        { status: 400 }
      );
    }

    // 4. Connect to MongoDB.
    await connectMongoDB();

    // 5. Find submission belonging to this shop.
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

    // 6. Find the form associated with this submission.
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

    // 7. Collect all customer-input fields.
    const formFields = collectFormFields(form.formData);

    // 8. Match every form field with its submitted answer.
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

        // Keep original answer value.
        // Unanswered fields return null.
        value: hasAnswer ? savedAnswers[field.id] : null,

        hasAnswer,
      };
    });

    // 9. Return complete submission details.
    return Response.json({
      success: true,

      submission: {
        id: submission._id.toString(),

        formId: form._id.toString(),
        formTitle: form.title,

        answers: formattedAnswers,

        tags: {
          fixed: submission.tags?.fixed || [],
          answerBased: submission.tags?.answerBased || [],
        },

        customerId: submission.customerId || null,

        createdAt: submission.createdAt,
        updatedAt: submission.updatedAt,
      },
    });
  } catch (error) {
    console.error("Submission details API error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to fetch submission details",
      },
      { status: 500 }
    );
  }
}
