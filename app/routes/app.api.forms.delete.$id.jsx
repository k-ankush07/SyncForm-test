
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

export async function action({ request, params }) {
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
    const { id } = params;

    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        {
          success: false,
          message: "Invalid form ID",
        },
        { status: 400 }
      );
    }

    await connectMongoDB();

    const deletedForm = await Form.findOneAndDelete({
      _id: id,
      shop: session.shop,
    });

    if (!deletedForm) {
      return Response.json(
        {
          success: false,
          message: "Form not found",
        },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      message: "Form deleted successfully",
      deletedFormId: deletedForm._id.toString(),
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
