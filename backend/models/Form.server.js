
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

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
      default: () => randomUUID(),
      index: true,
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
      default: "draft",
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
const Form = mongoose.models.Form || mongoose.model("Form", formSchema);

export default Form;
