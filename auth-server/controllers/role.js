import crypto from "crypto";
import Role from "../models/roleAndPermissions.js";
import User from "../models/user.js";
import { AppError, sendError, sendSuccess } from "../utils/response.js";

const allowedRoles = ["ADMIN", "EMPLOYEE", "EMPLOYER", "MANAGER"];
const allowedPermissions = ["CREATE", "DELETE", "EDIT", "VIEW"];
const allowedModules = ["CRM", "RECRUITMENT", "FINANCE", "ERP"];

const hasAdminRole = async (user) => {
  const roleIds = (user.roleAndPermissonId || [])
    .map((assignment) => assignment.roleAndPermissoinId)
    .filter(Boolean);
  if (!roleIds.length) return false;
  return Boolean(await Role.exists({ _id: { $in: roleIds }, role: "ADMIN" }));
};

const hasBootstrapKey = (providedKey, configuredKey) => {
  if (typeof providedKey !== "string" || !configuredKey) return false;
  const provided = Buffer.from(providedKey);
  const configured = Buffer.from(configuredKey);
  return provided.length === configured.length && crypto.timingSafeEqual(provided, configured);
};

export const createRole = async (req, res) => {
  try {
    const { role, permissions, moduleName } = req.body || {};
    const normalizedRole = typeof role === "string" ? role.trim().toUpperCase() : "";
    const normalizedPermissions = Array.isArray(permissions)
      ? [...new Set(permissions.map((permission) =>
        typeof permission === "string" ? permission.trim().toUpperCase() : ""
      ))]
      : null;
    const normalizedModule = typeof moduleName === "string" ? moduleName.trim().toUpperCase() : moduleName;

    if (!allowedRoles.includes(normalizedRole)) {
      throw new AppError(`role must be one of: ${allowedRoles.join(", ")}`);
    }
    if (
      normalizedPermissions === null ||
      normalizedPermissions.some((permission) => !allowedPermissions.includes(permission))
    ) {
      throw new AppError(`permissions must be an array containing only: ${allowedPermissions.join(", ")}`);
    }
    if (normalizedModule !== undefined && !allowedModules.includes(normalizedModule)) {
      throw new AppError(`moduleName must be one of: ${allowedModules.join(", ")}`);
    }

    const isLocalDevelopmentRequest =
      process.env.NODE_ENV === "development" &&
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip);
    const isAdmin = req.user ? await hasAdminRole(req.user) : false;

    if (!req.user && (!isLocalDevelopmentRequest || normalizedRole === "ADMIN")) {
      throw new AppError("Authentication required to create this role", 401);
    }

    if (!isAdmin) {
      if (!req.user && isLocalDevelopmentRequest) {
        const roleRecord = await Role.create({
          role: normalizedRole,
          permissions: normalizedPermissions,
          ...(normalizedModule ? { moduleName: normalizedModule } : {}),
        });
        return sendSuccess(res, { role: roleRecord }, "Role created for local development", 201);
      }

      const activeAdminRoleIds = await Role.find({ role: "ADMIN" }).distinct("_id");
      const activeAdminExists = activeAdminRoleIds.length > 0 && await User.exists({
        isActive: true,
        "roleAndPermissonId.roleAndPermissoinId": { $in: activeAdminRoleIds.map(String) },
      });
      const validBootstrap = !activeAdminExists &&
        normalizedRole === "ADMIN" &&
        hasBootstrapKey(req.get("x-admin-bootstrap-key"), process.env.ADMIN_BOOTSTRAP_KEY);

      if (!validBootstrap) {
        throw new AppError("Administrator access required", 403);
      }

      const createdAdminRole = await Role.create({
        role: normalizedRole,
        permissions: normalizedPermissions,
        ...(normalizedModule ? { moduleName: normalizedModule } : {}),
      });
      req.user.roleAndPermissonId.push({
        roleAndPermissoinId: String(createdAdminRole._id),
      });
      await req.user.save();
      return sendSuccess(res, { role: createdAdminRole }, "Initial administrator role created and assigned", 201);
    }

    const createdRole = await Role.create({
      role: normalizedRole,
      permissions: normalizedPermissions,
      ...(normalizedModule ? { moduleName: normalizedModule } : {}),
    });
    return sendSuccess(res, { role: createdRole }, "Role created", 201);
  } catch (error) {
    return sendError(res, error);
  }
};
