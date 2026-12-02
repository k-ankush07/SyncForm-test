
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

// update the specific form data useing its mongoDB id
export async function action({ request, params }) {
    try {
        // 1. Authenticate Shopify merchant.
        const { session } = await authenticate.admin(request);

        // 2. Validate MongoDB ID.
        const { id } = params;

        if (!mongoose.isValidObjectId(id)) {
            return Response.json(
                { success: false, message: "Invalid form ID" },
                { status: 400 }
            );
        }

        // 3. Read incoming update data.
        const body = await request.json();

        const { title, templateId, status, formData } = body;

        // 4. Prepare only allowed fields.
        const updateFields = {};

        if (title !== undefined) updateFields.title = title;
        if (templateId !== undefined) updateFields.templateId = templateId;
        if (status !== undefined) {
            if (!["draft", "published"].includes(status)) {
                return Response.json(
                    { success: false, message: "Invalid form status" },
                    { status: 400 }
                );
            }

            updateFields.status = status;
        }

        if (formData !== undefined) updateFields.formData = formData;

        if (Object.keys(updateFields).length === 0) {
            return Response.json(
                { success: false, message: "No fields provided for update" },
                { status: 400 }
            );
        }

        // 5. Connect to MongoDB.
        await connectMongoDB();

        // 6. Update only this shop's form.
        const updatedForm = await Form.findOneAndUpdate(
            {
                _id: id,
                shop: session.shop,
            },
            {
                $set: updateFields,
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

        // 7. Return updated form.
        return Response.json({
            success: true,
            message: "Form updated successfully",
            form: {
                id: updatedForm._id.toString(),
                title: updatedForm.title,
                templateId: updatedForm.templateId,
                status: updatedForm.status,
                formData: updatedForm.formData,
            },
        });

    } catch (error) {
        console.error("Update form error:", error);

        return Response.json(
            { success: false, message: "Failed to update form" },
            { status: 500 }
        );
    }
}