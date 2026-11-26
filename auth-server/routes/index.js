import express from "express";
import userRoutes from "./user.js";
import roleRoutes from "./role.js";

const router = express.Router();

router.use("/users", userRoutes);
router.use("/roles", roleRoutes);

export default router;