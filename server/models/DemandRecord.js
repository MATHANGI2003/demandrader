import mongoose from "mongoose";

const demandRecordSchema = new mongoose.Schema(
  {
    menuItem: { type: String, required: true, trim: true, maxlength: 100 },
    quantity: { type: Number, required: true, min: 1 },
    serviceDate: { type: Date, required: true, default: Date.now }
  },
  { timestamps: true }
);

demandRecordSchema.index({ serviceDate: -1 });

export default mongoose.model("DemandRecord", demandRecordSchema);
