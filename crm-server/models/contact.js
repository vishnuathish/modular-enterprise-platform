const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  company: { type: String, trim: true },
  status: { type: String, enum: ["LEAD", "PROSPECT", "CUSTOMER"], default: "LEAD" },
}, { timestamps: true });

module.exports = mongoose.models.Contact || mongoose.model("Contact", contactSchema);
