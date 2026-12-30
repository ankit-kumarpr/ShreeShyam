const CompanyProfile = require("../models/CompanyProfile");
const AppPage = require("../models/AppPage");
const Faq = require("../models/Faq");
const { deleteCloudinaryImage } = require("../utils/catalogHelpers");
const { ApiError, handle, ok } = require("../utils/apiError");
const {
    PAGE_SLUGS,
    text,
    ensureContent,
    serializeCompany,
    serializePage,
    serializeFaq,
} = require("../services/content.service");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+0-9][0-9\s-]{7,18}$/;
const GST = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT = /^[0-9]{9,18}$/;
const PINCODE = /^[1-9][0-9]{5}$/;

const fail = (message) => {
    throw new ApiError(400, message);
};

const optional = (value, pattern, message) => {
    if (!value) return "";
    if (!pattern.test(value)) fail(message);
    return value;
};

const noStore = (res) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
};

const getPublicContent = handle(async (req, res) => {
    noStore(res);
    const company = await ensureContent();
    const [pages, faqs] = await Promise.all([
        AppPage.find({ slug: { $in: PAGE_SLUGS } }).lean(),
        Faq.find({ status: "ACTIVE" }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    ]);
    const pageMap = Object.fromEntries(pages.map((page) => [page.slug, serializePage(page, company)]));
    ok(res, "Content loaded", {
        company: serializeCompany(company),
        faqs: faqs.map(serializeFaq),
        pages: pageMap,
    });
});

const getPublicFaqs = handle(async (req, res) => {
    noStore(res);
    await ensureContent();
    const faqs = await Faq.find({ status: "ACTIVE" }).sort({ sortOrder: 1, createdAt: 1 }).lean();
    ok(res, "FAQs loaded", faqs.map(serializeFaq));
});

const getPublicPage = handle(async (req, res) => {
    noStore(res);
    const slug = String(req.params.slug || "");
    if (!PAGE_SLUGS.includes(slug)) throw new ApiError(404, "Page not found");
    const company = await ensureContent();
    const page = await AppPage.findOne({ slug }).lean();
    if (!page) throw new ApiError(404, "Page not found");
    ok(res, "Page loaded", serializePage(page, company));
});

const getCompany = handle(async (req, res) => {
    const company = await ensureContent();
    ok(res, "Company profile loaded", serializeCompany(company, { admin: true }));
});

const updateCompany = handle(async (req, res) => {
    await ensureContent();
    const companyName = text(req.body.companyName, 80);
    if (companyName.length < 2) fail("Company name is required");

    const email = text(req.body.email, 120).toLowerCase();
    const phone = text(req.body.phone, 20);
    const alternatePhone = text(req.body.alternatePhone, 20);
    const website = text(req.body.website, 160);
    const pincode = text(req.body.pincode, 6);
    const gstNumber = text(req.body.gstNumber, 15).toUpperCase();
    const ifsc = text(req.body.ifsc, 11).toUpperCase();
    const accountNumber = text(req.body.accountNumber, 18);

    if (email) optional(email, EMAIL, "Enter a valid email");
    if (phone) optional(phone, PHONE, "Enter a valid phone number");
    if (alternatePhone) optional(alternatePhone, PHONE, "Enter a valid alternate phone number");
    if (website && !/^https?:\/\/.+/i.test(website)) fail("Website must start with http:// or https://");
    if (pincode) optional(pincode, PINCODE, "Enter a valid 6-digit pincode");
    optional(gstNumber, GST, "Enter a valid GST number");
    optional(ifsc, IFSC, "Enter a valid IFSC code");
    optional(accountNumber, ACCOUNT, "Account number must be 9 to 18 digits");

    const company = await CompanyProfile.findOneAndUpdate(
        { key: "default" },
        {
            companyName,
            tagline: text(req.body.tagline, 160),
            email,
            phone,
            alternatePhone,
            website,
            addressLine1: text(req.body.addressLine1, 120),
            addressLine2: text(req.body.addressLine2, 120),
            city: text(req.body.city, 60),
            state: text(req.body.state, 60),
            pincode,
            country: text(req.body.country, 60) || "India",
            gstNumber,
            accountHolderName: text(req.body.accountHolderName, 80),
            bankName: text(req.body.bankName, 80),
            accountNumber,
            ifsc,
            branch: text(req.body.branch, 80),
            upiId: text(req.body.upiId, 80),
        },
        { returnDocument: "after" }
    );
    ok(res, "Company profile saved", serializeCompany(company, { admin: true }));
});

const updateLogo = handle(async (req, res) => {
    const company = await ensureContent();
    if (!req.file) fail("Logo image is required");
    const previous = company.logoPublicId;
    company.logo = req.file.path;
    company.logoPublicId = req.file.filename;
    await company.save();
    if (previous && previous !== company.logoPublicId) await deleteCloudinaryImage(previous);
    ok(res, "Company logo updated", serializeCompany(company, { admin: true }));
});

const removeLogo = handle(async (req, res) => {
    const company = await ensureContent();
    const previous = company.logoPublicId;
    company.logo = "";
    company.logoPublicId = "";
    await company.save();
    if (previous) await deleteCloudinaryImage(previous);
    ok(res, "Company logo removed", serializeCompany(company, { admin: true }));
});

const getPages = handle(async (req, res) => {
    const company = await ensureContent();
    const pages = await AppPage.find({ slug: { $in: PAGE_SLUGS } }).lean();
    ok(res, "Pages loaded", pages.map((page) => serializePage(page, company)));
});

const updatePage = handle(async (req, res) => {
    const slug = String(req.params.slug || "");
    if (!PAGE_SLUGS.includes(slug)) throw new ApiError(404, "Page not found");
    const company = await ensureContent();
    const title = text(req.body.title, 80);
    const body = text(req.body.body, 20000);
    if (title.length < 2) fail("Title is required");
    if (body.length < 10) fail("Content must be at least 10 characters");

    const supportEmail = text(req.body.supportEmail, 120).toLowerCase();
    const supportPhone = text(req.body.supportPhone, 20);
    if (slug === "help") {
        if (supportEmail) optional(supportEmail, EMAIL, "Enter a valid support email");
        if (supportPhone) optional(supportPhone, PHONE, "Enter a valid support phone");
    }

    const page = await AppPage.findOneAndUpdate(
        { slug },
        {
            title,
            body,
            tagline: text(req.body.tagline, 160),
            mission: text(req.body.mission, 1000),
            vision: text(req.body.vision, 1000),
            whyChoose: text(req.body.whyChoose, 1000),
            supportHours: text(req.body.supportHours, 80),
            supportEmail: slug === "help" ? supportEmail : "",
            supportPhone: slug === "help" ? supportPhone : "",
        },
        { returnDocument: "after" }
    );
    ok(res, "Page saved", serializePage(page, company));
});

const listFaqs = handle(async (req, res) => {
    await ensureContent();
    const faqs = await Faq.find().sort({ sortOrder: 1, createdAt: 1 }).lean();
    ok(res, "FAQs loaded", faqs.map(serializeFaq));
});

const saveFaq = async (req, existing) => {
    const question = text(req.body.question, 200);
    const answer = text(req.body.answer, 2000);
    if (question.length < 5) fail("Question must be at least 5 characters");
    if (answer.length < 5) fail("Answer must be at least 5 characters");
    const sortOrder = Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : existing?.sortOrder || 0;
    const status = req.body.status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
    return { question, answer, sortOrder, status };
};

const createFaq = handle(async (req, res) => {
    await ensureContent();
    const payload = await saveFaq(req);
    if (!req.body.sortOrder && req.body.sortOrder !== 0) {
        const last = await Faq.findOne().sort({ sortOrder: -1 }).lean();
        payload.sortOrder = (last?.sortOrder || 0) + 1;
    }
    const faq = await Faq.create(payload);
    ok(res, "FAQ created", serializeFaq(faq), 201);
});

const updateFaq = handle(async (req, res) => {
    const faq = await Faq.findById(req.params.id);
    if (!faq) throw new ApiError(404, "FAQ not found");
    Object.assign(faq, await saveFaq(req, faq));
    await faq.save();
    ok(res, "FAQ updated", serializeFaq(faq));
});

const deleteFaq = handle(async (req, res) => {
    const faq = await Faq.findByIdAndDelete(req.params.id);
    if (!faq) throw new ApiError(404, "FAQ not found");
    ok(res, "FAQ deleted", { id: String(faq._id) });
});

module.exports = {
    getPublicContent,
    getPublicFaqs,
    getPublicPage,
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
};
