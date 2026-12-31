
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Submission from "../../backend/models/Submission.server.js";
import Form from "../../backend/models/Form.server.js";

// Static elements are not customer input fields.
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

// Collect fields from the saved form configuration.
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
            });
        }

        Object.values(value).forEach(walk);
    }

    walk(formData?.pages || []);

    return fields;
}

// Fetch submissions belonging to the authenticated Shopify shop.
export async function loader({ request }) {
    try {
        // 1. Authenticate Shopify merchant.
        const { session } = await authenticate.admin(request);

        // 2. Read sorting and pagination options.
        const url = new URL(request.url);

        const order = url.searchParams.get("order") || "newest";
        const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
        const limit = Math.min(
            100,
            Math.max(1, Number(url.searchParams.get("limit")) || 20)
        );

        if (!["newest", "oldest"].includes(order)) {
            return Response.json(
                { success: false, message: "Invalid sorting order" },
                { status: 400 }
            );
        }

        // 3. Connect to MongoDB.
        await connectMongoDB();

        // 4. Prepare sorting and shop filter.
        const sortOrder = order === "oldest" ? 1 : -1;

        const filter = {
            shop: session.shop,
        };

        // 5. Fetch submissions and total count.
        const [submissions, total, responseCountRows] = await Promise.all([
            Submission.find(filter)
                .sort({
                    createdAt: sortOrder,
                    _id: sortOrder,
                })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            Submission.countDocuments(filter),
            Submission.aggregate([
                { $match: filter },
                { $group: { _id: "$formId", count: { $sum: 1 } } },
            ]),
        ]);

        // 6. Get unique form IDs from submissions.
        const formIds = [
            ...new Set(
                submissions
                    .map((submission) => submission.formId?.toString())
                    .filter(Boolean)
            ),
        ];

        // 7. Fetch all related forms in one query.
        const forms = formIds.length
            ? await Form.find({
                formId: {
                    $in: formIds,
                },
                shop: session.shop,
            })
                .select("formId name title formData.pages")
                .lean()
            : [];

        // 8. Create lookup maps.
        const formFieldsMap = new Map();
        const formTitlesMap = new Map();
        const formNamesMap = new Map();

        forms.forEach((form) => {
            const formId = form.formId?.toString();

            if (!formId) return;

            formFieldsMap.set(
                formId,
                collectFormFields(form.formData)
            );

            formTitlesMap.set(formId, form.title);
            formNamesMap.set(formId, form.name || form.title);
        });

        // 9. Prepare submission response with field labels.
        const formattedSubmissions = submissions.map((submission) => {
            const formId = submission.formId?.toString() || null;
            const answers = submission.answers || {};

            const existingForm = formId
                ? formTitlesMap.has(formId)
                : false;

            // If form exists, use its current fields.
            // Otherwise, use field metadata saved with submission.
            const formFields = existingForm
                ? formFieldsMap.get(formId) || []
                : (submission.fields || []).map((field) => ({
                    id: String(field.fieldId),
                    label: field.label || String(field.fieldId),
                    type: field.type || "unknown",
                }));

            // Match saved answer IDs with field metadata.
            const previewAnswers = formFields
                .filter((field) =>
                    Object.prototype.hasOwnProperty.call(
                        answers,
                        field.id
                    )
                )
                .map((field) => ({
                    fieldId: field.id,
                    label: field.label || field.id,
                    type: field.type || "unknown",
                    value: answers[field.id],
                }));

            return {
                id: submission._id.toString(),
                // Read/unread status from MongoDB.
                isRead: submission.isRead ?? false,

                // Keep original form ID even if form is deleted.
                formId,

                // Prefer current form title, then saved original title.
                formTitle: existingForm
                    ? formTitlesMap.get(formId)
                    : submission.formTitle || "Deleted form",

                // Prefer the merchant-editable form name.
                formName: existingForm
                    ? formNamesMap.get(formId)
                    : submission.formName ||
                      submission.formTitle ||
                      "Deleted form",

                // Identify whether the original form still exists.
                formDeleted: !existingForm,

                // Preview answers now work for deleted forms too.
                previewAnswers,

                // Keep all answers available for the details view.
                answers,

                tags: {
                    fixed: submission.tags?.fixed || [],
                    answerBased: submission.tags?.answerBased || [],
                },

                createdAt: submission.createdAt,
            };
        });

        // 10. Return response.
        return Response.json({
            success: true,
            submissions: formattedSubmissions,
            responseCounts: Object.fromEntries(
                responseCountRows
                    .filter((row) => row._id)
                    .map((row) => [row._id.toString(), row.count])
            ),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
            sorting: order,
        });
    } catch (error) {
        console.error("Fetch submissions error:", error);

        return Response.json(
            {
                success: false,
                message: "Failed to fetch submissions",
            },
            { status: 500 }
        );
    }
}
