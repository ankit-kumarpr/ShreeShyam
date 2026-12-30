const mongoose = require("mongoose");
const ProductVariant = require("../models/ProductVariant");
const StockBalance = require("../models/StockBalance");
const StockMovement = require("../models/StockMovement");
const Warehouse = require("../models/Warehouse");
const { ApiError } = require("../utils/apiError");
const { resolveWarehouse } = require("./fulfillment.service");
const { withTransaction } = require("../utils/transaction");

const availableOf = (row) => Math.max(0, (row?.stock || 0) - (row?.reservedStock || 0));

const syncVariantTotals = async (variantIds, session = null) => {
    const ids = [...new Set(variantIds.map(String))];
    if (!ids.length) return;
    const totals = await StockBalance.aggregate([
        { $match: { variant: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) } } },
        { $group: { _id: "$variant", stock: { $sum: "$stock" }, reservedStock: { $sum: "$reservedStock" } } },
    ]).session(session);
    const totalMap = new Map(totals.map((row) => [String(row._id), row]));
    await Promise.all(
        ids.map((id) =>
            ProductVariant.updateOne(
                { _id: id },
                {
                    stock: totalMap.get(id)?.stock || 0,
                    reservedStock: totalMap.get(id)?.reservedStock || 0,
                },
                { session }
            )
        )
    );
};

let legacyMigrationDone = false;
let legacyMigrationPromise = null;

const migrateLegacyStock = async () => {
    if (legacyMigrationDone) return;
    if (legacyMigrationPromise) return legacyMigrationPromise;

    legacyMigrationPromise = (async () => {
        const variants = await ProductVariant.find({}).select("_id product stock reservedStock lowStockThreshold").lean();
        if (!variants.length) {
            legacyMigrationDone = true;
            return;
        }
        const existing = new Set((await StockBalance.distinct("variant")).map(String));
        const missing = variants.filter((variant) => !existing.has(String(variant._id)));
        if (missing.length) {
            await StockBalance.insertMany(
                missing.map((variant) => ({
                    product: variant.product,
                    variant: variant._id,
                    warehouse: null,
                    stock: variant.stock || 0,
                    reservedStock: Math.min(variant.reservedStock || 0, variant.stock || 0),
                    lowStockThreshold: variant.lowStockThreshold || 5,
                })),
                { ordered: false }
            );
        }
        legacyMigrationDone = true;
    })().finally(() => {
        legacyMigrationPromise = null;
    });

    return legacyMigrationPromise;
};

const ensureProductionBalance = async (variant, session = null) => {
    await migrateLegacyStock();
    const existing = await StockBalance.findOne({ variant: variant._id, warehouse: null }).session(session);
    if (existing) return existing;
    const [created] = await StockBalance.create(
        [
            {
                product: variant.product,
                variant: variant._id,
                warehouse: null,
                stock: 0,
                reservedStock: 0,
                lowStockThreshold: variant.lowStockThreshold || 5,
            },
        ],
        { session }
    );
    return created;
};

const seedVariantStock = async (variants, session = null) => {
    if (!variants.length) return;
    await StockBalance.insertMany(
        variants.map((variant) => ({
            product: variant.product,
            variant: variant._id,
            warehouse: null,
            stock: variant.stock || 0,
            reservedStock: 0,
            lowStockThreshold: variant.lowStockThreshold || 5,
        })),
        { session, ordered: false }
    );
};

const adjustProductionStock = async (variant, nextStock, session = null) => {
    const balance = await ensureProductionBalance(variant, session);
    const stock = Number(nextStock);
    if (!Number.isFinite(stock) || stock < 0) throw new ApiError(400, "Production stock must be 0 or greater");
    if (stock < balance.reservedStock) throw new ApiError(400, "Production stock cannot be below reserved stock");
    balance.stock = stock;
    await balance.save({ session });
    await syncVariantTotals([variant._id], session);
};

const applyProductionDelta = async (variant, delta, session = null) => {
    if (!delta) return;
    const balance = await ensureProductionBalance(variant, session);
    const next = balance.stock + delta;
    if (next < balance.reservedStock || next < 0) throw new ApiError(400, "Production stock cannot go below zero");
    balance.stock = next;
    await balance.save({ session });
    await syncVariantTotals([variant._id], session);
};

