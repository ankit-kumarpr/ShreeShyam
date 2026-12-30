const mongoose = require("mongoose");
const Warehouse = require("../models/Warehouse");
const DeliveryZone = require("../models/DeliveryZone");
const StockBalance = require("../models/StockBalance");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const StockMovement = require("../models/StockMovement");
const { ApiError, handle, ok } = require("../utils/apiError");
const { esc, parsePagination, isObjectId } = require("../utils/catalogHelpers");
const stock = require("../services/stock.service");
const { resolveWarehouse } = require("../services/fulfillment.service");

const text = (value, max) => String(value || "").trim().slice(0, max);

const parsePoint = (body) => {
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new ApiError(400, "Set the warehouse pin on the map");
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new ApiError(400, "Set the warehouse pin on the map");
    return { latitude, longitude };
};

const parsePolygon = (polygon) => {
    if (!Array.isArray(polygon) || polygon.length < 3) throw new ApiError(400, "Draw a zone with at least 3 points");
    return polygon.map((point) => {
        const lat = Number(point.lat);
        const lng = Number(point.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new ApiError(400, "Zone point is invalid");
        return { lat, lng };
    });
};

const serializeWarehouse = (warehouse, zoneCount = 0) => ({
    id: warehouse._id,
    name: warehouse.name,
    code: warehouse.code,
    phone: warehouse.phone || "",
    address: warehouse.address || "",
    latitude: warehouse.latitude,
    longitude: warehouse.longitude,
    status: warehouse.status,
    zoneCount,
    createdAt: warehouse.createdAt,
    updatedAt: warehouse.updatedAt,
});

const listWarehouses = handle(async (req, res) => {
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const filter = {};
    if (["ACTIVE", "INACTIVE"].includes(req.query.status)) filter.status = req.query.status;
    const search = String(req.query.search || "").trim();
    if (search) filter.$or = [{ name: new RegExp(esc(search), "i") }, { code: new RegExp(esc(search), "i") }, { address: new RegExp(esc(search), "i") }];

    const [rows, total] = await Promise.all([
        Warehouse.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        Warehouse.countDocuments(filter),
    ]);
    const counts = await DeliveryZone.aggregate([
        { $match: { warehouse: { $in: rows.map((row) => row._id) } } },
        { $group: { _id: "$warehouse", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((row) => [String(row._id), row.count]));
    ok(res, "Warehouses loaded", rows.map((row) => serializeWarehouse(row, countMap.get(String(row._id)) || 0)), 200, {
        pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
    });
});

const createWarehouse = handle(async (req, res) => {
    const name = text(req.body.name, 80);
    const code = text(req.body.code, 20).toUpperCase();
    if (name.length < 2) throw new ApiError(400, "Warehouse name is required");
    if (!/^[A-Z0-9-]{2,20}$/.test(code)) throw new ApiError(400, "Warehouse code must be 2 to 20 letters or numbers");
    const point = parsePoint(req.body);
    const warehouse = await Warehouse.create({
        name,
        code,
        phone: text(req.body.phone, 20),
        address: text(req.body.address, 200),
        ...point,
        status: req.body.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
    ok(res, "Warehouse created", serializeWarehouse(warehouse), 201);
});

const updateWarehouse = handle(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new ApiError(400, "Invalid warehouse");
    const warehouse = await Warehouse.findById(req.params.id);
    if (!warehouse) throw new ApiError(404, "Warehouse not found");
    if (req.body.name !== undefined) {
        const name = text(req.body.name, 80);
        if (name.length < 2) throw new ApiError(400, "Warehouse name is required");
        warehouse.name = name;
    }
    if (req.body.code !== undefined) {
        const code = text(req.body.code, 20).toUpperCase();
        if (!/^[A-Z0-9-]{2,20}$/.test(code)) throw new ApiError(400, "Warehouse code must be 2 to 20 letters or numbers");
        warehouse.code = code;
    }
    if (req.body.phone !== undefined) warehouse.phone = text(req.body.phone, 20);
    if (req.body.address !== undefined) warehouse.address = text(req.body.address, 200);
    if (req.body.latitude !== undefined || req.body.longitude !== undefined) Object.assign(warehouse, parsePoint({ ...warehouse.toObject(), ...req.body }));
    if (req.body.status !== undefined) {
        if (!["ACTIVE", "INACTIVE"].includes(req.body.status)) throw new ApiError(400, "Invalid status");
        warehouse.status = req.body.status;
    }
    await warehouse.save();
    ok(res, "Warehouse updated", serializeWarehouse(warehouse));
});

const deleteWarehouse = handle(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new ApiError(400, "Invalid warehouse");
    const warehouse = await Warehouse.findById(req.params.id);
    if (!warehouse) throw new ApiError(404, "Warehouse not found");
    const remaining = await StockBalance.aggregate([
        { $match: { warehouse: warehouse._id } },
        { $group: { _id: null, stock: { $sum: "$stock" } } },
    ]);
    if ((remaining[0]?.stock || 0) > 0) throw new ApiError(409, "Move this warehouse stock out before deleting it");
    await DeliveryZone.deleteMany({ warehouse: warehouse._id });
    await StockBalance.deleteMany({ warehouse: warehouse._id });
    await warehouse.deleteOne();
    ok(res, "Warehouse deleted", { id: warehouse._id });
});

const listZones = handle(async (req, res) => {
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit || 50);
    const filter = {};
    if (req.query.warehouse && isObjectId(req.query.warehouse)) filter.warehouse = req.query.warehouse;
    if (["ACTIVE", "INACTIVE"].includes(req.query.status)) filter.status = req.query.status;
    const search = String(req.query.search || "").trim();
    if (search) filter.name = new RegExp(esc(search), "i");
    const [rows, total] = await Promise.all([
        DeliveryZone.find(filter).populate("warehouse", "name code status").sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        DeliveryZone.countDocuments(filter),
    ]);
    ok(
        res,
        "Zones loaded",
        rows.map((zone) => ({
            id: zone._id,
            name: zone.name,
            status: zone.status,
            polygon: zone.polygon,
            warehouse: zone.warehouse ? { id: zone.warehouse._id, name: zone.warehouse.name, code: zone.warehouse.code } : null,
        })),
        200,
        { pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } }
    );
});

const createZone = handle(async (req, res) => {
    if (!isObjectId(req.body.warehouse)) throw new ApiError(400, "Select a warehouse");
    const warehouse = await Warehouse.findById(req.body.warehouse);
    if (!warehouse) throw new ApiError(404, "Warehouse not found");
    const name = text(req.body.name, 80);
    if (name.length < 2) throw new ApiError(400, "Zone name is required");
    const zone = await DeliveryZone.create({
        warehouse: warehouse._id,
        name,
        polygon: parsePolygon(req.body.polygon),
        status: req.body.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
    ok(res, "Zone created", { id: zone._id, name: zone.name, polygon: zone.polygon, status: zone.status, warehouse: warehouse._id }, 201);
});

const updateZone = handle(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new ApiError(400, "Invalid zone");
    const zone = await DeliveryZone.findById(req.params.id);
    if (!zone) throw new ApiError(404, "Zone not found");
    if (req.body.name !== undefined) {
        const name = text(req.body.name, 80);
        if (name.length < 2) throw new ApiError(400, "Zone name is required");
        zone.name = name;
    }
    if (req.body.polygon !== undefined) zone.polygon = parsePolygon(req.body.polygon);
    if (req.body.status !== undefined) {
        if (!["ACTIVE", "INACTIVE"].includes(req.body.status)) throw new ApiError(400, "Invalid status");
        zone.status = req.body.status;
    }
    if (req.body.warehouse !== undefined) {
        if (!isObjectId(req.body.warehouse) || !(await Warehouse.exists({ _id: req.body.warehouse }))) throw new ApiError(400, "Select a warehouse");
        zone.warehouse = req.body.warehouse;
    }
    await zone.save();
    ok(res, "Zone updated", { id: zone._id, name: zone.name, polygon: zone.polygon, status: zone.status, warehouse: zone.warehouse });
});

const deleteZone = handle(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new ApiError(400, "Invalid zone");
    const zone = await DeliveryZone.findByIdAndDelete(req.params.id);
    if (!zone) throw new ApiError(404, "Zone not found");
    ok(res, "Zone deleted", { id: zone._id });
});

const listStock = handle(async (req, res) => {
    await stock.migrateLegacyStock();
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const filter = {};
    if (req.query.location === "production") filter.warehouse = null;
    else if (req.query.warehouse && isObjectId(req.query.warehouse)) filter.warehouse = req.query.warehouse;
    if (req.query.lowStock === "true") filter.$expr = { $lte: [{ $subtract: ["$stock", "$reservedStock"] }, "$lowStockThreshold"] };

    const search = String(req.query.search || "").trim();
    if (search) {
        const regex = new RegExp(esc(search), "i");
        const [products, variants] = await Promise.all([
            Product.find({ name: regex }).distinct("_id"),
            ProductVariant.find({ $or: [{ sku: regex }, { name: regex }] }).distinct("_id"),
        ]);
        filter.$or = [{ product: { $in: products } }, { variant: { $in: variants } }];
    }

    const [rows, total] = await Promise.all([
        StockBalance.find(filter)
            .populate("product", "name")
            .populate("variant", "name sku")
            .populate("warehouse", "name code")
            .sort({ updatedAt: -1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        StockBalance.countDocuments(filter),
    ]);

    ok(
        res,
        "Stock loaded",
        rows.map((row) => ({
            id: row._id,
            productId: row.product?._id,
            productName: row.product?.name || "",
            variantId: row.variant?._id,
            variantName: row.variant?.name || "",
            sku: row.variant?.sku || "",
            location: row.warehouse ? "warehouse" : "production",
            warehouseId: row.warehouse?._id || null,
            warehouseName: row.warehouse?.name || "Production",
            stock: row.stock,
            reservedStock: row.reservedStock,
            available: Math.max(0, row.stock - row.reservedStock),
            lowStockThreshold: row.lowStockThreshold,
        })),
        200,
        { pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } }
    );
});

const addProduction = handle(async (req, res) => {
    await stock.addProductionStock({
        variantId: req.body.variantId,
        quantity: req.body.quantity,
        note: req.body.note,
        actorName: req.user?.name || "",
    });
    ok(res, "Production stock added", { variantId: req.body.variantId });
});

const transfer = handle(async (req, res) => {
    await stock.transferStock({
        variantId: req.body.variantId,
        fromWarehouse: req.body.fromWarehouse || null,
        toWarehouse: req.body.toWarehouse || null,
        quantity: req.body.quantity,
        note: req.body.note,
        actorName: req.user?.name || "",
    });
    ok(res, "Stock transferred", { variantId: req.body.variantId });
});

const adjustStock = handle(async (req, res) => {
    await stock.adjustStock({
        variantId: req.body.variantId,
        warehouseId: req.body.warehouse || null,
        stock: req.body.stock,
        note: req.body.note,
        actorName: req.user?.name || "",
    });
    ok(res, "Stock corrected", { variantId: req.body.variantId });
});

const productSearchIds = async (search) => {
    const regex = new RegExp(esc(search), "i");
    const [products, variants] = await Promise.all([
        Product.find({ name: regex }).distinct("_id"),
        ProductVariant.find({ $or: [{ sku: regex }, { name: regex }] }).distinct("_id"),
    ]);
    return { products, variants };
};

const movementFilter = async (query) => {
    const filter = {};
    if (query.variant && isObjectId(query.variant)) filter.variant = query.variant;
    if (["PRODUCTION_IN", "TRANSFER", "ORDER_DEDUCT", "ORDER_RELEASE", "ADJUST"].includes(query.type)) filter.type = query.type;
    if (query.warehouse === "production") filter.$or = [{ fromProduction: true }, { toProduction: true }];
    else if (query.warehouse && isObjectId(query.warehouse)) {
        filter.$or = [{ fromWarehouse: query.warehouse }, { toWarehouse: query.warehouse }];
    }
    if (query.from || query.to) {
        filter.createdAt = {};
        if (query.from) filter.createdAt.$gte = new Date(`${query.from}T00:00:00.000Z`);
        if (query.to) filter.createdAt.$lte = new Date(`${query.to}T23:59:59.999Z`);
    }
    const search = String(query.search || "").trim();
    if (search) {
        const { products, variants } = await productSearchIds(search);
        const searchOr = [{ product: { $in: products } }, { variant: { $in: variants } }, { note: new RegExp(esc(search), "i") }];
        filter.$and = [...(filter.$and || []), { $or: searchOr }];
    }
    return filter;
};

const listMovements = handle(async (req, res) => {
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const filter = await movementFilter(req.query);
    const [rows, total] = await Promise.all([
        StockMovement.find(filter)
            .populate("variant", "sku name")
            .populate("product", "name")
            .populate("fromWarehouse", "name")
            .populate("toWarehouse", "name")
            .sort({ createdAt: -1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        StockMovement.countDocuments(filter),
    ]);
    ok(
        res,
        "Stock movements loaded",
        rows.map((row) => ({
            id: row._id,
            type: row.type,
            quantity: row.quantity,
            variantId: row.variant?._id ? String(row.variant._id) : null,
            productName: row.product?.name || "",
            variantName: row.variant?.name || "",
            sku: row.variant?.sku || "",
            fromWarehouseId: row.fromWarehouse?._id ? String(row.fromWarehouse._id) : null,
            toWarehouseId: row.toWarehouse?._id ? String(row.toWarehouse._id) : null,
            fromProduction: Boolean(row.fromProduction),
            toProduction: Boolean(row.toProduction),
            from: row.fromProduction ? "Production" : row.fromWarehouse?.name || "—",
            to: row.toProduction ? "Production" : row.toWarehouse?.name || "—",
            note: row.note,
            actorName: row.actorName,
            createdAt: row.createdAt,
        })),
        200,
        { pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } }
    );
});

const updateMovement = handle(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new ApiError(400, "Invalid stock entry");
    await stock.updateStockMovement({
        id: req.params.id,
        quantity: req.body.quantity,
        fromWarehouse: req.body.fromWarehouse || null,
        toWarehouse: req.body.toWarehouse || null,
        note: req.body.note,
        actorName: req.user?.name || "",
    });
    ok(res, "Stock entry updated", { id: req.params.id });
});

const removeMovement = handle(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new ApiError(400, "Invalid stock entry");
    await stock.deleteStockMovement(req.params.id);
    ok(res, "Stock entry deleted", { id: req.params.id });
});

const stockReport = handle(async (req, res) => {
    await stock.migrateLegacyStock();
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const balanceMatch = {};
    if (req.query.warehouse === "production") balanceMatch.warehouse = null;
    else if (req.query.warehouse && isObjectId(req.query.warehouse)) balanceMatch.warehouse = new mongoose.Types.ObjectId(req.query.warehouse);

    const search = String(req.query.search || "").trim();
    if (search) {
        const { products, variants } = await productSearchIds(search);
        balanceMatch.$or = [{ product: { $in: products } }, { variant: { $in: variants } }];
    }

    const movementMatch = { type: { $in: ["ORDER_DEDUCT", "ORDER_RELEASE"] } };
    if (req.query.warehouse === "production") movementMatch._id = null;
    else if (req.query.warehouse && isObjectId(req.query.warehouse)) {
        const warehouseId = new mongoose.Types.ObjectId(req.query.warehouse);
        movementMatch.$or = [{ fromWarehouse: warehouseId }, { toWarehouse: warehouseId }];
    }
    if (search) {
        const { products, variants } = await productSearchIds(search);
        movementMatch.$and = [{ $or: [{ product: { $in: products } }, { variant: { $in: variants } }] }];
    }
    if (req.query.from || req.query.to) {
        movementMatch.createdAt = {};
        if (req.query.from) movementMatch.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
        if (req.query.to) movementMatch.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
    }

    const soldWarehouseExpr = {
        $cond: [{ $eq: ["$type", "ORDER_DEDUCT"] }, "$fromWarehouse", "$toWarehouse"],
    };

    const [locationRows, soldAgg, soldTotalAgg, soldSummary] = await Promise.all([
        StockBalance.aggregate([
            { $match: balanceMatch },
            {
                $group: {
                    _id: "$warehouse",
                    stock: { $sum: "$stock" },
                    reservedStock: { $sum: "$reservedStock" },
                    products: { $sum: 1 },
                },
            },
        ]),
        StockMovement.aggregate([
            { $match: movementMatch },
            {
                $group: {
                    _id: { variant: "$variant", warehouse: soldWarehouseExpr },
                    product: { $first: "$product" },
                    sold: { $sum: { $cond: [{ $eq: ["$type", "ORDER_DEDUCT"] }, "$quantity", 0] } },
                    returned: { $sum: { $cond: [{ $eq: ["$type", "ORDER_RELEASE"] }, "$quantity", 0] } },
                },
            },
            { $sort: { sold: -1, returned: -1 } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum },
        ]),
        StockMovement.aggregate([
            { $match: movementMatch },
            { $group: { _id: { variant: "$variant", warehouse: soldWarehouseExpr } } },
            { $count: "total" },
        ]),
        StockMovement.aggregate([
            { $match: movementMatch },
            {
                $group: {
                    _id: null,
                    sold: { $sum: { $cond: [{ $eq: ["$type", "ORDER_DEDUCT"] }, "$quantity", 0] } },
                    returned: { $sum: { $cond: [{ $eq: ["$type", "ORDER_RELEASE"] }, "$quantity", 0] } },
                },
            },
        ]),
    ]);

    const warehouseIds = [
        ...new Set(
            [...locationRows.map((row) => row._id), ...soldAgg.map((row) => row._id.warehouse)]
                .filter(Boolean)
                .map(String)
        ),
    ];
    const variantIds = [...new Set(soldAgg.map((row) => String(row._id.variant)).filter(Boolean))];
    const [warehouses, variants, balances] = await Promise.all([
        warehouseIds.length ? Warehouse.find({ _id: { $in: warehouseIds } }).select("name code").lean() : [],
        variantIds.length ? ProductVariant.find({ _id: { $in: variantIds } }).populate("product", "name").select("name sku product").lean() : [],
        variantIds.length
            ? StockBalance.find({
                  variant: { $in: variantIds },
                  warehouse: { $in: soldAgg.map((row) => row._id.warehouse || null) },
              }).lean()
            : [],
    ]);
    const warehouseMap = new Map(warehouses.map((row) => [String(row._id), row]));
    const variantMap = new Map(variants.map((row) => [String(row._id), row]));
    const balanceMap = new Map(balances.map((row) => [`${row.variant}:${row.warehouse || "production"}`, row]));

    const locations = locationRows
        .map((row) => ({
            warehouseId: row._id || null,
            warehouseName: row._id ? warehouseMap.get(String(row._id))?.name || "Warehouse" : "Production",
            stock: row.stock,
            reservedStock: row.reservedStock,
            available: Math.max(0, row.stock - row.reservedStock),
            products: row.products,
        }))
        .sort((a, b) => a.warehouseName.localeCompare(b.warehouseName));

    const productionStock = locations.find((row) => !row.warehouseId)?.stock || 0;
    const warehouseStock = locations.filter((row) => row.warehouseId).reduce((sum, row) => sum + row.stock, 0);
    const sold = soldSummary[0]?.sold || 0;
    const returned = soldSummary[0]?.returned || 0;
    const soldTotal = soldTotalAgg[0]?.total || 0;

    ok(res, "Stock report loaded", {
        summary: {
            productionStock,
            warehouseStock,
            totalStock: productionStock + warehouseStock,
            sold,
            returned,
            netSold: Math.max(0, sold - returned),
        },
        locations,
        sold: soldAgg.map((row) => {
            const variant = variantMap.get(String(row._id.variant));
            const balance = balanceMap.get(`${row._id.variant}:${row._id.warehouse || "production"}`);
            return {
                variantId: row._id.variant,
                productName: variant?.product?.name || "",
                variantName: variant?.name || "",
                sku: variant?.sku || "",
                warehouseId: row._id.warehouse || null,
                warehouseName: row._id.warehouse ? warehouseMap.get(String(row._id.warehouse))?.name || "Warehouse" : "Production",
                sold: row.sold,
                returned: row.returned,
                netSold: Math.max(0, row.sold - row.returned),
                stockLeft: balance?.stock || 0,
            };
        }),
    }, 200, {
        pagination: { total: soldTotal, page: pageNum, pages: Math.ceil(soldTotal / limitNum) || 1, limit: limitNum },
    });
});

const listVariantOptions = handle(async (req, res) => {
    const search = String(req.query.search || "").trim();
    const filter = {};
    if (search) {
        const regex = new RegExp(esc(search), "i");
        const products = await Product.find({ name: regex }).distinct("_id");
        filter.$or = [{ sku: regex }, { name: regex }, { product: { $in: products } }];
    }
    const variants = await ProductVariant.find(filter).populate("product", "name").sort({ sku: 1 }).limit(1000).lean();
    ok(
        res,
        "Variants loaded",
        variants.map((variant) => ({
            id: variant._id,
            label: `${variant.product?.name || "Product"} · ${variant.name} · ${variant.sku}`,
            sku: variant.sku,
        }))
    );
});

const resolveServiceArea = handle(async (req, res) => {
    ok(res, "Service area checked", await resolveWarehouse(req.query.lat, req.query.lng));
});

module.exports = {
    listWarehouses,
    createWarehouse,
    updateWarehouse,
    deleteWarehouse,
    listZones,
    createZone,
    updateZone,
    deleteZone,
    listStock,
    addProduction,
    transfer,
    adjustStock,
    stockReport,
    listMovements,
    updateMovement,
    removeMovement,
    listVariantOptions,
    resolveServiceArea,
};
