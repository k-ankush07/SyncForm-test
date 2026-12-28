
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

export async function action({ request }) {
    try {
        // 1. Authenticate the Shopify merchant.
        const { session } = await authenticate.admin(request);

        // 2. Read the submitted Excel-converted JSON.
        const body = await request.json();
        const { forms } = body;

        if (!Array.isArray(forms) || forms.length === 0) {
            return Response.json(
                { success: false, message: "No forms provided for import" },
                { status: 400 }
            );
        }

        // 3. Limit the number of forms per import.
        if (forms.length > 100) {
            return Response.json(
                {
                    success: false,
                    message: "You can import a maximum of 100 forms at once",
                },
                { status: 400 }
            );
        }

        // 4. Validate every form before saving anything.
        const documents = [];

        for (let index = 0; index < forms.length; index++) {
            const form = forms[index];

            if (!form || typeof form !== "object" || Array.isArray(form)) {
                return Response.json(
                    {
                        success: false,
                        message: `Invalid form data at position ${index + 1}`,
                    },
                    { status: 400 }
                );
            }

            const title =
                typeof form.title === "string" ? form.title.trim() : "";

            const name =
                typeof form.name === "string" && form.name.trim()
                    ? form.name.trim()
                    : title;

            const formData = form.formData;

            if (!title) {
                return Response.json(
                    {
                        success: false,
                        message: `Form ${index + 1}: title is required`,
                    },
                    { status: 400 }
                );
            }

            if (name.length > 30) {
                return Response.json(
                    {
                        success: false,
                        message: `Form ${index + 1}: name cannot exceed 30 characters`,
                    },
                    { status: 400 }
                );
            }

            if (
                !formData ||
                typeof formData !== "object" ||
                Array.isArray(formData)
            ) {
                return Response.json(
                    {
                        success: false,
                        message: `Form ${index + 1}: invalid form configuration`,
                    },
                    { status: 400 }
                );
            }

            const templateId =
                form.templateId == null || form.templateId === ""
                    ? null
                    : Number(form.templateId);

            if (templateId !== null && !Number.isFinite(templateId)) {
                return Response.json(
                    {
                        success: false,
                        message: `Form ${index + 1}: invalid template ID`,
                    },
                    { status: 400 }
                );
            }

            documents.push({
                shop: session.shop,
                title,
                name,
                templateId,
                status: "draft",
                formData,
            });
        }

        // 5. Connect to MongoDB.
        await connectMongoDB();

        // 6. Save all imported forms.
        // Mongoose generates fresh formId values and timestamps.
        const importedForms = await Form.insertMany(documents);

        // 7. Return imported form information.
        return Response.json(
            {
                success: true,
                message: `${importedForms.length} forms imported successfully`,
                importedCount: importedForms.length,
                forms: importedForms.map((form) => ({
                    formId: form.formId,
                    name: form.name,
                    title: form.title,
                    status: form.status,
                    createdAt: form.createdAt,
                })),
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("Import forms error:", error);

        return Response.json(
            {
                success: false,
                message: "Unable to import forms",
            },
            { status: 500 }
        );
    }
}
