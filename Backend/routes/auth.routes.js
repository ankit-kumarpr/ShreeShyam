const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const { registerAdmin, login, refreshToken, logout, getMe, updateMyProfile } = require("../controllers/auth.controller");
const { registerValidator, loginValidator } = require("../validators/auth.validator");
const validate = require("../middlewares/validate.middleware");
const { authenticate } = require("../middlewares/auth.middleware");

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many login attempts from this IP. Please try again after 15 minutes.",
    },
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many registration attempts from this IP. Please try again after 1 hour.",
    },
});

const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many token refresh requests. Please try again shortly.",
    },
});

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Admin and employee authentication
 */

/**
 * @swagger
 * /api/v1/auth/admin/register:
 *   post:
 *     summary: Register an Admin
 *     tags: [Auth]
 */
router.post("/admin/register", registerLimiter, registerValidator, validate, registerAdmin);

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Login (Admin or Employee)
 *     tags: [Auth]
 */
router.post("/login", loginLimiter, loginValidator, validate, login);

router.post("/refresh-token", refreshLimiter, refreshToken);
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, getMe);
router.patch("/profile", authenticate, updateMyProfile);

module.exports = router;
