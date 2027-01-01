const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const cloudinary = require("cloudinary").v2;
const Customer = require("../models/Customer");
const Counter = require("../models/Counter");
const { platformOf } = require("../constants/platform");
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require("../utils/tokenUtils");

const ROLE = "CUSTOMER";
const COUNTER_ID = "customerId";
const SETUP_TTL_MS = 24 * 60 * 60 * 1000;
const DUMMY_HASH = bcrypt.hashSync("timing-equalizer", 10);

const sha256 = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");
const fail = (res, status, message, code) => res.status(status).json({ success: false, message, ...(code ? { code } : {}) });

const nextCustomerId = async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            const counter = await Counter.findOneAndUpdate(
                { _id: COUNTER_ID },
                { $inc: { seq: 1 } },
                { upsert: true, returnDocument: "after" }
            );
            return `SSTUSE${String(counter.seq).padStart(4, "0")}`;
        } catch (error) {
            if (error.code !== 11000) throw error;
        }
    }
    throw new Error("Unable to generate customer ID");
};

const newSetupToken = () => {
    const token = crypto.randomBytes(32).toString("hex");
    return { token, hash: sha256(token), expiresAt: new Date(Date.now() + SETUP_TTL_MS) };
};

const issueSession = async (customer, platform) => {
    const accessToken = generateAccessToken(customer._id, ROLE);
    const refreshToken = generateRefreshToken(customer._id, ROLE, crypto.randomBytes(12).toString("hex"));
    await Customer.updateOne(
        { _id: customer._id },
        { refreshTokenHash: sha256(refreshToken), lastLoginAt: new Date(), lastLoginFrom: platform }
    );
    return { accessToken, refreshToken, customer: customer.toProfile() };
};

const duplicateResponse = (res, field) =>
    field === "phone"
        ? fail(res, 409, "An account with this phone number already exists", "PHONE_EXISTS")
        : fail(res, 409, "An account with this email already exists", "EMAIL_EXISTS");

const registerCustomer = async (req, res, next) => {
    try {
        const { name, phone, email } = req.body;
        const existing = await Customer.find({ $or: [{ email }, { phone }] });

        if (existing.length) {
            const pending = existing.length === 1 ? existing[0] : null;
            // Let a customer who abandoned password setup resume the same pending account
            if (pending && pending.accountStatus === "PENDING" && pending.email === email && pending.phone === phone) {
                const setup = newSetupToken();
                const updated = await Customer.findOneAndUpdate(
                    { _id: pending._id, accountStatus: "PENDING" },
                    { name, setupTokenHash: setup.hash, setupTokenExpiresAt: setup.expiresAt },
                    { returnDocument: "after" }
                );
                if (updated) {
                    return res.status(200).json({
                        success: true,
                        message: "Continue setting your password",
                        data: { customer: updated.toProfile(), setupToken: setup.token },
                    });
                }
            }
            return duplicateResponse(res, existing.some((c) => c.email === email) ? "email" : "phone");
        }

        const setup = newSetupToken();
        let customer;
        try {
            customer = await Customer.create({
                customerId: await nextCustomerId(),
                name,
                phone,
                email,
                accountStatus: "PENDING",
                registeredFrom: platformOf(req),
                setupTokenHash: setup.hash,
                setupTokenExpiresAt: setup.expiresAt,
            });
        } catch (error) {
            if (error.code === 11000) {
                const field = Object.keys(error.keyValue || {})[0];
                if (field === "email" || field === "phone") return duplicateResponse(res, field);
            }
            throw error;
        }

        res.status(201).json({
            success: true,
            message: "Registration successful",
            data: { customer: customer.toProfile(), setupToken: setup.token },
        });
    } catch (error) { next(error); }
};

