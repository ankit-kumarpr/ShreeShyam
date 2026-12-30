const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const { receiveCompanyLogo } = require("../config/companyUpload");
const {
    getCompany,
    updateCompany,
    updateLogo,
    removeLogo,
    getPages,
    updatePage,
    listFaqs,
    createFaq,
    updateFaq,
    deleteFaq,
} = require("../controllers/content.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/company", getCompany);
router.put("/company", updateCompany);
router.patch("/company/logo", receiveCompanyLogo, updateLogo);
router.delete("/company/logo", removeLogo);

router.get("/pages", getPages);
router.put("/pages/:slug", updatePage);

router.get("/faqs", listFaqs);
router.post("/faqs", createFaq);
router.patch("/faqs/:id", updateFaq);
router.delete("/faqs/:id", deleteFaq);

module.exports = router;
