const Coupon = require("../models/Coupon");
const { esc, parsePagination, isObjectId } = require("../utils/catalogHelpers");

const CODE_PATTERN = /^[A-Z0-9_-]{3,20}$/;

const normalizeCode = (value) => String(value || "").trim().toUpperCase().replace(/\s+/g, "");

const parseDate = (value) => {
    if (value === undefined || value === null || value === "") return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

const validateCouponPayload = ({ discountType, discountValue, maxDiscountAmount, startDate, endDate }) => {
    if (discountType === "PERCENT" && (discountValue <= 0 || discountValue > 100))
        return "Percent discount must be between 1 and 100";
    if (discountType === "FIXED" && discountValue <= 0)
        return "Fixed discount must be greater than 0";
    if (maxDiscountAmount !== null && maxDiscountAmount !== undefined && Number(maxDiscountAmount) < 0)
        return "Max discount cannot be negative";
    if (startDate === undefined) return "Start date is invalid";
    if (endDate === undefined) return "End date is invalid";
    if (startDate && endDate && endDate < startDate) return "End date cannot be before start date";
    return null;
};

const createCoupon = async (req, res, next) => {
    try {
        const code = normalizeCode(req.body.code);
        const title = String(req.body.title || "").trim();
        const discountType = req.body.discountType;
        const discountValue = Number(req.body.discountValue);
        const maxDiscountAmount = discountType === "PERCENT" && req.body.maxDiscountAmount !== "" && req.body.maxDiscountAmount != null
            ? Number(req.body.maxDiscountAmount)
            : null;
        const startDate = parseDate(req.body.startDate) ?? new Date();
        const endDate = parseDate(req.body.endDate);

        if (!CODE_PATTERN.test(code))
            return res.status(400).json({ success: false, message: "Coupon code must be 3-20 letters, numbers, _ or -" });

        const error = validateCouponPayload({ discountType, discountValue, maxDiscountAmount, startDate, endDate });
        if (error) return res.status(400).json({ success: false, message: error });

        const coupon = await Coupon.create({
            code,
            title,
            description: String(req.body.description || "").trim(),
            discountType,
            discountValue,
            maxDiscountAmount,
            minOrderAmount: Number(req.body.minOrderAmount ?? 0) || 0,
            startDate,
            endDate,
            usageLimit: parseInt(req.body.usageLimit, 10) || 0,
            perUserLimit: req.body.perUserLimit === undefined ? 1 : parseInt(req.body.perUserLimit, 10) || 0,
            status: req.body.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
            createdBy: req.user._id,
        });

        res.status(201).json({ success: true, message: "Coupon created", data: coupon });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Coupon code already exists" });
        next(error);
    }
};

const getCoupons = async (req, res, next) => {
    try {
        const { search, status, discountType, page = 1, limit = 10 } = req.query;
        const { pageNum, limitNum } = parsePagination(page, limit);
        const filter = {};
        if (status && ["ACTIVE", "INACTIVE"].includes(status)) filter.status = status;
        if (discountType && ["PERCENT", "FIXED"].includes(discountType)) filter.discountType = discountType;
        if (search) {
            const regex = { $regex: esc(search), $options: "i" };
            filter.$or = [{ code: regex }, { title: regex }, { description: regex }];
        }

        const [total, data] = await Promise.all([
            Coupon.countDocuments(filter),
            Coupon.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        ]);

        res.json({
            success: true,
            data,
            pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
        });
    } catch (error) { next(error); }
};

const getCouponById = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const coupon = await Coupon.findById(req.params.id).lean();
        if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });
        res.json({ success: true, data: coupon });
    } catch (error) { next(error); }
};

const updateCoupon = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const coupon = await Coupon.findById(req.params.id);
        if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });

        if (req.body.code !== undefined) {
            const code = normalizeCode(req.body.code);
            if (!CODE_PATTERN.test(code))
                return res.status(400).json({ success: false, message: "Coupon code must be 3-20 letters, numbers, _ or -" });
            coupon.code = code;
        }
        if (req.body.title !== undefined) {
            if (!String(req.body.title).trim()) return res.status(400).json({ success: false, message: "Coupon title cannot be empty" });
            coupon.title = String(req.body.title).trim();
        }
        if (req.body.description !== undefined) coupon.description = String(req.body.description || "").trim();
        if (req.body.discountType !== undefined) coupon.discountType = req.body.discountType;
        if (req.body.discountValue !== undefined) coupon.discountValue = Number(req.body.discountValue);
        if (req.body.minOrderAmount !== undefined) coupon.minOrderAmount = Number(req.body.minOrderAmount) || 0;
        if (req.body.usageLimit !== undefined) coupon.usageLimit = parseInt(req.body.usageLimit, 10) || 0;
        if (req.body.perUserLimit !== undefined) coupon.perUserLimit = parseInt(req.body.perUserLimit, 10) || 0;
        if (req.body.startDate !== undefined) coupon.startDate = parseDate(req.body.startDate) ?? coupon.startDate;
        if (req.body.endDate !== undefined) coupon.endDate = parseDate(req.body.endDate);

        if (coupon.discountType === "FIXED") coupon.maxDiscountAmount = null;
        else if (req.body.maxDiscountAmount !== undefined) {
            coupon.maxDiscountAmount = req.body.maxDiscountAmount === "" || req.body.maxDiscountAmount == null
                ? null
                : Number(req.body.maxDiscountAmount);
        }

        const error = validateCouponPayload({
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            maxDiscountAmount: coupon.maxDiscountAmount,
            startDate: coupon.startDate,
            endDate: coupon.endDate,
        });
        if (error) return res.status(400).json({ success: false, message: error });

        await coupon.save();
        res.json({ success: true, message: "Coupon updated", data: coupon });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Coupon code already exists" });
        next(error);
    }
};

const changeCouponStatus = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const { status } = req.body;
        if (!["ACTIVE", "INACTIVE"].includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });
        const coupon = await Coupon.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
        if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });
        res.json({ success: true, message: `Coupon ${status}`, data: coupon });
    } catch (error) { next(error); }
};

const deleteCoupon = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const coupon = await Coupon.findByIdAndDelete(req.params.id);
        if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });
        res.json({ success: true, message: "Coupon deleted" });
    } catch (error) { next(error); }
};

module.exports = {
    createCoupon, getCoupons, getCouponById, updateCoupon, changeCouponStatus, deleteCoupon,
};
