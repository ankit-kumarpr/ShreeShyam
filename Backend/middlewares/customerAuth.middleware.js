const Customer = require("../models/Customer");
const { verifyAccessToken } = require("../utils/tokenUtils");

const authenticateCustomer = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization || "";
        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ success: false, message: "Please login to continue", code: "NO_TOKEN" });
        }

        let decoded;
        try {
            decoded = verifyAccessToken(authHeader.slice(7).trim());
        } catch (err) {
            if (err.name === "TokenExpiredError") {
                return res.status(401).json({ success: false, message: "Access token expired", code: "TOKEN_EXPIRED" });
            }
            return res.status(401).json({ success: false, message: "Invalid token — please login again", code: "TOKEN_INVALID" });
        }

        if (decoded.role !== "CUSTOMER") {
            return res.status(403).json({ success: false, message: "Customer access only", code: "FORBIDDEN" });
        }

        const customer = await Customer.findById(decoded.id);
        if (!customer) {
            return res.status(401).json({ success: false, message: "Account not found", code: "USER_NOT_FOUND" });
        }
        if (customer.accountStatus !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active. Please contact support.",
                code: "ACCOUNT_INACTIVE",
            });
        }

        req.customer = customer;
        next();
    } catch (error) {
        next(error);
    }
};

module.exports = { authenticateCustomer };
