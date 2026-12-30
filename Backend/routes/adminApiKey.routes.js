const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const { getApiKeys, saveApiKeys, testApiKeys } = require("../controllers/apiKey.controller");

router.use(authenticate, authorize("ADMIN"));
router.get("/", getApiKeys);
router.put("/", saveApiKeys);
router.post("/test", testApiKeys);

module.exports = router;
