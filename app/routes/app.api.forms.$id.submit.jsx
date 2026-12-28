
import Form from "../../backend/models/Form.server";
import Submission from "../../backend/models/Submission.server";
import { connectMongoDB } from "../../backend/config/mongo.server";

// Static elements are not customer input fields.
const NON_INPUT_TYPES = new Set([
  "form_header",
  "form_footer",
  "heading",
  "paragraph",
  "html",
  "divider",
  "row",
  "page",
  "container",
  "column",
]);

// Validate UUID form ID.
const isValidUUID = (id) =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

// Collect customer-input fields with their metadata.
function collectInputFields(formData) {
  const fields = [];
  const fieldIds = new Set();

  function addField(field) {
    if (!field || typeof field !== "object") return;

    if (
      field.id === undefined ||
      field.id === null ||
      !field.type ||
      NON_INPUT_TYPES.has(field.type)
    ) {
      return;
    }

    const fieldId = String(field.id);

    // Avoid duplicate field IDs.
    if (fieldIds.has(fieldId)) return;

    fieldIds.add(fieldId);

    fields.push({
      fieldId,
      label:
        field.label ||
        field.placeholder ||
        field.name ||
        field.type,
      type: field.type,
      options: Array.isArray(field.options) ? field.options : [],
      required: Boolean(field.required),
    });
  }

  for (const page of formData?.pages || []) {
    for (const row of page.rows || []) {
      for (const field of row.fields || []) {
        addField(field);
      }

      for (const element of row.elements || []) {
        addField(element);
      }
    }

    for (const element of page.rootElements || []) {
      addField(element);
    }
  }

  return fields;
}

// Check that answer values contain supported JSON data.
function isValidAnswerValue(value, depth = 0) {
  if (depth > 3) return false;

  if (value === null || typeof value === "boolean") {
    return true;
  }

  if (typeof value === "string") {
    return value.length <= 10000;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return (
      value.length <= 100 &&
      value.every((item) => isValidAnswerValue(item, depth + 1))
    );
  }

  if (
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    // Special handling for drawn signatures.
    if (value.type === "drawn" && typeof value.dataUrl === "string") {
      return (
        /^data:image\/(png|jpeg|webp);base64,/.test(value.dataUrl) &&
        value.dataUrl.length <= 1_000_000
      );
    }

    const entries = Object.entries(value);

    return (
      entries.length <= 10 &&
      entries.every(
        ([key, item]) =>
          key.length <= 100 &&
          isValidAnswerValue(item, depth + 1)
      )
    );
  }

  return false;
}

// Convert configured fixed tag text into an array.
function normalizeTags(values) {
  if (typeof values !== "string") return [];

  return values
    .split(/[,\n]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => tag.slice(0, 40));
}

// Convert customer answers into safe tag values.
function normalizeAnswerTag(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    value = value.email ?? value.number ?? value.value;
  }

  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }

  const tag = String(value)
    .trim()
    .replace(/[,\n\r]/g, " ")
    .slice(0, 40);

  return tag || null;
}

// Generate tags using saved After Submit settings.
function generateSubmissionTags(afterSubmit, answers) {
  const tagSettings = afterSubmit?.tags;

  const result = {
    fixed: [],
    answerBased: [],
  };

  if (!tagSettings?.enabled) {
    return result;
  }

  if (tagSettings.fixedTags?.enabled) {
    result.fixed = normalizeTags(tagSettings.fixedTags.values);
  }

  if (
    tagSettings.answerTags?.enabled &&
    Array.isArray(tagSettings.answerTags.fields)
  ) {
    const selectedFieldIds = tagSettings.answerTags.fields;

    for (const fieldId of selectedFieldIds) {
      if (typeof fieldId !== "string") continue;

      const answer = answers[String(fieldId)];
      const values = Array.isArray(answer) ? answer : [answer];

      for (const value of values) {
        const tag = normalizeAnswerTag(value);

        if (tag) {
          result.answerBased.push(tag);
        }
      }
    }
  }

  result.fixed = [
    ...new Map(
      result.fixed.map((tag) => [tag.toLowerCase(), tag])
    ).values(),
  ].slice(0, 30);

  result.answerBased = [
    ...new Map(
      result.answerBased.map((tag) => [tag.toLowerCase(), tag])
    ).values(),
  ].slice(0, 30);

  return result;
}

