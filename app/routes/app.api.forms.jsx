import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";


// function to listing the saved pages 

export async function loader({ request }) {
  try {
    // 1. Authenticate the Shopify merchant
    const { session } = await authenticate.admin(request);

    // 2. Connect to MongoDB
    await connectMongoDB();

    // 3. Fetch only forms belonging to this Shopify shop
    const forms = await Form.find({
      shop: session.shop,
    })
      .select("title status templateId createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    // 4. Return the forms
    return Response.json({
      success: true,
      forms: forms.map((form) => ({
        id: form._id.toString(),
        title: form.title,
        status: form.status,
        templateId: form.templateId,
        createdAt: form.createdAt,
        updatedAt: form.updatedAt,
      })),
    });
  } catch (error) {
    console.error("Fetch forms error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to fetch forms",
      },
      { status: 500 }
    );
  }
}


// function to handle the save form request from Form editor 
export async function action({ request }) {
  try {
    // 1. Authenticate the Shopify merchant
    const { session } = await authenticate.admin(request);

    // 2. Read data sent by FormEditor
    const body = await request.json();

    const {
      title,
      templateId,
      status = "draft",
      formData,
    } = body;

    // 3. Basic validation
    if (!title || typeof title !== "string" || !title.trim()) {
      return Response.json(
        { success: false, message: "Form title is required" },
        { status: 400 }
      );
    }

    if (
      !formData ||
      typeof formData !== "object" ||
      Array.isArray(formData)
    ) {
      return Response.json(
        { success: false, message: "Invalid form data" },
        { status: 400 }
      );
    }

    if (!["draft", "published"].includes(status)) {
      return Response.json(
        { success: false, message: "Invalid form status" },
        { status: 400 }
      );
    }

    // 4. Connect to MongoDB
    await connectMongoDB();

    // 5. Save the form
    const newForm = await Form.create({
      shop: session.shop,
      title: title.trim(),
      templateId:
        templateId == null || templateId === ""
          ? null
          : Number(templateId),
      status,
      formData,
    });

    // 6. Send success response
    return Response.json(
      {
        success: true,
        message: "Form saved successfully",
        form: {
          id: newForm._id.toString(),
          title: newForm.title,
          status: newForm.status,
          createdAt: newForm.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Save form error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to save form",
      },
      { status: 500 }
    );
  }
}
