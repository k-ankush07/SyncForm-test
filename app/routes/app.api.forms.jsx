
import { randomInt } from "node:crypto";
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";
import { isValidFormId } from "../utils/formId.js";

// ==========================================
// GENERATE UNIQUE FORM NAME
// ==========================================

async function generateFormName(name, shop) {
  const cleanName = name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .trim()
    .replace(/\s+/g, " ");

  if (!cleanName) {
    throw new Error("Invalid form name");
  }

  const letters = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";

  let generatedName;
  let exists = true;

  while (exists) {
    // Generate exactly 2 letters and 2 digits.
    const characters = [
      letters[randomInt(letters.length)],
      letters[randomInt(letters.length)],
      numbers[randomInt(numbers.length)],
      numbers[randomInt(numbers.length)],
    ];

    // Shuffle the characters.
    for (let i = characters.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);

      [characters[i], characters[j]] = [
        characters[j],
        characters[i],
      ];
    }

    generatedName = `${cleanName}${characters.join("")}`;

    // Check whether this name already exists in this shop.
    exists = await Form.exists({
      shop,
      name: generatedName,
    });
  }

  return generatedName;
}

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
        .filter(isValidFormId);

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

    // Prepare original form name.
    const formName =
      typeof name === "string" && name.trim()
        ? name.trim()
        : title.trim();

    // Validate original name length before generating suffix.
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

    if (
      templateId !== null &&
      templateId !== undefined &&
      templateId !== ""
    ) {
      savedTemplateId = Number(templateId);

      if (!Number.isFinite(savedTemplateId)) {
        return Response.json(
          { success: false, message: "Invalid template ID" },
          { status: 400 }
        );
      }
    }

    await connectMongoDB();

    // Generate unique name for the new form.
    const generatedName = await generateFormName(
      formName,
      session.shop
    );

    // Create new form.
    const newForm = await Form.create({
      shop: session.shop,
      name: generatedName,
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
