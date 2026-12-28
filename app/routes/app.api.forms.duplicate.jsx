
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// Validate UUID
const isValidUUID = (id) =>
    typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

export async function action({ request }) {
    try {
        // 1. Authenticate Shopify admin
        const { session } = await authenticate.admin(request);

        // 2. Read request body
        const body = await request.json();
        const { ids } = body;

        if (!Array.isArray(ids) || ids.length === 0) {
            return Response.json(
                {
                    success: false,
                    message: "Please select at least one form.",
                },
                { status: 400 }
            );
        }

        // 3. Validate and remove duplicate UUIDs
        const uniqueIds = [...new Set(ids.map((id) => String(id)))];

        const invalidIds = uniqueIds.filter(
            (id) => !isValidUUID(id)
        );

        if (invalidIds.length > 0) {
            return Response.json(
                {
                    success: false,
                    message: "One or more form IDs are invalid.",
                },
                { status: 400 }
            );
        }

        await connectMongoDB();

        // 4. Find selected forms belonging to this shop
        const originalForms = await Form.find({
            formId: { $in: uniqueIds },
            shop: session.shop,
        });

        // Prevent partial duplication
        if (originalForms.length !== uniqueIds.length) {
            return Response.json(
                {
                    success: false,
                    message:
                        "Some selected forms were not found or do not belong to your shop.",
                },
                { status: 404 }
            );
        }

        // 5. Prepare duplicate documents
        const duplicateForms = originalForms.map((originalForm) => {
            const formData = originalForm.toObject();

            // Remove original document identity and timestamps
            delete formData._id;
            delete formData.__v;
            delete formData.id;
            delete formData.createdAt;
            delete formData.updatedAt;

            // IMPORTANT:
            // Remove original UUID so Mongoose generates a new one.
            delete formData.formId;

            return {
                ...formData,

                // Preserve shop ownership
                shop: session.shop,

                // Keep original title
                title: originalForm.title,

                // Every duplicate starts as draft
                status: "draft",
            };
        });

        // 6. Insert duplicate documents
        // Schema automatically generates a NEW UUID for each document.
        const createdForms = await Form.insertMany(duplicateForms);

        // 7. Return created forms
        return Response.json(
            {
                success: true,
                message: `${createdForms.length} form(s) duplicated successfully.`,
                duplicatedCount: createdForms.length,

                forms: createdForms.map((form) => ({
                    // Return new UUID
                    id: form.formId,
                    formId: form.formId,

                    title: form.title,
                    name: form.name,
                    status: form.status,
                    createdAt: form.createdAt,
                })),
            },
            { status: 201 }
        );

    } catch (error) {
        console.error("Duplicate forms error:", error);

        return Response.json(
            {
                success: false,
                message: "Unable to duplicate forms.",
            },
            { status: 500 }
        );
    }
}
