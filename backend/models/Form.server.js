import mongoose from "mongoose";

const { Schema } = mongoose;

const formSchema = new Schema(
  {
    // Shopify store that owns this form
    shop: {
      type: String,
      required: true,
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
    // null means the form wasn't created from a predefined template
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

  { timestamps: true },
);
// Prevent model recompilation during development hot reloads
//mongoose.models.Form means : Check karo ki Form model pehle se registered hai ya nahi.
const Form = mongoose.models.Form || mongoose.model("Form", formSchema);

export default Form;
