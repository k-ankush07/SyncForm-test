
import mongoose from "mongoose";

const { Schema } = mongoose;

// --------------------------------------------------
// Shopify staff information
// --------------------------------------------------

const staffSchema = new Schema(
  {
    id: {
      type: String,
      default: null,
    },

    name: {
      type: String,
      default: "Unknown staff member",
    },

    email: {
      type: String,
      default: null,
    },
  },
  {
    _id: false,
  },
);

// --------------------------------------------------
// Notes schema
// --------------------------------------------------

const notesSchema = new Schema(
  {
    text: {
      type: String,
      default: "",
    },

    updatedBy: {
      type: staffSchema,
      default: null,
    },

    updatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

// --------------------------------------------------
// Comments schema
// --------------------------------------------------

const commentSchema = new Schema({
  text: {
    type: String,
    required: true,
    trim: true,
  },

  author: {
    type: staffSchema,
    required: true,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// --------------------------------------------------
// Main submission schema
// --------------------------------------------------

const submissionSchema = new Schema(
  {
    // Shopify store that owns this submission
    shop: {
      type: String,
      required: true,
      index: true,
    },

    // Submission read status
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },

    // UUID reference to the original Form document
    formId: {
      type: String,
      required: true,
      index: true,
    },

    // Original form title (preserved if form is deleted)
    formTitle: {
      type: String,
      default: "Untitled form",
    },

    // Merchant-editable form name (preserved if form is deleted)
    formName: {
      type: String,
      default: "",
    },

    fields: [
      {
        fieldId: {
          type: String,
          required: true,
        },
        label: {
          type: String,
          default: "",
        },
        type: {
          type: String,
          default: "unknown",
        },
        options: {
          type: [mongoose.Schema.Types.Mixed],
          default: [],
        },
        required: {
          type: Boolean,
          default: false,
        },
      },
    ],

    // Customer's submitted answers
    answers: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },

    // Customer IP address
    ipAddress: {
      type: String,
      default: null,
    },

    // Automatically generated tags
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

    // Shopify customer ID
    customerId: {
      type: String,
      default: null,
    },

    // Staff notes
    notes: {
      type: notesSchema,
      default: () => ({
        text: "",
      }),
    },

    // Staff comments / timeline
    comments: {
      type: [commentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

// --------------------------------------------------
// Reuse existing model during development
// --------------------------------------------------

const Submission =
  mongoose.models.Submission ||
  mongoose.model("Submission", submissionSchema);

export default Submission;