const setPassword = async (req, res, next) => {
    try {
        const { setupToken, password } = req.body;
        const filter = {
            setupTokenHash: sha256(setupToken),
            accountStatus: "PENDING",
            setupTokenExpiresAt: { $gt: new Date() },
        };
        if (!(await Customer.exists(filter))) {
            return fail(res, 400, "This password setup link is invalid or has expired", "SETUP_TOKEN_INVALID");
        }

        const customer = await Customer.findOneAndUpdate(
            filter,
            {
                passwordHash: await Customer.hashPassword(password),
                accountStatus: "ACTIVE",
                setupTokenHash: null,
                setupTokenExpiresAt: null,
            },
            { returnDocument: "after" }
        );
        if (!customer) {
            return fail(res, 400, "This password setup link is invalid or has expired", "SETUP_TOKEN_INVALID");
        }

        res.json({
            success: true,
            message: "Password set successfully. Please login.",
            data: { customer: customer.toProfile() },
        });
    } catch (error) { next(error); }
};

const loginCustomer = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const customer = await Customer.findOne({ email }).select("+passwordHash");

        if (!customer?.passwordHash) {
            await bcrypt.compare(password, DUMMY_HASH);
            return fail(res, 401, "Invalid email or password", "INVALID_CREDENTIALS");
        }
        if (!(await customer.matchPassword(password))) {
            return fail(res, 401, "Invalid email or password", "INVALID_CREDENTIALS");
        }
        if (customer.accountStatus !== "ACTIVE") {
            return fail(res, 403, "Your account is not active. Please contact support.", "ACCOUNT_INACTIVE");
        }

        res.json({ success: true, message: "Login successful", data: await issueSession(customer, platformOf(req)) });
    } catch (error) { next(error); }
};

const refreshCustomerToken = async (req, res, next) => {
    try {
        const { refreshToken } = req.body;
        let decoded;
        try {
            decoded = verifyRefreshToken(refreshToken);
        } catch (err) {
            const expired = err.name === "TokenExpiredError";
            return fail(res, 401, "Session expired — please login again", expired ? "REFRESH_TOKEN_EXPIRED" : "REFRESH_TOKEN_INVALID");
        }
        if (decoded.role !== ROLE) return fail(res, 401, "Invalid refresh token", "REFRESH_TOKEN_INVALID");

        const nextRefresh = generateRefreshToken(decoded.id, ROLE, crypto.randomBytes(12).toString("hex"));
        const customer = await Customer.findOneAndUpdate(
            { _id: decoded.id, refreshTokenHash: sha256(refreshToken), accountStatus: "ACTIVE" },
            { refreshTokenHash: sha256(nextRefresh) },
            { returnDocument: "after" }
        );
        if (!customer) return fail(res, 401, "Session expired — please login again", "REFRESH_TOKEN_INVALID");

        res.json({
            success: true,
            message: "Token refreshed",
            data: {
                accessToken: generateAccessToken(customer._id, ROLE),
                refreshToken: nextRefresh,
                customer: customer.toProfile(),
            },
        });
    } catch (error) { next(error); }
};

const logoutCustomer = async (req, res, next) => {
    try {
        await Customer.updateOne({ _id: req.customer._id }, { refreshTokenHash: null });
        res.json({ success: true, message: "Logged out successfully" });
    } catch (error) { next(error); }
};

const getMe = (req, res) => res.json({ success: true, data: req.customer.toProfile() });

const updateMe = async (req, res, next) => {
    try {
        const customer = req.customer;
        if (req.body.name !== undefined) customer.name = req.body.name;
        if (req.body.phone !== undefined) customer.phone = req.body.phone;
        try {
            await customer.save();
        } catch (error) {
            if (error.code === 11000) return duplicateResponse(res, "phone");
            throw error;
        }
        res.json({ success: true, message: "Profile updated", data: customer.toProfile() });
    } catch (error) { next(error); }
};

const updateAvatar = async (req, res, next) => {
    try {
        if (!req.file?.path) return res.status(400).json({ success: false, message: "Choose a profile photo" });
        const customer = req.customer;
        const previousPublicId = customer.avatarPublicId;
        customer.avatar = req.file.path;
        customer.avatarPublicId = req.file.filename;
        await customer.save();
        if (previousPublicId && previousPublicId !== customer.avatarPublicId) {
            cloudinary.uploader.destroy(previousPublicId, { resource_type: "image" }).catch(() => {});
        }
        res.json({ success: true, message: "Profile photo updated", data: customer.toProfile() });
    } catch (error) { next(error); }
};

module.exports = { registerCustomer, setPassword, loginCustomer, refreshCustomerToken, logoutCustomer, getMe, updateMe, updateAvatar };