const addProductionStock = async ({ variantId, quantity, note, actorName }) => {
    await migrateLegacyStock();
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) throw new ApiError(400, "Quantity must be a whole number greater than 0");
    const variant = await ProductVariant.findById(variantId);
    if (!variant) throw new ApiError(404, "Variant not found");
    const balance = await ensureProductionBalance(variant);
    balance.stock += qty;
    await balance.save();
    await syncVariantTotals([variant._id]);
    await StockMovement.create({
        product: variant.product,
        variant: variant._id,
        type: "PRODUCTION_IN",
        quantity: qty,
        toProduction: true,
        note: note || "",
        actorName: actorName || "",
    });
    return balance;
};

const transferStock = async ({ variantId, fromWarehouse, toWarehouse, quantity, note, actorName }) => {
    await migrateLegacyStock();
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) throw new ApiError(400, "Quantity must be a whole number greater than 0");
    const fromId = fromWarehouse || null;
    const toId = toWarehouse || null;
    if (String(fromId || "") === String(toId || "")) throw new ApiError(400, "Choose two different stock locations");
    if (fromId && !(await Warehouse.exists({ _id: fromId }))) throw new ApiError(404, "Source warehouse not found");
    if (toId && !(await Warehouse.exists({ _id: toId }))) throw new ApiError(404, "Destination warehouse not found");

    const variant = await ProductVariant.findById(variantId);
    if (!variant) throw new ApiError(404, "Variant not found");
    await ensureProductionBalance(variant);

    await withTransaction(async (session) => {
        if (toId) {
            await StockBalance.updateOne(
                { variant: variant._id, warehouse: toId },
                {
                    $setOnInsert: {
                        product: variant.product,
                        variant: variant._id,
                        warehouse: toId,
                        stock: 0,
                        reservedStock: 0,
                        lowStockThreshold: variant.lowStockThreshold || 5,
                    },
                },
                { upsert: true, session }
            );
        }
        const moved = await StockBalance.updateOne(
            {
                variant: variant._id,
                warehouse: fromId,
                $expr: { $gte: [{ $subtract: ["$stock", "$reservedStock"] }, qty] },
            },
            { $inc: { stock: -qty } },
            { session }
        );
        if (!moved.modifiedCount) throw new ApiError(409, "Not enough available stock to transfer");
        await StockBalance.updateOne({ variant: variant._id, warehouse: toId }, { $inc: { stock: qty } }, { session });
        await syncVariantTotals([variant._id], session);
        await StockMovement.create(
            [
                {
                    product: variant.product,
                    variant: variant._id,
                    type: "TRANSFER",
                    quantity: qty,
                    fromWarehouse: fromId,
                    toWarehouse: toId,
                    fromProduction: !fromId,
                    toProduction: !toId,
                    note: note || "",
                    actorName: actorName || "",
                },
            ],
            { session }
        );
    });
};

const overlayWarehouseStock = async (variants, { lat, lng, warehouseId = null, session = null } = {}) => {
    const resolved = warehouseId
        ? { enabled: true, deliverable: true, warehouse: { id: warehouseId }, zone: null }
        : await resolveWarehouse(lat, lng);
    const list = Array.isArray(variants) ? variants : [...variants.values()];
    if (!resolved.enabled) return resolved;
    if (!resolved.deliverable) {
        for (const variant of list) {
            variant.stock = 0;
            variant.reservedStock = 0;
        }
        return resolved;
    }
    const rows = await StockBalance.find({
        warehouse: resolved.warehouse.id,
        variant: { $in: list.map((variant) => variant._id) },
    })
        .session(session)
        .lean();
    const stockMap = new Map(rows.map((row) => [String(row.variant), row]));
    for (const variant of list) {
        const row = stockMap.get(String(variant._id));
        variant.stock = row?.stock || 0;
        variant.reservedStock = row?.reservedStock || 0;
    }
    return resolved;
};

