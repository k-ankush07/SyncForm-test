
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// Validate UUID form ID.
const isValidUUID = (id) =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

// Rename an existing form without modifying title or formData.
export async function action({ request, params }) {
  try {
    // 1. Allow only PATCH requests.
    if (request.method !== "PATCH") {
      return Response.json(
        { success: false, message: "Method not allowed" },
        { status: 405 }
      );
    }

    // 2. Authenticate the Shopify merchant.
    const { session } = await authenticate.admin(request);

    // 3. Validate UUID.
    const { id } = params;

    if (!isValidUUID(id)) {
      return Response.json(
        { success: false, message: "Invalid form ID" },
        { status: 400 }
      );
    }

    // 4. Read and validate the new form name.
    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const { name } = body || {};

    if (typeof name !== "string" || !name.trim()) {
      return Response.json(
        { success: false, message: "Form name is required" },
        { status: 400 }
      );
    }

    const newName = name.trim();

    if (newName.length > 30) {
      return Response.json(
        { success: false, message: "Form name cannot exceed 30 characters" },
        { status: 400 }
      );
    }

    // 5. Connect to MongoDB.
    await connectMongoDB();

    // 6. Update only the name of this shop's form using UUID.
    const updatedForm = await Form.findOneAndUpdate(
      {
        formId: id,
        shop: session.shop,
      },
      {
        $set: {
          name: newName,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!updatedForm) {
      return Response.json(
        { success: false, message: "Form not found" },
        { status: 404 }
      );
    }

    // 7. Return the updated form name.
    return Response.json({
      success: true,
      message: "Form renamed successfully",
      form: {
        id: updatedForm.formId,
        formId: updatedForm.formId,
        name: updatedForm.name,
      },
    });
  } catch (error) {
    console.error("Rename form error:", error);

    return Response.json(
      { success: false, message: "Failed to rename form" },
      { status: 500 }
    );
  }
}
