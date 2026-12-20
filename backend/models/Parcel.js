
const mongoose = require("mongoose");

const trackingHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    branchNameSnapshot: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      required: true
    },
    remarks: {
      type: String,
      default: ""
    }
  },
  { _id: false }
);

const parcelSchema = new mongoose.Schema(
  {
    trackingNumber: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    currentBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    status: {
      type: String,
      required: true
    },

    parcelDetails: {
      weight: {
        type: Number,
        required: true
      },
      category: {
        type: String,
        required: true
      },
      description: {
        type: String,
        default: ""
      }
    },

    trackingHistory: {
      type: [trackingHistorySchema],
      default: []
    }
  },
  {
    timestamps: true,
    collection: "parcels"
  }
);

module.exports = mongoose.model("Parcel", parcelSchema);