const adjustStock = async ({ variantId, warehouseId, stock, note, actorName }) => {
    await migrateLegacyStock();
    const nextStock = Number(stock);
    if (!Number.isInteger(nextStock) || nextStock < 0) throw new ApiError(400, "Stock must be a whole number 0 or greater");
    const variant = await ProductVariant.findById(variantId);
    if (!variant) throw new ApiError(404, "Variant not found");
    const location = warehouseId || null;
    if (location && !(await Warehouse.exists({ _id: location }))) throw new ApiError(404, "Warehouse not found");
    if (!location) await ensureProductionBalance(variant);

    await withTransaction(async (session) => {
        const balance = await StockBalance.findOne({ variant: variant._id, warehouse: location }).session(session);
        if (!balance) throw new ApiError(404, "No stock row found for this location");
        if (nextStock < balance.reservedStock) throw new ApiError(400, "Stock cannot be below reserved stock");
        const delta = nextStock - balance.stock;
        if (!delta) return;
        balance.stock = nextStock;
        await balance.save({ session });
        await syncVariantTotals([variant._id], session);
        await StockMovement.create(
            [
                {
                    product: variant.product,
                    variant: variant._id,
                    type: "ADJUST",
                    quantity: Math.abs(delta),
                    fromWarehouse: delta < 0 ? location : null,
                    toWarehouse: delta > 0 ? location : null,
                    fromProduction: delta < 0 && !location,
                    toProduction: delta > 0 && !location,
                    note: note || (delta > 0 ? "Stock increased" : "Stock reduced"),
                    actorName: actorName || "",
                },
            ],
            { session }
        );
    });
};

const deductWarehouseStock = async (items, warehouseId, session, note = "Order placed") => {
    for (const item of [...items].sort((a, b) => String(a.variantId).localeCompare(String(b.variantId)))) {
        const updated = await StockBalance.updateOne(
            {
                variant: item.variantId,
                warehouse: warehouseId,
                $expr: { $gte: [{ $subtract: ["$stock", "$reservedStock"] }, item.quantity] },
            },
            { $inc: { stock: -item.quantity } },
            { session }
        );
        if (!updated.modifiedCount)
            throw new ApiError(409, `${item.productName} (${item.variantName}) is not available in your area`, "INSUFFICIENT_STOCK", {
                productId: item.productId,
                variantId: item.variantId,
            });
        await ProductVariant.updateOne({ _id: item.variantId }, { $inc: { stock: -item.quantity } }, { session });
        await StockMovement.create(
            [
                {
                    product: item.productId,
                    variant: item.variantId,
                    type: "ORDER_DEDUCT",
                    quantity: item.quantity,
                    fromWarehouse: warehouseId,
                    note,
                },
            ],
            { session }
        );
    }
};

const releaseWarehouseStock = async (order, session) => {
    if (!order.warehouse) return;
    for (const item of order.items) {
        await StockBalance.updateOne(
            { variant: item.variantId, warehouse: order.warehouse },
            { $inc: { stock: item.quantity } },
            { session }
        );
        await ProductVariant.updateOne({ _id: item.variantId }, { $inc: { stock: item.quantity } }, { session });
        await StockMovement.create(
            [
                {
                    product: item.productId,
                    variant: item.variantId,
                    type: "ORDER_RELEASE",
                    quantity: item.quantity,
                    toWarehouse: order.warehouse,
                    note: order.orderNumber ? `Order ${order.orderNumber} cancelled or payment released` : "Order cancelled or payment released",
                },
            ],
            { session }
        );
    }
};

const changeBalance = async ({ variant, warehouseId, delta, session }) => {
    const location = warehouseId || null;
    if (!location) await ensureProductionBalance(variant, session);
    else {
        await StockBalance.updateOne(
            { variant: variant._id, warehouse: location },
            {
                $setOnInsert: {
                    product: variant.product,
                    variant: variant._id,
                    warehouse: location,
                    stock: 0,
                    reservedStock: 0,
                    lowStockThreshold: variant.lowStockThreshold || 5,
                },
            },
            { upsert: true, session }
        );
    }
    if (delta < 0) {
        const moved = await StockBalance.updateOne(
            {
                variant: variant._id,
                warehouse: location,
                $expr: { $gte: [{ $subtract: ["$stock", "$reservedStock"] }, Math.abs(delta)] },
            },
            { $inc: { stock: delta } },
            { session }
        );
        if (!moved.modifiedCount) throw new ApiError(409, "Not enough available stock to change this entry");
        return;
    }
    if (delta > 0) await StockBalance.updateOne({ variant: variant._id, warehouse: location }, { $inc: { stock: delta } }, { session });
};

const reverseMovementStock = async (movement, variant, session) => {
    if (movement.type === "PRODUCTION_IN") {
        await changeBalance({ variant, warehouseId: null, delta: -movement.quantity, session });
        return;
    }
    if (movement.type === "TRANSFER") {
        const fromId = movement.fromProduction ? null : movement.fromWarehouse;
        const toId = movement.toProduction ? null : movement.toWarehouse;
        await changeBalance({ variant, warehouseId: toId, delta: -movement.quantity, session });
        await changeBalance({ variant, warehouseId: fromId, delta: movement.quantity, session });
        return;
    }
    throw new ApiError(400, "Only stock entry and assigned stock can be edited or deleted");
};

