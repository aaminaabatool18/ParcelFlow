const mongoose = require("mongoose");

const PARCEL_STATUSES = ["Pending", "Picked Up", "In Transit", "Delivered"];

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
      required: true,
      enum: PARCEL_STATUSES
    },

    parcelDetails: {
      weight: {
        type: Number,
        required: true,
        min: 0.01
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

// Speeds up the statistics page, which counts parcels by status
parcelSchema.index({ status: 1 });

// Speeds up finding the parcels at one branch with a given status
parcelSchema.index({ currentBranchId: 1, status: 1 });

module.exports = mongoose.model("Parcel", parcelSchema);
module.exports.PARCEL_STATUSES = PARCEL_STATUSES;