const CompanyProfile = require("../models/CompanyProfile");
const AppPage = require("../models/AppPage");
const Faq = require("../models/Faq");

const PAGE_SLUGS = ["about", "terms", "privacy", "refund", "shipping", "help"];

const DEFAULT_COMPANY = {
    key: "default",
    companyName: "Shree Shyam Traders",
    tagline: "Quality Groceries Delivered to Your Doorstep",
    email: "help@shreeshyamtraders.com",
    phone: "+91 1800 120 4400",
    website: "https://shreeshyamtraders.com",
    country: "India",
};

const DEFAULT_PAGES = {
    about: {
        slug: "about",
        title: "About Shree Shyam Traders",
        tagline: "Trusted grocery shopping for every neighbourhood",
        body: "Shree Shyam Traders helps families and working professionals restock kitchens with fresh produce, dairy, staples and household essentials — faster and more reliably.",
        mission: "Make everyday grocery shopping fresher, fairer and more dependable for every home we serve.",
        vision: "Become the most trusted neighbourhood grocery partner through quality checks, transparent pricing and delightful delivery.",
        whyChoose: "Quality-checked products, live order tracking, clear offers and support that actually responds.",
    },
    terms: {
        slug: "terms",
        title: "Terms & Conditions",
        body: "By using Shree Shyam Traders you agree to provide accurate delivery details, pay for confirmed orders, and follow cancellation rules. Product availability and prices may change. Offers are subject to minimum order values and expiry dates shown on each coupon.",
    },
    privacy: {
        slug: "privacy",
        title: "Privacy Policy",
        body: "Shree Shyam Traders collects account, address and order information only to fulfil grocery deliveries, process payments and improve your shopping experience. We do not sell personal data. You can request account updates or deletion through Help & Support.",
    },
    refund: {
        slug: "refund",
        title: "Refund Policy",
        body: [
            "## Cancellations",
            "You can cancel an order from the order details page until it has been packed.",
            "",
            "## Refunds",
            "When a paid online order is cancelled, the amount is refunded to the original payment method. Cash on Delivery orders cancelled before delivery are not charged.",
            "",
            "## Missing or damaged items",
            "Contact our support team with your order number and we will help you.",
        ].join("\n"),
    },
    shipping: {
        slug: "shipping",
        title: "Shipping Policy",
        body: [
            "## Delivery area",
            "We deliver within our service areas. Availability and stock depend on your delivery address and are checked at checkout.",
            "",
            "## Delivery charges",
            "Any delivery or handling charges are shown at checkout before you place your order.",
            "",
            "## Tracking your order",
            "You can follow each step of your order on the order details page. When your order is out for delivery, share the delivery code shown there with the delivery partner.",
        ].join("\n"),
    },
    help: {
        slug: "help",
        title: "Help & Support",
        body: "We are here to help with orders, payments, delivery and refunds.",
        supportHours: "8:00 AM – 10:00 PM, every day",
        supportEmail: "help@shreeshyamtraders.com",
        supportPhone: "+91 1800 120 4400",
    },
};

const DEFAULT_FAQS = [
    { question: "How is my order delivered?", answer: "We deliver orders through our regular delivery process. You can follow each step on the order details screen.", sortOrder: 1 },
    { question: "What is the minimum order value?", answer: "There is no minimum order value. Any delivery or handling charges are shown before you place your order.", sortOrder: 2 },
    { question: "Can I cancel my order?", answer: "You can cancel an order from the order details screen until it has been packed.", sortOrder: 3 },
    { question: "How do refunds work?", answer: "When a paid online order is cancelled, the amount is refunded to the original payment method.", sortOrder: 4 },
    { question: "What if an item is missing or damaged?", answer: "Contact our support team with your order number and we will help you.", sortOrder: 5 },
];

const text = (value, max) => String(value ?? "").trim().slice(0, max);

const formatAddress = (company) =>
    [company.addressLine1, company.addressLine2, company.city, company.state, company.pincode, company.country]
        .map((part) => String(part || "").trim())
        .filter(Boolean)
        .join(", ");

const serializeCompany = (company, { admin = false } = {}) => {
    const data = {
        companyName: company.companyName,
        tagline: company.tagline || "",
        logo: company.logo || "",
        email: company.email || "",
        phone: company.phone || "",
        alternatePhone: company.alternatePhone || "",
        website: company.website || "",
        addressLine1: company.addressLine1 || "",
        addressLine2: company.addressLine2 || "",
        city: company.city || "",
        state: company.state || "",
        pincode: company.pincode || "",
        country: company.country || "India",
        gstNumber: company.gstNumber || "",
        formattedAddress: formatAddress(company),
    };
    if (!admin) return data;
    return {
        ...data,
        accountHolderName: company.accountHolderName || "",
        bankName: company.bankName || "",
        accountNumber: company.accountNumber || "",
        ifsc: company.ifsc || "",
        branch: company.branch || "",
        upiId: company.upiId || "",
        updatedAt: company.updatedAt,
    };
};

const serializePage = (page, company) => {
    const data = {
        slug: page.slug,
        title: page.title,
        tagline: page.tagline || "",
        body: page.body || "",
        mission: page.mission || "",
        vision: page.vision || "",
        whyChoose: page.whyChoose || "",
        supportHours: page.supportHours || "",
        supportEmail: page.supportEmail || "",
        supportPhone: page.supportPhone || "",
        updatedAt: page.updatedAt,
    };
    if (page.slug === "help" && company) {
        data.supportEmail = data.supportEmail || company.email || "";
        data.supportPhone = data.supportPhone || company.phone || "";
    }
    return data;
};

const serializeFaq = (faq) => ({
    id: String(faq._id),
    question: faq.question,
    answer: faq.answer,
    sortOrder: faq.sortOrder,
    status: faq.status,
});

const ensureContent = async () => {
    const company = await CompanyProfile.findOneAndUpdate(
        { key: "default" },
        { $setOnInsert: DEFAULT_COMPANY },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    await Promise.all(
        PAGE_SLUGS.map((slug) =>
            AppPage.findOneAndUpdate(
                { slug },
                { $setOnInsert: DEFAULT_PAGES[slug] },
                { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
            )
        )
    );
    if ((await Faq.countDocuments()) === 0) await Faq.insertMany(DEFAULT_FAQS);
    return company;
};

module.exports = {
    PAGE_SLUGS,
    text,
    ensureContent,
    serializeCompany,
    serializePage,
    serializeFaq,
};
