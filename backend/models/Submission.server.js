import mongoose from "mongoose";

const { Schema } = mongoose;

const submissionSchema = new Schema(
  {
    // Shopify store that owns this submission
    shop: {
      type: String,
      required: true,
      index: true,
    },

    // Reference to the Form document
    formId: {
      type: Schema.Types.ObjectId,
      ref: "Form",
      required: true,
      index: true,
    },

    // Customer's submitted answers, stored using field IDs
    answers: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },

    // Tags generated from fixed and answer-based tag settings
    tags: {
      fixed: {
        type: [String],
        default: [],
      },

      answerBased: {
        type: [String],
        default: [],
      },
    },

    // Shopify customer ID, if a customer is identified or created
    customerId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Reuse the existing model during development hot reloads
const Submission =
  mongoose.models.Submission || mongoose.model("Submission", submissionSchema);

export default Submission;
