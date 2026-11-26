import express from "express";
import { createRole } from "../controllers/role.js";
import { verifyAccessToken } from "../middleware/auth.js";

const router = express.Router();
const authenticateRoleCreation = (req, res, next) => {
  if (process.env.NODE_ENV === "development") return next();
  return verifyAccessToken(req, res, next);
};

router.post("/", authenticateRoleCreation, createRole);

export default router;
