const express = require("express");
const validate = require("../middlewares/validate.middleware");
const { authenticate, authorize, requirePermission } = require("../middlewares/auth.middleware");
const admin = require("../controllers/adminOrder.controller");
const v = require("../validators/order.validator");

const router = express.Router();

router.use(authenticate, authorize("ADMIN", "EMPLOYEE"));

router.get("/", requirePermission("orders.view"), v.listValidator, validate, admin.listOrders);
router.get("/:orderId", requirePermission("orders.view"), v.orderIdValidator, validate, admin.getOrder);
router.patch("/:orderId/status", requirePermission("orders.update_status"), v.adminStatusValidator, validate, admin.updateStatus);
router.post("/:orderId/payment/collect", requirePermission("orders.collect_payment"), v.collectCodValidator, validate, admin.collectCod);
router.post("/:orderId/payment/sync", requirePermission("orders.view"), v.orderIdValidator, validate, admin.syncPayment);

module.exports = router;
