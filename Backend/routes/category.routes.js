const express = require("express");
const router  = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const { receiveCategoryImage } = require("../config/categoryUpload");
const {
    createCategory, getCategories, getCategoryById, updateCategory, changeCategoryStatus, deleteCategory,
    createSubCategory, getSubCategories, getSubCategoryById, getSubCategoriesByCategory,
    updateSubCategory, changeSubCategoryStatus, deleteSubCategory,
} = require("../controllers/category.controller");

const { getPublicCategories } = require("../controllers/catalog.controller");

// Public — storefront catalog
router.get("/public", getPublicCategories);

router.use(authenticate, authorize("ADMIN"));

// ── Categories ────────────────────────────────────────────────────────────────
router.post  ("/",           receiveCategoryImage, createCategory);
router.get   ("/",           getCategories);
router.get   ("/:id",        getCategoryById);
router.patch ("/:id",        receiveCategoryImage, updateCategory);
router.patch ("/:id/status", changeCategoryStatus);
router.delete("/:id",        deleteCategory);

// ── Sub-categories ────────────────────────────────────────────────────────────
router.post  ("/sub",                          receiveCategoryImage, createSubCategory);
router.get   ("/sub/list",                     getSubCategories);
router.get   ("/sub/:id",                      getSubCategoryById);
router.get   ("/sub/by-category/:categoryId",  getSubCategoriesByCategory);
router.patch ("/sub/:id",                      receiveCategoryImage, updateSubCategory);
router.patch ("/sub/:id/status",               changeSubCategoryStatus);
router.delete("/sub/:id",                      deleteSubCategory);

module.exports = router;
