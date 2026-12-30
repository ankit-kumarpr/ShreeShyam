const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require("../utils/tokenUtils");
const { resolvePermissionsForUser } = require("../utils/resolvePermissions");

const DUMMY_HASH = bcrypt.hashSync("timing-equalizer", 10);
const hashRefreshToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
const refreshMatches = (stored, token) => {
    if (!stored || !token) return false;
    const hashed = hashRefreshToken(token);
    if (stored.length === hashed.length) {
        try {
            return crypto.timingSafeEqual(Buffer.from(stored), Buffer.from(hashed));
        } catch {
            return false;
        }
    }
    return stored === token;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const timingSafeCompare = (a, b) => {
    try {
        return crypto.timingSafeEqual(Buffer.from(String(a)), Buffer.from(String(b)));
    } catch {
        return false;
    }
};

const cookieOptions = {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge:   7 * 24 * 60 * 60 * 1000, // 7 days
};

/**
 * Build the safe user payload returned to clients on login / getMe.
 * Works for both ADMIN and EMPLOYEE.
 */
const buildUserPayload = async (userDoc) => {
    const user = await User.findById(userDoc._id)
        .select("-password -refreshToken")
        .populate("designation", "name permissions")
        .populate("department",  "name");

    if (!user) {
        return {
            id:          userDoc._id,
            userType:    userDoc.userType,
            name:        userDoc.name,
            email:       userDoc.email,
            permissions: [],
            isSuperAdmin: false,
        };
    }

    const resolved = await resolvePermissionsForUser(user);

    return {
        id:                 user._id,
        _id:                user._id,
        userType:           user.userType,          // "ADMIN" | "EMPLOYEE"
        name:               user.name,
        email:              user.email,
        phone:              user.phone,
        status:             user.status,
        address:            user.address    ?? null,
        department:         user.department ?? null,
        designation:        user.designation ?? null,
        isSuperAdmin:       resolved.isSuperAdmin,
        permissions:        resolved.permissions,
        permissionOverrides: user.permissionOverrides ?? { grant: [], deny: [] },
        createdAt:          user.createdAt,
    };
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/**
 * @desc  Register the first / a new Admin account
 * @route POST /api/v1/auth/admin/register
 * @note  Requires ADMIN_CREATION_SECRET in env — not exposed publicly
 */
const registerAdmin = async (req, res, next) => {
    try {
        const { admin_secret, name, email, phone, password, address } = req.body;

        if (!process.env.ADMIN_CREATION_SECRET) {
            return res.status(500).json({ success: false, message: "Admin creation is not configured on this server" });
        }

        if (!admin_secret || !timingSafeCompare(admin_secret, process.env.ADMIN_CREATION_SECRET)) {
            return res.status(403).json({ success: false, message: "Invalid admin creation secret" });
        }

        const existing = await User.findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            return res.status(409).json({ success: false, message: "A user with that email or phone already exists" });
        }

        const admin = await User.create({
            name,
            email,
            phone,
            password,
            address,
            userType:    "ADMIN",
            isSuperAdmin: true,
        });

        return res.status(201).json({
            success: true,
            message: "Admin account created successfully",
            data: { id: admin._id, name: admin.name, email: admin.email },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Login — works for ADMIN and EMPLOYEE with the same endpoint
 * @route POST /api/v1/auth/login
 */
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = String(email || "").trim().toLowerCase();

        const user = await User.findOne({ email: normalizedEmail }).select("+refreshToken");
        if (!user) {
            await bcrypt.compare(password || "", DUMMY_HASH);
            return res.status(401).json({ success: false, message: "Invalid email or password" });
        }

        if (user.status === "BLOCKED") {
            return res.status(403).json({ success: false, message: "Your account has been blocked. Please contact your admin." });
        }
        if (user.status === "INACTIVE") {
            return res.status(403).json({ success: false, message: "Your account is not active. Please contact your admin." });
        }

        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Invalid email or password" });
        }

        const accessToken  = generateAccessToken(user._id, user.userType);
        const refreshToken = generateRefreshToken(user._id, user.userType);

        user.refreshToken = hashRefreshToken(refreshToken);
        await user.save();

        res.cookie("refreshToken", refreshToken, cookieOptions);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                accessToken,
                user: await buildUserPayload(user),
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Issue a new access token using the refresh token cookie
 * @route POST /api/v1/auth/refresh-token
 */
const refreshToken = async (req, res, next) => {
    try {
        const token = req.cookies.refreshToken;
        if (!token) {
            return res.status(401).json({ success: false, message: "No refresh token provided" });
        }

        let decoded;
        try {
            decoded = verifyRefreshToken(token);
        } catch (err) {
            if (err.name === "TokenExpiredError") {
                return res.status(401).json({
                    success: false,
                    message: "Refresh token expired — please login again",
                    code: "REFRESH_TOKEN_EXPIRED",
                });
            }
            return res.status(401).json({ success: false, message: "Invalid refresh token" });
        }

        const account = await User.findById(decoded.id).select("+refreshToken");

        if (!account || !refreshMatches(account.refreshToken, token)) {
            // Token reuse detected — revoke
            if (account) {
                account.refreshToken = null;
                await account.save();
            }
            return res.status(401).json({
                success: false,
                message: "Invalid refresh token — please login again",
                code: "TOKEN_REUSE_DETECTED",
            });
        }

        if (account.status === "BLOCKED" || account.status === "INACTIVE") {
            account.refreshToken = null;
            await account.save();
            res.clearCookie("refreshToken", cookieOptions);
            return res.status(403).json({ success: false, message: "Account access has been revoked" });
        }

        const newAccessToken  = generateAccessToken(account._id, account.userType);
        const newRefreshToken = generateRefreshToken(account._id, account.userType);

        account.refreshToken = hashRefreshToken(newRefreshToken);
        await account.save();

        res.cookie("refreshToken", newRefreshToken, cookieOptions);

        return res.status(200).json({
            success: true,
            message: "Token refreshed",
            data: { accessToken: newAccessToken },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Logout — clears refresh token from DB and cookie
 * @route POST /api/v1/auth/logout
 */
const logout = async (req, res, next) => {
    try {
        await User.findByIdAndUpdate(req.user._id, { refreshToken: null });

        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure:   process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        });

        return res.status(200).json({ success: true, message: "Logged out successfully" });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Get the currently authenticated user's profile + resolved permissions
 * @route GET /api/v1/auth/me
 */
const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id)
            .select("-password -refreshToken")
            .populate("designation", "name permissions")
            .populate("department",  "name");

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        return res.status(200).json({ success: true, data: await buildUserPayload(user) });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc  Update own profile (name, phone, email, address, password)
 * @route PATCH /api/v1/auth/profile
 */
const updateMyProfile = async (req, res, next) => {
    try {
        const body = req.body || {};
        const user = await User.findById(req.user._id).select("+password");
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (body.name !== undefined) {
            const name = String(body.name || "").trim();
            if (!name) return res.status(400).json({ success: false, message: "Name cannot be empty" });
            user.name = name;
        }

        if (body.phone !== undefined) {
            const phone = String(body.phone || "").trim();
            if (!phone) return res.status(400).json({ success: false, message: "Phone cannot be empty" });
            const taken = await User.findOne({ phone, _id: { $ne: user._id } });
            if (taken) return res.status(409).json({ success: false, message: "Phone already in use by another account" });
            user.phone = phone;
        }

        if (body.email !== undefined) {
            const email = String(body.email || "").toLowerCase().trim();
            if (!email) return res.status(400).json({ success: false, message: "Email cannot be empty" });
            const taken = await User.findOne({ email, _id: { $ne: user._id } });
            if (taken) return res.status(409).json({ success: false, message: "Email already in use by another account" });
            user.email = email;
        }

        if (body.address && typeof body.address === "object") {
            const a = body.address;
            const merged = {
                city:     String(a.city     ?? user.address?.city     ?? "").trim(),
                state:    String(a.state    ?? user.address?.state    ?? "").trim(),
                pincode:  String(a.pincode  ?? user.address?.pincode  ?? "").trim(),
                locality: String(a.locality ?? user.address?.locality ?? "").trim(),
                street:   String(a.street   ?? user.address?.street   ?? "").trim(),
                landmark: String(a.landmark ?? user.address?.landmark ?? "").trim(),
            };
            if (!merged.city || !merged.state || !merged.pincode || !merged.locality || !merged.street) {
                return res.status(400).json({ success: false, message: "Address city, state, pincode, locality, and street are required" });
            }
            user.address = merged;
        }

        // Password change — requires current password confirmation
        if (body.newPassword) {
            const next = String(body.newPassword).trim();
            if (next.length < 6) {
                return res.status(400).json({ success: false, message: "New password must be at least 6 characters" });
            }
            if (!body.currentPassword) {
                return res.status(400).json({ success: false, message: "Current password is required to set a new password" });
            }
            const ok = await user.matchPassword(String(body.currentPassword));
            if (!ok) {
                return res.status(400).json({ success: false, message: "Current password is incorrect" });
            }
            user.password = next;
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: await buildUserPayload(user),
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { registerAdmin, login, refreshToken, logout, getMe, updateMyProfile };
