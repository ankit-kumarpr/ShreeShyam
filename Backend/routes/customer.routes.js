const express = require("express");
const rateLimit = require("express-rate-limit");
const validate = require("../middlewares/validate.middleware");
const { authenticateCustomer } = require("../middlewares/customerAuth.middleware");
const customer = require("../controllers/customer.controller");
const { receiveCustomerAvatar } = require("../config/customerUpload");
const cart = require("../controllers/customerCart.controller");
const wishlist = require("../controllers/customerWishlist.controller");
const v = require("../validators/customer.validator");

const router = express.Router();

const limiter = (windowMs, limit, message, extra = {}) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message, code: "RATE_LIMITED" },
        ...extra,
    });

const registerLimiter = limiter(60 * 60 * 1000, 20, "Too many registration attempts. Please try again later.");
const passwordLimiter = limiter(15 * 60 * 1000, 20, "Too many attempts. Please try again later.");
const loginLimiter = limiter(15 * 60 * 1000, 10, "Too many login attempts. Please try again after 15 minutes.", {
    skipSuccessfulRequests: true,
});
const refreshLimiter = limiter(15 * 60 * 1000, 60, "Too many requests. Please try again shortly.");

router.post("/register", registerLimiter, v.registerCustomerValidator, validate, customer.registerCustomer);
router.post("/set-password", passwordLimiter, v.setPasswordValidator, validate, customer.setPassword);
router.post("/login", loginLimiter, v.loginCustomerValidator, validate, customer.loginCustomer);
router.post("/refresh-token", refreshLimiter, v.refreshValidator, validate, customer.refreshCustomerToken);

router.use(authenticateCustomer);

router.post("/logout", customer.logoutCustomer);
router.get("/me", customer.getMe);
router.patch("/me", v.updateProfileValidator, validate, customer.updateMe);
router.post("/me/avatar", receiveCustomerAvatar, customer.updateAvatar);

router.get("/cart", cart.getCart);
router.delete("/cart", cart.clearCart);
router.post("/cart/merge", v.mergeCartValidator, validate, cart.mergeCart);
router.post("/cart/items", v.addCartItemValidator, validate, cart.addCartItem);
router.patch("/cart/items/:itemId", v.updateCartItemValidator, validate, cart.updateCartItem);
router.delete("/cart/items/:itemId", v.cartItemIdValidator, validate, cart.removeCartItem);

router.get("/wishlist", wishlist.getWishlist);
router.delete("/wishlist", wishlist.clearWishlist);
router.post("/wishlist/merge", v.mergeWishlistValidator, validate, wishlist.mergeWishlist);
router.post("/wishlist/items", v.addWishlistValidator, validate, wishlist.addWishlistItem);
router.delete("/wishlist/items/:productId", v.wishlistProductValidator, validate, wishlist.removeWishlistItem);

const address = require("../controllers/customerAddress.controller");
const a = require("../validators/address.validator");
const coupon = require("../controllers/customerCoupon.controller");
const { couponValidateValidator } = require("../validators/order.validator");

const addressLimiter = limiter(10 * 60 * 1000, 60, "Too many address changes. Please try again shortly.");
const couponLimiter = limiter(10 * 60 * 1000, 60, "Too many coupon attempts. Please try again shortly.");

router.get("/addresses", address.listAddresses);
router.post("/addresses", addressLimiter, a.createAddressValidator, validate, address.createAddress);
router.get("/addresses/:addressId", a.addressIdValidator, validate, address.getAddress);
router.patch("/addresses/:addressId", addressLimiter, a.updateAddressValidator, validate, address.updateAddress);
router.delete("/addresses/:addressId", addressLimiter, a.addressIdValidator, validate, address.deleteAddress);
router.patch("/addresses/:addressId/default", addressLimiter, a.addressIdValidator, validate, address.setDefaultAddress);

router.get("/coupons", coupon.listCoupons);
router.post("/coupons/validate", couponLimiter, couponValidateValidator, validate, coupon.validateCoupon);

module.exports = router;
