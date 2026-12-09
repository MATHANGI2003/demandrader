import mongoose from "mongoose";

const wasteEntrySchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", required: true },
    itemName: { type: String, required: true },
    unit: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0.01 },
    reason: {
      type: String,
      required: true,
      enum: ["Spoiled", "Over-prepared", "Damaged", "Other"]
    },
    notes: { type: String, trim: true, maxlength: 300, default: "" }
  },
  { timestamps: true }
);

wasteEntrySchema.index({ createdAt: -1 });

export default mongoose.model("WasteEntry", wasteEntrySchema);
