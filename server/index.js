import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import DemandRecord from "./models/DemandRecord.js";
import InventoryItem from "./models/InventoryItem.js";
import WasteEntry from "./models/WasteEntry.js";

dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

const app = express();
const port = Number(process.env.PORT) || 5000;
let databaseConnection;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "20kb" }));

const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const connectToDatabase = async () => {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  if (!databaseConnection) {
    databaseConnection = mongoose.connect(process.env.MONGODB_URI)
      .then(() => console.log("Demandrader API running successfully"))
      .catch((error) => {
        databaseConnection = undefined;
        throw error;
      });
  }
  await databaseConnection;
};

app.use(asyncRoute(async (_req, _res, next) => {
  await connectToDatabase();
  next();
}));

const positiveNumber = (value) => Number.isFinite(Number(value)) && Number(value) > 0;
const nonNegativeNumber = (value) => Number.isFinite(Number(value)) && Number(value) >= 0;

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "Demandrader API running successfully" });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
});

app.get("/api/overview", asyncRoute(async (_req, res) => {
  const [items, wasteTotals, recentDemand, recentWaste] = await Promise.all([
    InventoryItem.find().sort({ name: 1 }).lean(),
    WasteEntry.aggregate([
      { $count: "entries" }
    ]),
    DemandRecord.find().sort({ serviceDate: -1 }).limit(5).lean(),
    WasteEntry.find().sort({ createdAt: -1 }).limit(5).lean()
  ]);
  const stockValue = items.reduce((sum, item) => sum + item.quantity, 0);
  res.json({
    totalItems: items.length,
    lowStock: items.filter((item) => item.quantity <= item.minStock).length,
    surplus: items.filter((item) => item.minStock > 0 && item.quantity >= item.minStock * 3).length,
    stockQuantity: stockValue,
    wasteEntries: wasteTotals[0]?.entries || 0,
    recentDemand,
    recentWaste
  });
}));

app.get("/api/inventory", asyncRoute(async (_req, res) => {
  res.json(await InventoryItem.find().sort({ name: 1 }).lean());
}));

app.post("/api/inventory", asyncRoute(async (req, res) => {
  const { name, category, unit, quantity, minStock = 0 } = req.body;
  if (![name, category, unit].every((value) => typeof value === "string" && value.trim())) {
    return res.status(400).json({ message: "Name, category, and unit are required." });
  }
  if (!nonNegativeNumber(quantity) || !nonNegativeNumber(minStock)) {
    return res.status(400).json({ message: "Quantity and minimum stock must be zero or greater." });
  }
  const item = await InventoryItem.create({
    name: name.trim(), category: category.trim(), unit: unit.trim(),
    quantity: Number(quantity), minStock: Number(minStock)
  });
  res.status(201).json(item);
}));

app.patch("/api/inventory/:id", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid inventory item ID." });
  }
  const updates = {};
  for (const field of ["name", "category", "unit"]) {
    if (typeof req.body[field] === "string" && req.body[field].trim()) updates[field] = req.body[field].trim();
  }
  for (const field of ["quantity", "minStock"]) {
    if (req.body[field] !== undefined) {
      if (!nonNegativeNumber(req.body[field])) {
        return res.status(400).json({ message: `${field} must be zero or greater.` });
      }
      updates[field] = Number(req.body[field]);
    }
  }
  const item = await InventoryItem.findByIdAndUpdate(req.params.id, updates, {
    new: true, runValidators: true
  });
  if (!item) return res.status(404).json({ message: "Inventory item not found." });
  res.json(item);
}));

app.delete("/api/inventory/:id", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid inventory item ID." });
  }
  const item = await InventoryItem.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Inventory item not found." });
  res.status(204).end();
}));

app.get("/api/demand", asyncRoute(async (_req, res) => {
  res.json(await DemandRecord.find().sort({ serviceDate: -1 }).limit(100).lean());
}));

app.post("/api/demand", asyncRoute(async (req, res) => {
  const { menuItem, quantity, serviceDate } = req.body;
  if (typeof menuItem !== "string" || !menuItem.trim() || !positiveNumber(quantity)) {
    return res.status(400).json({ message: "Menu item and a quantity greater than zero are required." });
  }
  const date = serviceDate ? new Date(serviceDate) : new Date();
  if (Number.isNaN(date.getTime())) return res.status(400).json({ message: "Service date is invalid." });
  const record = await DemandRecord.create({
    menuItem: menuItem.trim(), quantity: Number(quantity), serviceDate: date
  });
  res.status(201).json(record);
}));

app.get("/api/waste", asyncRoute(async (_req, res) => {
  res.json(await WasteEntry.find().sort({ createdAt: -1 }).limit(100).lean());
}));

app.post("/api/waste", asyncRoute(async (req, res) => {
  const { itemId, quantity, reason, notes = "" } = req.body;
  if (!mongoose.isValidObjectId(itemId)) return res.status(400).json({ message: "Choose a valid inventory item." });
  if (!positiveNumber(quantity)) return res.status(400).json({ message: "Waste quantity must be greater than zero." });
  if (!["Spoiled", "Over-prepared", "Damaged", "Other"].includes(reason)) {
    return res.status(400).json({ message: "Choose a valid waste reason." });
  }
  const session = await mongoose.startSession();
  let entry;
  try {
    await session.withTransaction(async () => {
      const item = await InventoryItem.findOneAndUpdate(
        { _id: itemId, quantity: { $gte: Number(quantity) } },
        { $inc: { quantity: -Number(quantity) } },
        { new: true, session }
      );
      if (!item) {
        const exists = await InventoryItem.exists({ _id: itemId }).session(session);
        const error = new Error(exists ? "Waste amount exceeds available stock." : "Inventory item not found.");
        error.status = exists ? 400 : 404;
        throw error;
      }
      [entry] = await WasteEntry.create([{
        item: item._id, itemName: item.name, unit: item.unit, quantity: Number(quantity),
        reason, notes: typeof notes === "string" ? notes.trim() : ""
      }], { session });
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json(entry);
}));

app.get("/api/recommendations", asyncRoute(async (_req, res) => {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  const rows = await DemandRecord.aggregate([
    { $match: { serviceDate: { $gte: cutoff } } },
    { $group: {
      _id: "$menuItem",
      average: { $avg: "$quantity" },
      deviation: { $stdDevPop: "$quantity" },
      records: { $sum: 1 },
      latest: { $max: "$serviceDate" }
    } },
    { $sort: { average: -1 } }
  ]);
  res.json(rows.map((row) => ({
    menuItem: row._id,
    averageDemand: Math.round(row.average),
    suggestedPreparation: Math.ceil(row.average + (row.deviation || 0) * 0.5),
    variability: row.average ? Math.round(((row.deviation || 0) / row.average) * 100) : 0,
    records: row.records,
    latest: row.latest
  })));
}));

app.use((err, _req, res, _next) => {
  if (err.code === 11000) return res.status(409).json({ message: "An inventory item with that name already exists." });
  if (err.name === "ValidationError") return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : "Something went wrong. Please try again." });
});

export default app;

const isDirectExecution = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectExecution && process.env.VERCEL !== "1") {
  connectToDatabase()
    .then(() => app.listen(port, () => console.log(`Listening on http://localhost:${port}`)))
    .catch((error) => {
      console.error("Could not start Demandrader API:", error.message);
      process.exitCode = 1;
    });
}
