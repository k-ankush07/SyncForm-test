
import mongoose from "mongoose";

const generateUniqueId = (length = 16) => {
    const charset =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

    let uniqueId = "";

    for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * charset.length);
        uniqueId += charset[randomIndex];
    }

    return uniqueId;
};

const { Schema } = mongoose;

const formSchema = new Schema(
    {
        // Shopify store that owns this form
        shop: {
            type: String,
            required: true,
            index: true,
        },

        // Unique random ID for every form
        formId: {
            type: String,
            unique: true,
            index: true,
            default: () => generateUniqueId(16),
        },

        // Merchant's form title
        title: {
            type: String,
            required: true,
            trim: true,
        },

        // Merchant-editable form name
        name: {
            type: String,
            trim: true,
            maxlength: 30,
            default: function () {
                return this.title;
            },
        },

        // Original predefined template ID
        templateId: {
            type: Number,
            default: null,
        },

        // Current form status
        status: {
            type: String,
            enum: ["draft", "published"],
            default: "published",
        },

        // Complete FormEditor configuration
        formData: {
            type: Schema.Types.Mixed,
            default: () => ({
                pages: [],
                header: {},
                footer: {},
                formSettings: {},
            }),
        },
    },
    { timestamps: true }
);

// Prevent model recompilation during development hot reloads
const Form =
    mongoose.models.Form || mongoose.model("Form", formSchema);

export default Form;
