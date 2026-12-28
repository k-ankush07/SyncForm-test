
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";

import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Submission from "../../backend/models/Submission.server.js";

// --------------------------------------------------
// PATCH /app/api/submissions/:id/read-status
// Update submission read/unread status
// --------------------------------------------------

export async function action({ request, params }) {
  try {
    // 1. Only authenticated Shopify admins can update.
    const { session } = await authenticate.admin(request);

    // 2. Allow PATCH requests only.
    if (request.method !== "PATCH") {
      return Response.json(
        {
          success: false,
          message: "Method not allowed",
        },
        { status: 405 }
      );
    }

    const { id } = params;

    // 3. Validate submission ID.
    // Submission._id is still MongoDB ObjectId.
    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        {
          success: false,
          message: "Invalid submission ID",
        },
        { status: 400 }
      );
    }

    // 4. Validate request body.
    const body = await request.json();

    if (typeof body.isRead !== "boolean") {
      return Response.json(
        {
          success: false,
          message: "isRead must be a boolean",
        },
        { status: 400 }
      );
    }

    // 5. Connect to MongoDB.
    await connectMongoDB();

    // 6. Update only the requested submission
    // belonging to the authenticated Shopify store.
    const submission = await Submission.findOneAndUpdate(
      {
        _id: id,
        shop: session.shop,
      },
      {
        $set: {
          isRead: body.isRead,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select("_id isRead");

    // 7. Submission not found.
    if (!submission) {
      return Response.json(
        {
          success: false,
          message: "Submission not found",
        },
        { status: 404 }
      );
    }

    // 8. Return updated status.
    return Response.json({
      success: true,
      message: body.isRead
        ? "Submission marked as read"
        : "Submission marked as unread",
      submission: {
        id: submission._id.toString(),
        isRead: submission.isRead,
      },
    });

  } catch (error) {
    console.error("Submission read status PATCH error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to update submission read status",
      },
      { status: 500 }
    );
  }
}
