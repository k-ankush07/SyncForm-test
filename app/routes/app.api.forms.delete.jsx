
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// Validate UUID
const isValidUUID = (id) =>
    typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

export async function action({ request }) {
    console.log("DELETE API HIT");

    try {
        // 1. Check request method
        if (request.method !== "DELETE") {
            return Response.json(
                {
                    success: false,
                    message: "Method not allowed",
                },
                { status: 405 }
            );
        }

        // 2. Authenticate Shopify admin
        const { session } = await authenticate.admin(request);

        // 3. Read request body
        let body;

        try {
            body = await request.json();
        } catch {
            return Response.json(
                {
                    success: false,
                    message: "Invalid request body",
                },
                { status: 400 }
            );
        }

        // Support single and multiple form deletion
        const ids = Array.isArray(body?.ids)
            ? body.ids
            : body?.id
                ? [body.id]
                : [];

        if (!ids.length) {
            return Response.json(
                {
                    success: false,
                    message: "Please provide at least one form ID",
                },
                { status: 400 }
            );
        }

        // 4. Remove duplicate UUIDs
        const uniqueIds = [...new Set(ids)];

        // 5. Validate UUIDs
        const invalidIds = uniqueIds.filter(
            (id) => !isValidUUID(id)
        );

        if (invalidIds.length) {
            return Response.json(
                {
                    success: false,
                    message: "One or more form IDs are invalid",
                    invalidIds,
                },
                { status: 400 }
            );
        }

        // 6. Connect to MongoDB
        await connectMongoDB();

        // 7. Delete forms using UUID
        // Only delete forms belonging to authenticated shop.
        const result = await Form.deleteMany({
            formId: { $in: uniqueIds },
            shop: session.shop,
        });

        // 8. Check deletion result
        if (result.deletedCount === 0) {
            return Response.json(
                {
                    success: false,
                    message: "No matching forms found",
                    deletedCount: 0,
                },
                { status: 404 }
            );
        }

        // 9. Return success response
        return Response.json({
            success: true,
            message:
                result.deletedCount === 1
                    ? "Form deleted successfully"
                    : "Forms deleted successfully",
            deletedCount: result.deletedCount,
        });

    } catch (error) {
        console.error("Delete form API error:", error);

        return Response.json(
            {
                success: false,
                message: "Failed to delete form",
            },
            { status: 500 }
        );
    }
}
