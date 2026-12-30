const express = require("express");
const router  = express.Router();

const {
    createDepartment,
    getDepartments,
    getDepartmentById,
    updateDepartment,
    changeDepartmentStatus,
    deleteDepartment,
} = require("../controllers/department.controller");

const {
    createDesignation,
    getDesignations,
    getDesignationById,
    getDesignationsByDepartment,
    updateDesignation,
    setDesignationPermissions,
    changeDesignationStatus,
    deleteDesignation,
} = require("../controllers/designation.controller");

const { authenticate, authorize, requirePermission } = require("../middlewares/auth.middleware");

// ── All routes under /api/v1/admin require a valid token AND ADMIN userType ──
router.use(authenticate, authorize("ADMIN"));

// ── Staff (employee) management — nested under /admin/staff ──
router.use("/staff", require("./staff.routes"));

// ── Department routes ──────────────────────────────────────────────────────────
router.post  ("/departments/create",         requirePermission("departments.create"), createDepartment);
router.get   ("/departments/list",           requirePermission("departments.view"),   getDepartments);
router.get   ("/departments/details/:id",    requirePermission("departments.view"),   getDepartmentById);
router.patch ("/departments/update/:id",     requirePermission("departments.edit"),   updateDepartment);
router.patch ("/departments/status/:id",     requirePermission("departments.status"), changeDepartmentStatus);
router.delete("/departments/:id",            requirePermission("departments.delete"), deleteDepartment);

// ── Designation routes ─────────────────────────────────────────────────────────
router.post  ("/designations/create",                     requirePermission("designations.create"),      createDesignation);
router.get   ("/designations/list",                       requirePermission("designations.view"),        getDesignations);
router.get   ("/designations/details/:id",                requirePermission("designations.view"),        getDesignationById);
router.get   ("/designations/list/department/:departmentId", requirePermission("designations.view"),     getDesignationsByDepartment);
router.patch ("/designations/update/:id",                 requirePermission("designations.edit"),        updateDesignation);
router.put   ("/designations/:id/permissions",            requirePermission("designations.permissions"), setDesignationPermissions);
router.patch ("/designations/status/:id",                 requirePermission("designations.status"),      changeDesignationStatus);
router.delete("/designations/:id",                        requirePermission("designations.delete"),      deleteDesignation);

module.exports = router;
