const mongoose = require("mongoose");

const customerWishlistSchema = new mongoose.Schema(
    {
        customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true, unique: true },
        products: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    },
    { timestamps: true, versionKey: false }
);

customerWishlistSchema.index({ products: 1 });

module.exports = mongoose.model("CustomerWishlist", customerWishlistSchema);
