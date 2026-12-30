const PERMISSION_GROUPS = [
    {
        key: "org",
        label: "Organization",
        permissions: [
            { key: "departments.view", label: "View departments" },
            { key: "departments.create", label: "Create department" },
            { key: "departments.edit", label: "Edit department" },
            { key: "departments.status", label: "Change department status" },
            { key: "departments.delete", label: "Delete department" },
            { key: "designations.view", label: "View designations" },
            { key: "designations.create", label: "Create designation" },
            { key: "designations.edit", label: "Edit designation" },
            { key: "designations.status", label: "Change designation status" },
            { key: "designations.delete", label: "Delete designation" },
            { key: "designations.permissions", label: "Set designation permissions" },
            { key: "staff.view", label: "View employees" },
            { key: "staff.create", label: "Create employee" },
            { key: "staff.edit", label: "Edit employee" },
            { key: "staff.delete", label: "Delete employee" },
            { key: "staff.permissions", label: "Assign employee permissions" },
            { key: "staff.status", label: "Change employee status" },
        ],
    },
    {
        key: "orders",
        label: "Orders",
        permissions: [
            { key: "orders.view", label: "View orders" },
            { key: "orders.update_status", label: "Update order status" },
            { key: "orders.collect_payment", label: "Record COD payment" },
        ],
    },
    {
        key: "customers",
        label: "Customers",
        permissions: [{ key: "customers.view", label: "View customers" }],
    },
];

const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.key));

const PERMISSION_SET = new Set(ALL_PERMISSION_KEYS);

const isValidPermission = (key) => PERMISSION_SET.has(String(key || ""));

const KEY_SHAPE = /^[a-z0-9]+(\.[a-z0-9_]+)+$/;

const sanitizePermissionList = (list) => {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const raw of list) {
        const key = String(raw || "").trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        if (!PERMISSION_SET.has(key) && !KEY_SHAPE.test(key)) continue;
        seen.add(key);
        out.push(key);
    }
    return out;
};

module.exports = {
    PERMISSION_GROUPS,
    ALL_PERMISSION_KEYS,
    PERMISSION_SET,
    isValidPermission,
    sanitizePermissionList,
};
