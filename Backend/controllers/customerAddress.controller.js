const CustomerAddress = require("../models/CustomerAddress");
const { ApiError, handle, ok } = require("../utils/apiError");
const { withLockedTransaction } = require("../utils/transaction");

const MAX_ADDRESSES = 20;
const { ADDRESS_FIELD_NAMES } = CustomerAddress;

const serializeAddress = (address) => ({
    id: address._id,
    ...Object.fromEntries(ADDRESS_FIELD_NAMES.map((key) => [key, address[key] ?? (key === "latitude" || key === "longitude" ? null : "")])),
    isDefault: Boolean(address.isDefault),
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
});

const pick = (body) =>
    Object.fromEntries(
        ADDRESS_FIELD_NAMES.filter((key) => body[key] !== undefined).map((key) => [
            key,
            key === "latitude" || key === "longitude" ? body[key] ?? null : body[key] ?? "",
        ])
    );

const findOwned = async (customer, id, session = null) => {
    const address = await CustomerAddress.findOne({ _id: id, customer }).session(session).lean();
    if (!address) throw new ApiError(404, "Address not found", "ADDRESS_NOT_FOUND");
    return address;
};

const clearDefault = (customer, session) =>
    CustomerAddress.updateMany({ customer, isDefault: true }, { $set: { isDefault: false } }, { session });

const listAddresses = handle(async (req, res) => {
    const addresses = await CustomerAddress.find({ customer: req.customer._id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    ok(res, "Addresses loaded", addresses.map(serializeAddress));
});

const getAddress = handle(async (req, res) => {
    ok(res, "Address loaded", serializeAddress(await findOwned(req.customer._id, req.params.addressId)));
});

const createAddress = handle(async (req, res) => {
    const customer = req.customer._id;
    const created = await withLockedTransaction(`address:${customer}`, async (session) => {
        const count = await CustomerAddress.countDocuments({ customer }).session(session);
        if (count >= MAX_ADDRESSES) throw new ApiError(409, `You can save up to ${MAX_ADDRESSES} addresses`, "ADDRESS_LIMIT");
        const isDefault = count === 0 || req.body.isDefault === true;
        if (isDefault) await clearDefault(customer, session);
        const [doc] = await CustomerAddress.create([{ ...pick(req.body), customer, isDefault }], { session });
        return doc.toObject();
    });
    ok(res, "Address added", serializeAddress(created), 201);
});

const updateAddress = handle(async (req, res) => {
    const customer = req.customer._id;
    const changes = pick(req.body);
    if (!Object.keys(changes).length && req.body.isDefault === undefined)
        throw new ApiError(400, "Nothing to update", "NO_CHANGES");

    const updated = await withLockedTransaction(`address:${customer}`, async (session) => {
        const current = await findOwned(customer, req.params.addressId, session);
        const set = { ...changes };
        if (req.body.isDefault === true && !current.isDefault) {
            await clearDefault(customer, session);
            set.isDefault = true;
        } else if (req.body.isDefault === false && current.isDefault) {
            throw new ApiError(400, "Choose another address as default instead", "DEFAULT_REQUIRED");
        }
        return CustomerAddress.findOneAndUpdate(
            { _id: current._id, customer },
            { $set: set },
            { session, returnDocument: "after", runValidators: true }
        ).lean();
    });
    ok(res, "Address updated", serializeAddress(updated));
});

const setDefaultAddress = handle(async (req, res) => {
    const customer = req.customer._id;
    const updated = await withLockedTransaction(`address:${customer}`, async (session) => {
        const current = await findOwned(customer, req.params.addressId, session);
        if (current.isDefault) return current;
        await clearDefault(customer, session);
        return CustomerAddress.findOneAndUpdate(
            { _id: current._id, customer },
            { $set: { isDefault: true } },
            { session, returnDocument: "after" }
        ).lean();
    });
    ok(res, "Default address updated", serializeAddress(updated));
});

const deleteAddress = handle(async (req, res) => {
    const customer = req.customer._id;
    const result = await withLockedTransaction(`address:${customer}`, async (session) => {
        const current = await findOwned(customer, req.params.addressId, session);
        await CustomerAddress.deleteOne({ _id: current._id, customer }, { session });
        let nextDefault = null;
        if (current.isDefault) {
            nextDefault = await CustomerAddress.findOneAndUpdate(
                { customer },
                { $set: { isDefault: true } },
                { session, sort: { createdAt: -1 }, returnDocument: "after" }
            ).lean();
        }
        return { id: current._id, defaultAddressId: nextDefault?._id || null };
    });
    ok(res, "Address deleted", result);
});

module.exports = { listAddresses, getAddress, createAddress, updateAddress, setDefaultAddress, deleteAddress, findOwned };
