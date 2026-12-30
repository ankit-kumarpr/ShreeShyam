const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const warehouse = require("../controllers/warehouse.controller");

router.use(authenticate, authorize("ADMIN"));

router.get("/stock", warehouse.listStock);
router.get("/stock/variants", warehouse.listVariantOptions);
router.get("/stock/report", warehouse.stockReport);
router.post("/stock/production", warehouse.addProduction);
router.post("/stock/transfer", warehouse.transfer);
router.post("/stock/adjust", warehouse.adjustStock);
router.get("/stock/movements", warehouse.listMovements);
router.patch("/stock/movements/:id", warehouse.updateMovement);
router.delete("/stock/movements/:id", warehouse.removeMovement);

router.get("/zones", warehouse.listZones);
router.post("/zones", warehouse.createZone);
router.patch("/zones/:id", warehouse.updateZone);
router.delete("/zones/:id", warehouse.deleteZone);

router.get("/", warehouse.listWarehouses);
router.post("/", warehouse.createWarehouse);
router.patch("/:id", warehouse.updateWarehouse);
router.delete("/:id", warehouse.deleteWarehouse);

module.exports = router;