// --------------------------------------------------
// POST: Submit customer form answers
// --------------------------------------------------

export async function action({ request, params }) {
  try {
    // 1. Allow POST requests only.
    if (request.method !== "POST") {
      return Response.json(
        {
          success: false,
          message: "Method not allowed. Use POST.",
        },
        {
          status: 405,
          headers: { Allow: "POST" },
        }
      );
    }

    // 2. Validate UUID form ID from URL.
    const formId = params.id;

    if (!isValidUUID(formId)) {
      return Response.json(
        {
          success: false,
          message: "Invalid form ID.",
        },
        { status: 400 }
      );
    }

    // 3. Check request content type.
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return Response.json(
        {
          success: false,
          message: "Content-Type must be application/json.",
        },
        { status: 415 }
      );
    }

    // 4. Read customer answers.
    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        {
          success: false,
          message: "Invalid JSON request body.",
        },
        { status: 400 }
      );
    }

    const { answers } = body || {};

    if (
      !answers ||
      typeof answers !== "object" ||
      Array.isArray(answers)
    ) {
      return Response.json(
        {
          success: false,
          message: "Invalid answers.",
        },
        { status: 400 }
      );
    }

    const answerEntries = Object.entries(answers);

    // Limit the number and total size of submitted answers.
    if (
      answerEntries.length === 0 ||
      answerEntries.length > 100 ||
      JSON.stringify(answers).length > 100000
    ) {
      return Response.json(
        {
          success: false,
          message: "Submitted answers exceed the allowed limits.",
        },
        { status: 400 }
      );
    }

    // Validate answer values.
    const hasInvalidValue = answerEntries.some(
      ([, value]) => !isValidAnswerValue(value)
    );

    if (hasInvalidValue) {
      return Response.json(
        {
          success: false,
          message: "One or more answers contain invalid values.",
        },
        { status: 400 }
      );
    }

    // 5. Connect to MongoDB.
    await connectMongoDB();

    // 6. Find form using UUID instead of MongoDB _id.
    const form = await Form.findOne({ formId }).lean();

    if (!form) {
      return Response.json(
        {
          success: false,
          message: "Form not found.",
        },
        { status: 404 }
      );
    }

    // 7. Only published forms accept submissions.
    if (form.status !== "published") {
      return Response.json(
        {
          success: false,
          message: "This form is not published.",
        },
        { status: 403 }
      );
    }

    // 8. Collect field metadata from the saved form.
    const fields = collectInputFields(form.formData);

    // Validate submitted field IDs against the saved form.
    const validFieldIds = new Set(
      fields.map((field) => field.fieldId)
    );

    const invalidFieldIds = answerEntries
      .map(([fieldId]) => fieldId)
      .filter((fieldId) => !validFieldIds.has(fieldId));

    if (invalidFieldIds.length > 0) {
      return Response.json(
        {
          success: false,
          message: "One or more submitted fields are invalid.",
        },
        { status: 400 }
      );
    }

    // 9. Read saved After Submit settings.
    const afterSubmit = form.formData?.afterSubmit || {};

    // 10. Generate tags on the backend.
    const tags = generateSubmissionTags(afterSubmit, answers);

    // 10.1. Get customer IP address.
    const ipAddress =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      null;

    // 11. Save customer submission in MongoDB.
    const submission = await Submission.create({
      shop: form.shop,

      // Store UUID instead of MongoDB ObjectId.
      formId: form.formId,

      formTitle: form.title || "Untitled form",

      // Original customer answers.
      answers,

      // Save field names and metadata for future use,
      // even if the original form gets deleted.
      fields,

      tags,
      ipAddress,
    });

    // 12. Return success response.
    return Response.json(
      {
        success: true,
        message: "Form submitted successfully.",
        submissionId: submission._id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Form submission error:", error);

    return Response.json(
      {
        success: false,
        message: "Something went wrong while submitting the form.",
      },
      { status: 500 }
    );
  }
}
