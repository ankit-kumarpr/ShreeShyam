const Designation = require("../models/Designation");
const { ALL_PERMISSION_KEYS, sanitizePermissionList } = require("../constants/permissions");

/**
 * Resolve the effective permission list for any user (ADMIN or EMPLOYEE).
 *
 * ADMIN + isSuperAdmin=true  → all permissions, bypass everything.
 * ADMIN (no designation, no overrides, isSuperAdmin undefined/null)
 *                            → auto-promoted to super admin.
 * ADMIN with designation     → treated same as EMPLOYEE (designation-based).
 * EMPLOYEE                   → designation template ± permissionOverrides.
 *
 * Returns:
 *   { permissions, isSuperAdmin, designationId, base, grant, deny }
 */
const resolvePermissionsForUser = async (user) => {
    if (!user) {
        return { permissions: [], isSuperAdmin: false, designationId: null, base: [], grant: [], deny: [] };
    }

    const isAdmin    = user.userType === "ADMIN";
    const grant      = sanitizePermissionList(user.permissionOverrides?.grant || []);
    const deny       = sanitizePermissionList(user.permissionOverrides?.deny  || []);
    const hasDesig   = Boolean(user.designation);
    const hasOverride = grant.length > 0 || deny.length > 0;

    // Super-admin shortcut:
    // 1. Explicitly flagged, OR
    // 2. Is ADMIN with no designation and no overrides (first-time / bare admin)
    const shouldBeSuper =
        isAdmin &&
        (user.isSuperAdmin === true || (user.isSuperAdmin == null && !hasDesig && !hasOverride));

    if (shouldBeSuper) {
        // Auto-persist the flag so we don't re-evaluate every request
        if (user.isSuperAdmin !== true && typeof user.save === "function") {
            user.isSuperAdmin = true;
            try { await user.save(); } catch { /* ignore */ }
        }
        return {
            permissions: [...ALL_PERMISSION_KEYS],
            isSuperAdmin: true,
            designationId: user.designation?._id ?? user.designation ?? null,
            base: [],
            grant: [],
            deny: [],
        };
    }

    // Designation-based resolution (EMPLOYEE or restricted ADMIN)
    let base = [];
    if (hasDesig) {
        const desig =
            user.designation?.permissions != null
                ? user.designation
                : await Designation.findById(user.designation).select("permissions name").lean();
        base = sanitizePermissionList(desig?.permissions || []);
    }

    const set = new Set([...base, ...grant]);
    for (const d of deny) set.delete(d);

    return {
        permissions:   [...set],
        isSuperAdmin:  false,
        designationId: user.designation?._id ?? user.designation ?? null,
        base,
        grant,
        deny,
    };
};

/**
 * Returns true if permissionList contains at least one of the required keys.
 * Pass a string or array of strings for `required`.
 */
const userHasPermission = (permissionList, required) => {
    if (!required) return true;
    const list = Array.isArray(permissionList) ? permissionList : [];
    return Array.isArray(required)
        ? required.some((k) => list.includes(k))
        : list.includes(required);
};

/** Returns true only if permissionList contains ALL of the required keys. */
const userHasAllPermissions = (permissionList, requiredKeys) => {
    const list = Array.isArray(permissionList) ? permissionList : [];
    return (requiredKeys || []).every((k) => list.includes(k));
};

module.exports = { resolvePermissionsForUser, userHasPermission, userHasAllPermissions };
