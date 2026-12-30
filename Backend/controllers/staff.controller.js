const mongoose = require("mongoose");
const User = require("../models/User");
const Designation = require("../models/Designation");
const Department = require("../models/Department");
const { PERMISSION_GROUPS, ALL_PERMISSION_KEYS, sanitizePermissionList } = require("../constants/permissions");
const { resolvePermissionsForUser } = require("../utils/resolvePermissions");
const { toDocumentMeta, removeLocalFile } = require("../config/upload");

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Strip sensitive fields and attach resolved permissions to a user object.
 */
const publicEmployee = (user, resolved) => {
    const obj = typeof user.toObject === "function" ? user.toObject() : { ...user };
    delete obj.password;
    delete obj.refreshToken;
    return {
        ...obj,
        permissions:  resolved?.permissions ?? [],
        isSuperAdmin: Boolean(resolved?.isSuperAdmin ?? obj.isSuperAdmin),
        effective: {
            base:  resolved?.base  ?? [],
            grant: resolved?.grant ?? obj.permissionOverrides?.grant ?? [],
            deny:  resolved?.deny  ?? obj.permissionOverrides?.deny  ?? [],
        },
    };
};

const parseJsonField = (value, fallback) => {
    if (value == null || value === "") return fallback;
    if (typeof value === "object") return value;
    try { return JSON.parse(value); } catch { return fallback; }
};

const parseDocumentNames = (body) => {
    let names = body.documentNames;
    if (typeof names === "string") {
        try {
            const parsed = JSON.parse(names);
            names = Array.isArray(parsed) ? parsed : [names];
        } catch {
            names = [names];
        }
    }
    if (!Array.isArray(names)) names = names != null ? [names] : [];
    return names.map((n) => String(n || "").trim());
};

