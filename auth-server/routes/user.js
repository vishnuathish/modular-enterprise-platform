import express from "express";
import { signIn, signUp, me, refresh, logout, moduleAccess } from "../controllers/user.js";
import { verifyAccessToken } from "../middleware/auth.js";

const router = express.Router();

router.post("/signIn", signIn);
router.post("/signUp", signUp);
// router.get("/me", verifyAccessToken, me);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.post("/module-access", ...moduleAccess);

export default router;