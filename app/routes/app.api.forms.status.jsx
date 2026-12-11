
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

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

        // 6. Remove duplicate IDs
        const uniqueIds = [...new Set(ids.map((id) => String(id)))];

        // 7. Validate MongoDB ObjectIds
        const invalidIds = uniqueIds.filter(
            (id) => !mongoose.isValidObjectId(id)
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

        // 8. Find selected forms belonging to current shop
        const existingForms = await Form.find({
            _id: { $in: uniqueIds },
            shop: session.shop,
        })
            .select("_id title")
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

        // 9. Update only the status field
        const result = await Form.updateMany(
            {
                _id: { $in: uniqueIds },
                shop: session.shop,
            },
            {
                $set: { status },
            },
            {
                runValidators: true,
            }
        );

        // 10. Return updated forms
        const updatedForms = await Form.find({
            _id: { $in: uniqueIds },
            shop: session.shop,
        })
            .select("_id title status")
            .lean();

        return Response.json({
            success: true,
            message: `${result.matchedCount} form(s) updated successfully.`,
            updatedCount: result.matchedCount,
            modifiedCount: result.modifiedCount,
            forms: updatedForms.map((form) => ({
                id: form._id.toString(),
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
