
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// Validate 16-character alphanumeric form ID
const isValidFormId = (id) =>
    typeof id === "string" &&
    /^[A-Za-z0-9]{16}$/.test(id);

export async function action({ request }) {
    try {
        // 1. Allow PATCH requests only
        if (request.method !== "PATCH") {
            return Response.json(
                {
                    success: false,
                    message: "Method not allowed.",
                },
                { status: 405 }
            );
        }

        // 2. Authenticate Shopify admin
        const { session } = await authenticate.admin(request);

        // 3. Read request body
        const body = await request.json();
        const { ids, status } = body;

        // 4. Validate selected IDs
        if (!Array.isArray(ids) || ids.length === 0) {
            return Response.json(
                {
                    success: false,
                    message: "Please select at least one form.",
                },
                { status: 400 }
            );
        }

        // 5. Validate status
        if (!["published", "draft"].includes(status)) {
            return Response.json(
                {
                    success: false,
                    message: "Invalid form status.",
                },
                { status: 400 }
            );
        }

        // 6. Remove duplicate form IDs
        const uniqueIds = [...new Set(ids.map((id) => String(id)))];

        // 7. Validate 16-character form IDs
        const invalidIds = uniqueIds.filter(
            (id) => !isValidFormId(id)
        );

        if (invalidIds.length > 0) {
            return Response.json(
                {
                    success: false,
                    message: "One or more form IDs are invalid.",
                    invalidIds,
                },
                { status: 400 }
            );
        }

        // 8. Connect to MongoDB
        await connectMongoDB();

        // 9. Find selected forms belonging to current shop
        const existingForms = await Form.find({
            formId: { $in: uniqueIds },
            shop: session.shop,
        })
            .select("formId title")
            .lean();

        // Prevent updating only some selected forms
        if (existingForms.length !== uniqueIds.length) {
            return Response.json(
                {
                    success: false,
                    message:
                        "Some selected forms were not found or do not belong to your shop.",
                },
                { status: 404 }
            );
        }

        // 10. Update only the status field
        const result = await Form.updateMany(
            {
                formId: { $in: uniqueIds },
                shop: session.shop,
            },
            {
                $set: { status },
            },
            {
                runValidators: true,
            }
        );

        // 11. Fetch updated forms
        const updatedForms = await Form.find({
            formId: { $in: uniqueIds },
            shop: session.shop,
        })
            .select("formId title status")
            .lean();

        // 12. Return updated forms
        return Response.json({
            success: true,
            message: `${result.matchedCount} form(s) updated successfully.`,
            updatedCount: result.matchedCount,
            modifiedCount: result.modifiedCount,

            forms: updatedForms.map((form) => ({
                id: form.formId,
                formId: form.formId,
                title: form.title,
                status: form.status,
            })),
        });

    } catch (error) {
        console.error("Update forms status error:", error);

        return Response.json(
            {
                success: false,
                message: "Unable to update form status.",
            },
            { status: 500 }
        );
    }
}
