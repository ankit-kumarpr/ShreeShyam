const ProductVariant = require("../models/ProductVariant");
const { ApiError } = require("../utils/apiError");
const stock = require("./stock.service");

const ordered = (items) => [...items].sort((a, b) => String(a.variantId).localeCompare(String(b.variantId)));

const deductStock = async (items, session, warehouseId = null, note = "Order placed") => {
    if (warehouseId) return stock.deductWarehouseStock(items, warehouseId, session, note);
    for (const item of ordered(items)) {
        const res = await ProductVariant.updateOne(
            {
                _id: item.variantId,
                product: item.productId,
                status: "ACTIVE",
                $expr: {
                    $gte: [{ $subtract: [{ $ifNull: ["$stock", 0] }, { $ifNull: ["$reservedStock", 0] }] }, item.quantity],
                },
            },
            { $inc: { stock: -item.quantity } },
            { session }
        );
        if (!res.modifiedCount)
            throw new ApiError(409, `${item.productName} (${item.variantName}) does not have enough stock`, "INSUFFICIENT_STOCK", {
                productId: item.productId,
                variantId: item.variantId,
            });
    }
};

const releaseOrderInventory = async (order, session) => {
    if (order.inventoryState === "DEDUCTED") {
        if (order.warehouse) await stock.releaseWarehouseStock(order, session);
        else {
            for (const item of ordered(order.items)) {
                await ProductVariant.updateOne({ _id: item.variantId }, { $inc: { stock: item.quantity } }, { session });
            }
        }
    }
    return "RELEASED";
};

module.exports = { deductStock, releaseOrderInventory };
