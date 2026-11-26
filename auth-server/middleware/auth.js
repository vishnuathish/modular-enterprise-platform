import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "../models/user.js";
import UserSession from "../models/tokens.js";

export const verifyAccessToken = async (req, res, next) => {
  try {
    const token = req.cookies?.access_token;
    if (!token) return res.status(401).json({ success: false, message: "Authentication required" });
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const session = await UserSession.findOne({
      userId: payload.sub,
      sessionId: payload.sessionId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });
    if (!session) return res.status(401).json({ success: false, message: "Session revoked or expired" });
    await UserSession.updateOne({ _id: session._id }, { lastUsedAt: new Date() });
    const user = await User.findById(payload.sub).select("-password");
    if (!user || !user.isActive) return res.status(401).json({ success: false, message: "Invalid session" });
    req.user = user;
    req.auth = payload;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Session expired" });
  }
};

export const requireModule = (moduleName) => (req, res, next) => {
  if (!req.user.hasAccessFor?.includes(moduleName)) {
    return res.status(403).json({ success: false, message: `No permission to access ${moduleName}` });
  }
  next();
};

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
