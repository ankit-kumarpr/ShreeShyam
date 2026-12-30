const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { resolvePermissionsForUser, userHasPermission, userHasAllPermissions } = require("../utils/resolvePermissions");

// ─── authenticate ─────────────────────────────────────────────────────────────
/**
 * Verifies the Bearer access token, loads the user from DB,
 * resolves permissions, and attaches req.user.
 *
 * req.user shape:
 *   id, _id, name, email, phone, userType ("ADMIN"|"EMPLOYEE"),
 *   status, isSuperAdmin, permissions[], department, designation,
 *   permissionOverrides, documents, createdAt
 */
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization || "";
        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ success: false, message: "Not authorized — no token provided" });
        }

        const token = authHeader.split(" ")[1];

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
        } catch (err) {
            if (err.name === "TokenExpiredError") {
                return res.status(401).json({
                    success: false,
                    message: "Access token expired — please refresh",
                    code: "TOKEN_EXPIRED",
                });
            }
            return res.status(401).json({
                success: false,
                message: "Invalid token — please login again",
                code: "TOKEN_INVALID",
            });
        }

        if (decoded.role === "CUSTOMER") {
            return res.status(403).json({
                success: false,
                message: "Forbidden — you do not have access to this resource",
                code: "FORBIDDEN",
            });
        }

        const user = await User.findById(decoded.id)
            .select("-password")
            .populate("designation", "name permissions status")
            .populate("department",  "name status");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User belonging to this token no longer exists",
                code: "USER_NOT_FOUND",
            });
        }

        if (user.status === "BLOCKED") {
            return res.status(403).json({
                success: false,
                message: "Your account has been blocked. Please contact your admin.",
                code: "ACCOUNT_BLOCKED",
            });
        }

        if (user.status === "INACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive. Please contact your admin.",
                code: "ACCOUNT_INACTIVE",
            });
        }

        const resolved = await resolvePermissionsForUser(user);

        req.user = {
            ...user.toObject(),
            id: user._id,
            permissions: resolved.permissions,
            isSuperAdmin: resolved.isSuperAdmin,
        };

        next();
    } catch (error) {
        next(error);
    }
};

// ─── authorize ────────────────────────────────────────────────────────────────
/**
 * Gate by userType.
 * Usage: authorize("ADMIN") or authorize("ADMIN", "EMPLOYEE")
 */
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: "Not authenticated" });
        }
        if (!roles.includes(req.user.userType)) {
            return res.status(403).json({
                success: false,
                message: "Forbidden — you do not have access to this resource",
                code: "FORBIDDEN",
            });
        }
        next();
    };
};

// ─── requirePermission ────────────────────────────────────────────────────────
/**
 * Requires at least ONE of the supplied permission keys.
 * Super admins bypass the check automatically.
 *
 * Usage: requirePermission("staff.view")
 *        requirePermission("staff.view", "departments.view")  // any one is enough
 */
const requirePermission = (...keys) => {
    const required = keys.flat().filter(Boolean);
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: "Not authenticated" });
        }
        if (req.user.isSuperAdmin) return next();
        if (!required.length)       return next();
        if (userHasPermission(req.user.permissions, required)) return next();
        return res.status(403).json({
            success: false,
            message: "Forbidden — you do not have the required permission",
            code: "PERMISSION_DENIED",
            required,
        });
    };
};

// ─── requireAllPermissions ────────────────────────────────────────────────────
/**
 * Requires ALL of the supplied permission keys.
 * Super admins bypass the check automatically.
 */
const requireAllPermissions = (...keys) => {
    const required = keys.flat().filter(Boolean);
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: "Not authenticated" });
        }
        if (req.user.isSuperAdmin) return next();
        if (userHasAllPermissions(req.user.permissions, required)) return next();
        return res.status(403).json({
            success: false,
            message: "Forbidden — missing required permissions",
            code: "PERMISSION_DENIED",
            required,
        });
    };
};

module.exports = { authenticate, authorize, requirePermission, requireAllPermissions };
