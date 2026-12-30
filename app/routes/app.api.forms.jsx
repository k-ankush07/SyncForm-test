
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

// UUID validation
const isValidUUID = (id) =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);


// ==========================================
// FETCH ALL FORMS / EXPORT SELECTED FORMS
// ==========================================

export async function loader({ request }) {
  try {
    const { session } = await authenticate.admin(request);

    await connectMongoDB();

    const url = new URL(request.url);
    const isExport = url.searchParams.get("export") === "1";

    // Always restrict forms to the authenticated Shopify shop.
    const filter = { shop: session.shop };

    if (isExport) {
      const ids = (url.searchParams.get("ids") || "")
        .split(",")
        .filter(isValidUUID);

      // Do not accidentally export every form when IDs are invalid.
      if (ids.length === 0) {
        return Response.json({
          success: true,
          forms: [],
        });
      }

      filter.formId = { $in: ids };

      // Export complete MongoDB documents.
      const forms = await Form.find(filter)
        .sort({ updatedAt: -1 })
        .lean();

      return Response.json({
        success: true,
        forms,
      });
    }

    // Normal listing: fetch only required fields.
    const forms = await Form.find(filter)
      .select("formId name title status templateId createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    return Response.json({
      success: true,
      forms: forms.map((form) => ({
        id: form.formId,
        formId: form.formId,
        name: form.name || form.title,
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



// ==========================================
// CREATE NEW FORM
// ==========================================

export async function action({ request }) {
  try {
    const { session } = await authenticate.admin(request);

    const body = await request.json();

    const {
      title,
      name,
      templateId,
      status = "published",
      formData,
    } = body;

    // Validate title.
    if (!title || typeof title !== "string" || !title.trim()) {
      return Response.json(
        { success: false, message: "Form title is required" },
        { status: 400 }
      );
    }

    // Prepare form name.
    const formName =
      typeof name === "string" && name.trim()
        ? name.trim()
        : title.trim();

    if (formName.length > 30) {
      return Response.json(
        {
          success: false,
          message: "Form name cannot exceed 30 characters",
        },
        { status: 400 }
      );
    }

    // Validate form data.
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

    // Validate status.
    if (!["draft", "published"].includes(status)) {
      return Response.json(
        { success: false, message: "Invalid form status" },
        { status: 400 }
      );
    }

    // Convert templateId string into a number.
    let savedTemplateId = null;

    if (templateId !== null && templateId !== undefined && templateId !== "") {
      savedTemplateId = Number(templateId);

      if (!Number.isFinite(savedTemplateId)) {
        return Response.json(
          { success: false, message: "Invalid template ID" },
          { status: 400 }
        );
      }
    }

    await connectMongoDB();

    // Create new form.
    const newForm = await Form.create({
      shop: session.shop,
      name: formName,
      title: title.trim(),
      templateId: savedTemplateId,
      status,
      formData,
    });

    return Response.json(
      {
        success: true,
        message: "Form saved successfully",
        form: {
          id: newForm.formId,
          formId: newForm.formId,
          name: newForm.name,
          title: newForm.title,
          templateId: newForm.templateId,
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

