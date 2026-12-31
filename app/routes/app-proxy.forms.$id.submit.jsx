import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";
import { action as submitForm } from "./app.api.forms.$id.submit.jsx";

export async function action({ request, params }) {
  const { session } = await authenticate.public.appProxy(request);

  if (!session?.shop) {
    return Response.json(
      {
        success: false,
        message: "Unauthorized shop",
      },
      { status: 401 }
    );
  }

  const formId = params.id;

  if (!formId) {
    return Response.json(
      {
        success: false,
        message: "Form ID is required",
      },
      { status: 400 }
    );
  }

  try {
    await connectMongoDB();

    const form = await Form.findOne({
      formId,
      shop: session.shop,
      status: "published",
    })
      .select("_id")
      .lean();

    if (!form) {
      return Response.json(
        {
          success: false,
          message: "Published form not found",
        },
        { status: 404 }
      );
    }

    return submitForm({ request, params });
  } catch (error) {
    console.error("Storefront form submission authorization error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to submit form",
      },
      { status: 500 }
    );
  }
}
