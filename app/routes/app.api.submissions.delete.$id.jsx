
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Submission from "../../backend/models/Submission.server.js";

export async function action({ request, params }) {
  try {
    const { session } = await authenticate.admin(request);
    const { id } = params;

    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        { success: false, message: "Invalid submission ID" },
        { status: 400 }
      );
    }

    await connectMongoDB();

    const deletedSubmission = await Submission.findOneAndDelete({
      _id: id,
      shop: session.shop,
    });

    if (!deletedSubmission) {
      return Response.json(
        { success: false, message: "Submission not found" },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      message: "Submission deleted successfully",
      deletedSubmissionId: deletedSubmission._id.toString(),
    });
  } catch (error) {
    console.error("Delete submission API error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to delete submission",
      },
      { status: 500 }
    );
  }
}