const applyMovementStock = async ({ movement, variant, quantity, fromWarehouse, toWarehouse, session }) => {
    if (movement.type === "PRODUCTION_IN") {
        await changeBalance({ variant, warehouseId: null, delta: quantity, session });
        return;
    }
    const fromId = fromWarehouse || null;
    const toId = toWarehouse || null;
    if (String(fromId || "") === String(toId || "")) throw new ApiError(400, "Choose two different stock locations");
    if (fromId && !(await Warehouse.exists({ _id: fromId }).session(session))) throw new ApiError(404, "Source warehouse not found");
    if (toId && !(await Warehouse.exists({ _id: toId }).session(session))) throw new ApiError(404, "Destination warehouse not found");
    await changeBalance({ variant, warehouseId: fromId, delta: -quantity, session });
    await changeBalance({ variant, warehouseId: toId, delta: quantity, session });
};

const sameLocation = (left, right) => String(left || "") === String(right || "");

const updateStockMovement = async ({ id, quantity, fromWarehouse, toWarehouse, note, actorName }) => {
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) throw new ApiError(400, "Quantity must be a whole number greater than 0");
    const movement = await StockMovement.findById(id);
    if (!movement) throw new ApiError(404, "Stock entry not found");
    if (!["PRODUCTION_IN", "TRANSFER"].includes(movement.type)) throw new ApiError(400, "Only stock entry and assigned stock can be edited");
    const variant = await ProductVariant.findById(movement.variant);
    if (!variant) throw new ApiError(404, "Variant not found");

    await withTransaction(async (session) => {
        const fresh = await StockMovement.findById(id).session(session);
        if (!fresh) throw new ApiError(404, "Stock entry not found");
        if (fresh.type === "PRODUCTION_IN") {
            await changeBalance({ variant, warehouseId: null, delta: qty - fresh.quantity, session });
        } else {
            const oldFrom = fresh.fromProduction ? null : fresh.fromWarehouse;
            const oldTo = fresh.toProduction ? null : fresh.toWarehouse;
            const newFrom = fromWarehouse || null;
            const newTo = toWarehouse || null;
            if (sameLocation(oldFrom, newFrom) && sameLocation(oldTo, newTo)) {
                const delta = qty - fresh.quantity;
                if (delta !== 0) {
                    await changeBalance({ variant, warehouseId: newFrom, delta: -delta, session });
                    await changeBalance({ variant, warehouseId: newTo, delta, session });
                }
            } else {
                await reverseMovementStock(fresh, variant, session);
                await applyMovementStock({
                    movement: fresh,
                    variant,
                    quantity: qty,
                    fromWarehouse: newFrom,
                    toWarehouse: newTo,
                    session,
                });
            }
            fresh.fromWarehouse = newFrom;
            fresh.toWarehouse = newTo;
            fresh.fromProduction = !newFrom;
            fresh.toProduction = !newTo;
        }
        fresh.quantity = qty;
        if (note !== undefined) fresh.note = String(note || "").slice(0, 200);
        fresh.actorName = actorName || fresh.actorName;
        await fresh.save({ session });
        await syncVariantTotals([variant._id], session);
    });
};

const deleteStockMovement = async (id) => {
    const movement = await StockMovement.findById(id);
    if (!movement) throw new ApiError(404, "Stock entry not found");
    if (!["PRODUCTION_IN", "TRANSFER"].includes(movement.type)) throw new ApiError(400, "Only stock entry and assigned stock can be deleted");
    const variant = await ProductVariant.findById(movement.variant);
    if (!variant) throw new ApiError(404, "Variant not found");

    await withTransaction(async (session) => {
        const fresh = await StockMovement.findById(id).session(session);
        if (!fresh) throw new ApiError(404, "Stock entry not found");
        await reverseMovementStock(fresh, variant, session);
        await fresh.deleteOne({ session });
        await syncVariantTotals([variant._id], session);
    });
};

module.exports = {
    availableOf,
    migrateLegacyStock,
    seedVariantStock,
    adjustProductionStock,
    applyProductionDelta,
    addProductionStock,
    transferStock,
    adjustStock,
    updateStockMovement,
    deleteStockMovement,
    overlayWarehouseStock,
    deductWarehouseStock,
    releaseWarehouseStock,
    syncVariantTotals,
};
