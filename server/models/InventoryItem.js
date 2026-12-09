import mongoose from "mongoose";

const inventoryItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    unit: { type: String, required: true, trim: true, maxlength: 20 },
    quantity: { type: Number, required: true, min: 0 },
    minStock: { type: Number, required: true, min: 0, default: 0 }
  },
  { timestamps: true }
);

inventoryItemSchema.index({ name: 1 }, { unique: true });

export default mongoose.model("InventoryItem", inventoryItemSchema);
