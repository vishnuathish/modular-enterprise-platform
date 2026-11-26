const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const dotenv = require("dotenv");

dotenv.config();
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: (origin, callback) => {
    const allowed = (process.env.CORS_ORIGINS || "http://localhost:3002").split(",");
    callback(null, !origin || allowed.includes(origin));
  },
  credentials: true,
}));

const Contact = require("./models/contact");

const requireCRM = (req, res, next) => {
  try {
    const token = req.cookies.crm_session;
    if (!token) return res.status(401).json({ success: false, message: "CRM authentication required" });
    const payload = jwt.verify(token, process.env.JWT_MODULE_SECRET || process.env.JWT_ACCESS_SECRET, {
      issuer: "enterprise-auth",
      audience: "crm",
    });
    if (payload.module !== "CRM") return res.status(403).json({ success: false, message: "CRM permission required" });
    req.crmUserId = payload.sub;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "CRM session expired" });
  }
};

app.get("/api/crm/me", requireCRM, (req, res) => {
  res.json({ success: true, data: { userId: req.crmUserId, module: "CRM" } });
});

app.post("/api/crm/logout", (req, res) => {
  res.clearCookie("crm_session", { httpOnly: true, sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  res.json({ success: true, message: "CRM session closed" });
});

app.get("/api/crm/contacts", requireCRM, async (req, res) => {
  const contacts = await Contact.find({ ownerId: req.crmUserId }).sort({ createdAt: -1 });
  res.json({ success: true, data: contacts });
});

app.post("/api/crm/contacts", requireCRM, async (req, res) => {
  const contact = await Contact.create({ ...req.body, ownerId: req.crmUserId });
  res.status(201).json({ success: true, data: contact });
});

app.delete("/api/crm/contacts/:id", requireCRM, async (req, res) => {
  await Contact.findOneAndDelete({ _id: req.params.id, ownerId: req.crmUserId });
  res.json({ success: true, message: "Contact deleted" });
});

const start = async () => {
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
  const port = process.env.PORT || 3003;
  app.listen(port, () => console.log(`CRM server running on port ${port}`));
};

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
