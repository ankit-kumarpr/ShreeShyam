// Mirrors the backend's password policy.
export const PASSWORD_RULES = [
  { label: "At least 8 characters", error: "Password must be at least 8 characters", test: (v) => v.length >= 8 },
  { label: "At least one letter", error: "Include at least one letter", test: (v) => /[A-Za-z]/.test(v) },
  { label: "At least one number", error: "Include at least one number", test: (v) => /\d/.test(v) },
];

export const digitsOnly = (v) => v.replace(/\D/g, "");

export const ACCOUNT_CODE_FIELDS = { EMAIL_EXISTS: "email", PHONE_EXISTS: "phone" };

export const rules = {
  required: (label) => (v) => (String(v ?? "").trim() ? "" : `${label} is required`),
  email: (v) => {
    if (!v.trim()) return "Email address is required";
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Enter a valid email address";
  },
  name: (v) => {
    const name = v.trim();
    if (!name) return "Enter your full name";
    if (name.length < 2) return "Name must be at least 2 characters";
    return name.length > 80 ? "Name is too long" : "";
  },
  loginPassword: (v) => (v ? "" : "Enter your password"),
  password: (v) => {
    if (!v) return "Enter a password";
    if (v.length > 72) return "Password is too long";
    return PASSWORD_RULES.find((r) => !r.test(v))?.error || "";
  },
  confirmPassword: (v, all) => (!v ? "Confirm your password" : v === all.password ? "" : "Passwords do not match"),
  phone: (v) => {
    if (!v.trim()) return "Mobile number is required";
    return /^[6-9]\d{9}$/.test(v.replace(/\s/g, "")) ? "" : "Enter a valid 10-digit mobile number";
  },
  pincode: (v) => {
    if (!v.trim()) return "Pincode is required";
    return /^[1-9]\d{5}$/.test(v.trim()) ? "" : "Enter a valid 6-digit pincode";
  },
  minLength: (label, n) => (v) => {
    if (!v.trim()) return `${label} is required`;
    return v.trim().length >= n ? "" : `${label} must be at least ${n} characters`;
  },
};

export function validate(values, schema) {
  const errors = {};
  for (const [key, rule] of Object.entries(schema)) {
    const message = rule(values[key] ?? "", values);
    if (message) errors[key] = message;
  }
  return errors;
}
