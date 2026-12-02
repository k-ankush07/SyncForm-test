
import mongoose from "mongoose";

import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// Fetch one complete form using its MongoDB ID.
export async function loader({ request, params }) {
  try {
    // 1. Authenticate the Shopify merchant.
    const { session } = await authenticate.admin(request);

    // 2. Validate the MongoDB ID.
    const { id } = params;

    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        { success: false, message: "Invalid form ID" },
        { status: 400 }
      );
    }

    // 3. Connect to MongoDB.
    await connectMongoDB();

    // 4. Find the form belonging to this Shopify shop.
    const form = await Form.findOne({
      _id: id,
      shop: session.shop,
    }).lean();

    if (!form) {
      return Response.json(
        { success: false, message: "Form not found" },
        { status: 404 }
      );
    }

    // 5. Return the complete saved form.
    return Response.json({
      success: true,
      form: {
        id: form._id.toString(),
        title: form.title,
        templateId: form.templateId,
        status: form.status,
        formData: form.formData,
      },
    });
  } catch (error) {
    console.error("Get form error:", error);

    return Response.json(
      { success: false, message: "Failed to load form" },
      { status: 500 }
    );
  }
}
