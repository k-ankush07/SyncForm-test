
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

export async function action({ request }) {
  console.log("DELETE API HIT");
    try {
        if (request.method !== "DELETE") {
            return Response.json(
                {
                    success: false,
                    message: "Method not allowed",
                },
                { status: 405 }
            );
        }

        const { session } = await authenticate.admin(request);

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

        const uniqueIds = [...new Set(ids)];

        const invalidIds = uniqueIds.filter(
            (id) =>
                typeof id !== "string" ||
                !mongoose.isValidObjectId(id)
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

        await connectMongoDB();

        const result = await Form.deleteMany({
            _id: { $in: uniqueIds },
            shop: session.shop,
        });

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
