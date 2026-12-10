
import mongoose from "mongoose";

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

        // A field must have an ID and a type.
        if (
            value.id !== undefined &&
            value.id !== null &&
            value.type &&
            !NON_INPUT_TYPES.has(value.type)
        ) {
            fields.push({
                id: String(value.id),
                label: value.label || value.placeholder || value.type,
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
        const [submissions, total] = await Promise.all([
            Submission.find(filter)
                .sort({
                    createdAt: sortOrder,
                    _id: sortOrder,
                })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            Submission.countDocuments(filter),
        ]);

        // 6. Get unique form IDs from submissions.
        const formIds = [
            ...new Set(
                submissions.map((submission) =>
                    submission.formId.toString()
                )
            ),
        ];

        // 7. Fetch all related forms in one query.
        const forms = formIds.length
            ? await Form.find({
                _id: {
                    $in: formIds.map((id) => new mongoose.Types.ObjectId(id)),
                },
                shop: session.shop,
            })
                .select("_id title formData.pages")
                .lean()
            : [];

        // 8. Create a lookup map: form ID -> form fields.
        const formFieldsMap = new Map();
        const formTitlesMap = new Map();

        forms.forEach((form) => {
            const formId = form._id.toString();

            formFieldsMap.set(
                formId,
                collectFormFields(form.formData)
            );

            formTitlesMap.set(formId, form.title);
        });

        // 9. Prepare submission response with field labels.
        const formattedSubmissions = submissions.map((submission) => {
            const formId = submission.formId.toString();
            const answers = submission.answers || {};
           const formFields = formFieldsMap.get(formId) || [];

            // Match saved answer IDs with fields in the form.
            const previewAnswers = formFields
                .filter((field) =>
                    Object.prototype.hasOwnProperty.call(
                        answers,
                        field.id
                    )
                )
                .slice(0, 3)
                .map((field) => ({
                    fieldId: field.id,
                    label: field.label,
                    type: field.type,
                    value: answers[field.id],
                }));

            return {
                id: submission._id.toString(),
                formId,
                formTitle:
                    forms.find((form) => form._id.toString() === formId)?.title || "",
                previewAnswers,

                // Keep all answers available for the future details view.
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
