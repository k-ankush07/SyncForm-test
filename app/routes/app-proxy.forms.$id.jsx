
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// Validate UUID form ID.
const isValidUUID = (id) =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

export async function loader({ request, params }) {
  // 1. Verify that the request came through Shopify App Proxy.
  const { session } = await authenticate.public.appProxy(request);

  // 2. Ensure we have a verified Shopify shop.
  if (!session?.shop) {
    return Response.json(
      {
        success: false,
        message: "Unauthorized shop",
      },
      { status: 401 }
    );
  }

  // 3. Get and validate the UUID from the URL.
  const formId = params.id;

  if (!isValidUUID(formId)) {
    return Response.json(
      {
        success: false,
        message: "Invalid form ID",
      },
      { status: 400 }
    );
  }

  try {
    // 4. Connect to MongoDB.
    await connectMongoDB();

    // 5. Find a published form using UUID.
    // Ensure the form belongs to the verified Shopify shop.
    const form = await Form.findOne({
      formId,
      shop: session.shop,
      status: "published",
    })
      .select("formId name title status formData")
      .lean();

    // 6. Handle missing or unpublished forms.
    if (!form) {
      return Response.json(
        {
          success: false,
          message: "Published form not found",
        },
        { status: 404 }
      );
    }

    // 7. Return the form configuration.
    return Response.json(
      {
        success: true,
        form: {
          id: form.formId,
          formId: form.formId,
          name: form.name || form.title,
          title: form.title,
          formData: form.formData,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Storefront form fetch error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to fetch form",
      },
      { status: 500 }
    );
  }
}
