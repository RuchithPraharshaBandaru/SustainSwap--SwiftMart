import mongoose from "mongoose";

const coinLedgerSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  type: {
    type: String,
    enum: ["reserve", "release", "spend", "earn", "refund"],
    required: true,
  },
  refId: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
});

// Prevent duplicate coin operations for the same order/reference and type
coinLedgerSchema.index({ refId: 1, type: 1 }, { unique: true });
coinLedgerSchema.index({ userId: 1, createdAt: -1 });

const CoinLedger = mongoose.model("CoinLedger", coinLedgerSchema);

export default CoinLedger;
