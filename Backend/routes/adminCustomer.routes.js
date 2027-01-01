const express = require("express");
const { param, query } = require("express-validator");
const validate = require("../middlewares/validate.middleware");
const { authenticate, authorize, requirePermission } = require("../middlewares/auth.middleware");
const customers = require("../controllers/adminCustomer.controller");
const { PLATFORMS } = require("../constants/platform");

const router = express.Router();

router.use(authenticate, authorize("ADMIN", "EMPLOYEE"), requirePermission("customers.view"));

router.get(
    "/",
    [
        query("status").optional({ values: "falsy" }).isIn(["PENDING", "ACTIVE", "INACTIVE", "BLOCKED"]).withMessage("Invalid status"),
        query("platform").optional({ values: "falsy" }).isIn(PLATFORMS).withMessage("Invalid platform"),
        query("search").optional().isString().isLength({ max: 100 }).withMessage("Search is too long"),
    ],
    validate,
    customers.listCustomers
);
router.get("/:customerId", [param("customerId").isMongoId().withMessage("Invalid customer ID")], validate, customers.getCustomer);

module.exports = router;
