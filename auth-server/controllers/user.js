import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "../models/user.js";
import UserSession from "../models/tokens.js";
import { emailRegex, passwordRegex } from "../utils/validation.js";
import { AppError, sendSuccess, sendError } from "../utils/response.js";
import { hashToken, verifyAccessToken } from "../middleware/auth.js";

const accessCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
  maxAge: 15 * 60 * 1000,
};

const refreshCookie = { ...accessCookie, maxAge: 7 * 24 * 60 * 60 * 1000 };

const signIn = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!emailRegex.test(email || "") || !password) throw new AppError("Valid email and password are required");
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.password))) {
      throw new AppError("Invalid email or password", 401);
    }
    const sessionId = crypto.randomUUID();
    const refreshToken = crypto.randomBytes(48).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await UserSession.create({
      userId: user._id,
      refreshTokenHash: hashToken(refreshToken),
      sessionId,
      expiresAt,
      deviceName: req.get("user-agent") || "Unknown",
      ipAddress: req.ip,
    });
    const accessToken = jwt.sign(
      { sub: String(user._id), sessionId },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: "15m", issuer: "enterprise-auth", audience: "enterprise-platform" }
    );
    const signedRefreshToken = jwt.sign(
      { sub: String(user._id), sessionId, type: "refresh" },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: "7d", issuer: "enterprise-auth", audience: "enterprise-platform" }
    ) + "." + refreshToken;
    res.cookie("access_token", accessToken, accessCookie);
    res.cookie("refresh_token", signedRefreshToken, refreshCookie);
    sendSuccess(res, {
      user: { id: user._id, name: user.name, email: user.email, hasAccessFor: user.hasAccessFor },
    }, "Signed in successfully");
  } catch (error) {
    sendError(res, error);
  }
};

const signUp = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !emailRegex.test(email.trim()) ||
      typeof password !== "string" ||
      !passwordRegex.test(password)
    ) {
      throw new AppError("Name, valid email, and a strong password are required");
    }
    const normalizedEmail = email.toLowerCase().trim();
    if (await User.exists({ email: normalizedEmail })) throw new AppError("Email already registered", 409);
    let user;
    try {
      user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: await bcrypt.hash(password, 12),
        roleAndPermissonId: [],
        hasAccessFor: ["CRM"],
        isActive: true,
      });
    } catch (error) {
      if (error.code === 11000) throw new AppError("Email already registered", 409);
      throw error;
    }
    sendSuccess(res, {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        roleAndPermissonId: user.roleAndPermissonId,
        hasAccessFor: user.hasAccessFor,
        isActive: user.isActive,
      },
    }, "Account created", 201);
  } catch (error) {
    sendError(res, error);
  }
};

const me = async (req, res) => {
  sendSuccess(res, { user: {
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    hasAccessFor: req.user.hasAccessFor,
  } });
};

const refresh = async (req, res) => {
  try {
    const combined = req.cookies?.refresh_token;
    if (!combined) throw new AppError("Refresh token required", 401);
    const separator = combined.lastIndexOf(".");
    const payload = jwt.verify(combined.slice(0, separator), process.env.JWT_REFRESH_SECRET, {
      issuer: "enterprise-auth",
      audience: "enterprise-platform",
    });
    const rawRefreshToken = combined.slice(separator + 1);
    const session = await UserSession.findOne({
      sessionId: payload.sessionId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });
    if (!session || session.refreshTokenHash !== hashToken(rawRefreshToken)) throw new AppError("Refresh token revoked", 401);

    await UserSession.updateOne({ _id: session._id }, { isRevoked: true });
    const user = await User.findById(payload.sub).select("-password");
    if (!user || !user.isActive) throw new AppError("Invalid session", 401);
    const nextSessionId = crypto.randomUUID();
    const nextRaw = crypto.randomBytes(48).toString("hex");
    await UserSession.create({
      userId: user._id,
      refreshTokenHash: hashToken(nextRaw),
      sessionId: nextSessionId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      lastUsedAt: new Date(),
      deviceName: req.get("user-agent"),
      ipAddress: req.ip,
    });
    const accessToken = jwt.sign(
      { sub: String(user._id), sessionId: nextSessionId },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: "15m", issuer: "enterprise-auth", audience: "enterprise-platform" }
    );
    const refreshToken = jwt.sign(
      { sub: String(user._id), sessionId: nextSessionId, type: "refresh" },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: "7d", issuer: "enterprise-auth", audience: "enterprise-platform" }
    ) + "." + nextRaw;
    res.cookie("access_token", accessToken, accessCookie);
    res.cookie("refresh_token", refreshToken, refreshCookie);
    sendSuccess(res, { user: { id: user._id, name: user.name, email: user.email, hasAccessFor: user.hasAccessFor } }, "Session refreshed");
  } catch (error) {
    sendError(res, error);
  }
};

const logout = async (req, res) => {
  const combined = req.cookies?.refresh_token;
  if (combined) {
    try {
      const separator = combined.lastIndexOf(".");
      const payload = jwt.verify(combined.slice(0, separator), process.env.JWT_REFRESH_SECRET);
      await UserSession.updateOne({ sessionId: payload.sessionId }, { isRevoked: true });
    } catch {}
  }
  res.clearCookie("access_token", accessCookie);
  res.clearCookie("refresh_token", refreshCookie);
  sendSuccess(res, {}, "Signed out");
};

const moduleAccess = [
  verifyAccessToken,
  (req, res) => {
    if (req.body?.module !== "CRM") return sendError(res, new AppError("Unknown module", 400));
    if (!req.user.hasAccessFor?.includes("CRM")) return sendError(res, new AppError("No permission to access CRM", 403));
    const moduleToken = jwt.sign(
      { sub: String(req.user._id), module: "CRM", sessionId: req.auth.sessionId },
      process.env.JWT_MODULE_SECRET || process.env.JWT_ACCESS_SECRET,
      { expiresIn: "5m", issuer: "enterprise-auth", audience: "crm" }
    );
    res.cookie("crm_session", moduleToken, { ...accessCookie, maxAge: 5 * 60 * 1000 });
    sendSuccess(res, { redirectUrl: process.env.CRM_CLIENT_URL || "http://localhost:3002" });
  },
];

export { signIn, signUp, me, refresh, logout, moduleAccess };
