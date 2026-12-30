const express = require("express");
const router = express.Router();
const { getPublicContent, getPublicFaqs, getPublicPage } = require("../controllers/content.controller");

router.get("/", getPublicContent);
router.get("/faqs", getPublicFaqs);
router.get("/pages/:slug", getPublicPage);

module.exports = router;