const buildDocsFromUpload = (req) => {
    const files = req.files?.documents || [];
    const names = parseDocumentNames(req.body);
    return files.map((file, idx) => {
        const meta = toDocumentMeta(file, "employees");
        return { name: names[idx] || meta.originalName || `Document ${idx + 1}`, ...meta };
    });
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/**
 * @desc  Get the full permission catalog (groups + flat key list)
 * @route GET /api/v1/admin/staff/permissions/catalog
 */
const getPermissionCatalog = (req, res) => {
    res.status(200).json({
        success: true,
        data: { groups: PERMISSION_GROUPS, keys: ALL_PERMISSION_KEYS },
    });
};

/**
 * @desc  List employees (EMPLOYEE userType only) with pagination + filters
 * @route GET /api/v1/admin/staff
 */
const listStaff = async (req, res, next) => {
    try {
        const page       = Math.max(1, parseInt(req.query.page,  10) || 1);
        const limit      = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
        const search     = String(req.query.search      || "").trim();
        const status     = String(req.query.status      || "").trim();
        const department = String(req.query.department  || "").trim();
        const designation = String(req.query.designation || "").trim();
        const city       = String(req.query.city        || "").trim();

        // Always filter to EMPLOYEE userType only
        const filter = { userType: "EMPLOYEE" };

        if (status && ["ACTIVE", "INACTIVE", "BLOCKED"].includes(status)) {
            filter.status = status;
        }
        if (department && mongoose.Types.ObjectId.isValid(department)) {
            filter.department = department;
        }
        if (designation && mongoose.Types.ObjectId.isValid(designation)) {
            filter.designation = designation;
        }
        if (city) {
            filter["address.city"] = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        }
        if (search) {
            const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = [
                { name: re },
                { email: re },
                { phone: re },
                { "address.city": re },
                { "address.locality": re },
            ];
        }

        const total = await User.countDocuments(filter);
        const rows  = await User.find(filter)
            .select("-password -refreshToken")
            .populate("department",  "name status")
            .populate("designation", "name permissions status")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const data = [];
        for (const row of rows) {
            const resolved = await resolvePermissionsForUser(row);
            data.push(publicEmployee(row, resolved));
        }

        return res.status(200).json({
            success: true,
            data,
            pagination: {
                page,
                limit,
                total,
                pages: Math.max(1, Math.ceil(total / limit)),
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Get a single employee by ID
 * @route GET /api/v1/admin/staff/:id
 */
const getStaffById = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid employee ID" });
        }

        const user = await User.findOne({ _id: req.params.id, userType: "EMPLOYEE" })
            .select("-password -refreshToken")
            .populate("department",  "name status")
            .populate("designation", "name permissions status");

        if (!user) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        const resolved = await resolvePermissionsForUser(user);
        return res.status(200).json({ success: true, data: publicEmployee(user, resolved) });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Create a new employee
 * @route POST /api/v1/admin/staff
 * @note  department and designation are required for employees
 */
const createStaff = async (req, res, next) => {
    try {
        const body = req.body || {};

        const name        = String(body.name        || "").trim();
        const email       = String(body.email       || "").toLowerCase().trim();
        const phone       = String(body.phone       || "").trim();
        const password    = String(body.password    || "");
        const address     = parseJsonField(body.address, {});
        const department  = body.department  || null;
        const designation = body.designation || null;
        const status      = body.status;

        // ── Required field checks ──
        if (!name || !email || !phone || !password) {
            return res.status(400).json({ success: false, message: "name, email, phone, and password are required" });
        }

        if (!address?.city || !address?.state || !address?.pincode || !address?.locality || !address?.street) {
            return res.status(400).json({ success: false, message: "Address fields required: street, locality, city, state, pincode" });
        }

        // Department and designation are mandatory for employees
        if (!department || !mongoose.Types.ObjectId.isValid(department)) {
            return res.status(400).json({ success: false, message: "A valid department is required for employees" });
        }
        if (!designation || !mongoose.Types.ObjectId.isValid(designation)) {
            return res.status(400).json({ success: false, message: "A valid designation is required for employees" });
        }

        // ── Validate department exists and is active ──
        const dept = await Department.findById(department);
        if (!dept) {
            return res.status(400).json({ success: false, message: "Department not found" });
        }
        if (dept.status !== "ACTIVE") {
            return res.status(400).json({ success: false, message: "Cannot assign employee to an inactive department" });
        }

        // ── Validate designation exists, is active, and belongs to that department ──
        const desig = await Designation.findById(designation);
        if (!desig) {
            return res.status(400).json({ success: false, message: "Designation not found" });
        }
        if (desig.status !== "ACTIVE") {
            return res.status(400).json({ success: false, message: "Cannot assign employee to an inactive designation" });
        }
        if (String(desig.department) !== String(department)) {
            return res.status(400).json({ success: false, message: "Designation does not belong to the selected department" });
        }

        // ── Duplicate check ──
        const existing = await User.findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            return res.status(409).json({ success: false, message: "An account with that email or phone already exists" });
        }

        // ── Build permission overrides (optional) ──
        const grant = sanitizePermissionList(parseJsonField(body.grant, []));
        const deny  = sanitizePermissionList(parseJsonField(body.deny,  []));

        const documents = buildDocsFromUpload(req);

        const employee = await User.create({
            name,
            email,
            phone,
            password,
            address: {
                street:   String(address.street).trim(),
                locality: String(address.locality).trim(),
                city:     String(address.city).trim(),
                state:    String(address.state).trim(),
                pincode:  String(address.pincode).trim(),
                landmark: address.landmark ? String(address.landmark).trim() : "",
            },
            userType:    "EMPLOYEE",
            isSuperAdmin: false,           // employees are never super admin
            status:       ["ACTIVE", "INACTIVE", "BLOCKED"].includes(status) ? status : "ACTIVE",
            department,
            designation,
            permissionOverrides: { grant, deny },
            documents,
            createdBy: req.user._id,
        });

        const populated = await User.findById(employee._id)
            .select("-password -refreshToken")
            .populate("department",  "name status")
            .populate("designation", "name permissions status");

        const resolved = await resolvePermissionsForUser(populated);

        return res.status(201).json({
            success: true,
            message: "Employee created successfully",
            data: publicEmployee(populated, resolved),
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Update an employee's profile / assignment / status
 * @route PATCH /api/v1/admin/staff/:id
 */
const updateStaff = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid employee ID" });
        }

        const user = await User.findOne({ _id: req.params.id, userType: "EMPLOYEE" });
        if (!user) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        const body = req.body || {};

        if (body.name)     user.name  = String(body.name).trim();
        if (body.phone)    user.phone = String(body.phone).trim();
        if (body.password) user.password = String(body.password);

        const address = parseJsonField(body.address, null);
        if (address) {
            user.address = {
                city:     address.city     ?? user.address.city,
                state:    address.state    ?? user.address.state,
                pincode:  address.pincode  ?? user.address.pincode,
                locality: address.locality ?? user.address.locality,
                street:   address.street   ?? user.address.street,
                landmark: address.landmark ?? user.address.landmark ?? "",
            };
        }

        // Re-assign department — validate it exists and is active
        if (body.department !== undefined) {
            if (body.department && mongoose.Types.ObjectId.isValid(body.department)) {
                const dept = await Department.findById(body.department);
                if (!dept) return res.status(400).json({ success: false, message: "Department not found" });
                if (dept.status !== "ACTIVE") {
                    return res.status(400).json({ success: false, message: "Cannot assign employee to an inactive department" });
                }
            }
            user.department = body.department || null;
        }

        // Re-assign designation — validate it belongs to the (new) department
        if (body.designation !== undefined) {
            if (body.designation && mongoose.Types.ObjectId.isValid(body.designation)) {
                const desig = await Designation.findById(body.designation);
                if (!desig) return res.status(400).json({ success: false, message: "Designation not found" });
                if (desig.status !== "ACTIVE") {
                    return res.status(400).json({ success: false, message: "Cannot assign employee to an inactive designation" });
                }
                const deptId = body.department ?? user.department;
                if (String(desig.department) !== String(deptId)) {
                    return res.status(400).json({ success: false, message: "Designation does not belong to the selected department" });
                }
            }
            user.designation = body.designation || null;
        }

        if (body.status && ["ACTIVE", "INACTIVE", "BLOCKED"].includes(body.status)) {
            if (String(user._id) === String(req.user._id) && body.status !== "ACTIVE") {
                return res.status(400).json({ success: false, message: "You cannot deactivate your own account" });
            }
            user.status = body.status;
        }

        // Remove selected documents
        const removeIds = parseJsonField(body.removeDocumentIds, []);
        if (Array.isArray(removeIds) && removeIds.length) {
            const keep = [];
            for (const doc of user.documents || []) {
                if (removeIds.includes(String(doc._id))) {
                    removeLocalFile(doc);
                } else {
                    keep.push(doc);
                }
            }
            user.documents = keep;
        }

        // Append new uploaded documents
        const newDocs = buildDocsFromUpload(req);
        if (newDocs.length) {
            user.documents = [...(user.documents || []), ...newDocs];
        }

        await user.save();

        const populated = await User.findById(user._id)
            .select("-password -refreshToken")
            .populate("department",  "name status")
            .populate("designation", "name permissions status");

        const resolved = await resolvePermissionsForUser(populated);

        return res.status(200).json({
            success: true,
            message: "Employee updated successfully",
            data: publicEmployee(populated, resolved),
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Delete an employee
 * @route DELETE /api/v1/admin/staff/:id
 */
const deleteStaff = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid employee ID" });
        }

        const user = await User.findOne({ _id: req.params.id, userType: "EMPLOYEE" });
        if (!user) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        if (String(user._id) === String(req.user._id)) {
            return res.status(400).json({ success: false, message: "You cannot delete your own account" });
        }

        for (const doc of user.documents || []) {
            removeLocalFile(doc);
        }
        await user.deleteOne();

        return res.status(200).json({ success: true, message: "Employee deleted successfully" });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Set per-employee permission overrides (grant / deny on top of designation)
 * @route PUT /api/v1/admin/staff/:id/permissions
 */
const setStaffPermissions = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid employee ID" });
        }

        const user = await User.findOne({ _id: req.params.id, userType: "EMPLOYEE" });
        if (!user) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        const grant      = sanitizePermissionList(req.body.grant ?? []);
        const deny       = sanitizePermissionList(req.body.deny  ?? []);
        const grantClean = grant.filter((g) => !deny.includes(g)); // deny wins over grant

        user.permissionOverrides = { grant: grantClean, deny };
        await user.save();

        const populated = await User.findById(user._id)
            .select("-password -refreshToken")
            .populate("department",  "name status")
            .populate("designation", "name permissions status");

        const resolved = await resolvePermissionsForUser(populated);

        return res.status(200).json({
            success: true,
            message: "Employee permissions updated",
            data: publicEmployee(populated, resolved),
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getPermissionCatalog,
    listStaff,
    getStaffById,
    createStaff,
    updateStaff,
    deleteStaff,
    setStaffPermissions,
};
