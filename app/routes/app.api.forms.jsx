import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js"
import Form from "../../backend/models/Form.server.js"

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
