import { useCallback, useState } from "react";
import { validate } from "@/utils/validation";

export function useForm(initialValues, schema) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const setValue = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: "" } : e));
  }, []);

  const setMany = useCallback((patch) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, ""])) }));
  }, []);

  // `clean` optionally filters typed input, e.g. digits only.
  const field = (name, clean) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValue(name, e.target.type === "checkbox" ? e.target.checked : clean ? clean(e.target.value) : e.target.value),
  });

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setFormError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Errors thrown by onValid land on their fields, or in formError.
  // `codeFields` maps an API error code to the field it belongs to.
  const handleSubmit = (onValid, codeFields = {}) => async (e) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const show = (found) => {
      setErrors(found);
      form.elements[Object.keys(found)[0]]?.focus?.();
    };
    setFormError("");
    const found = validate(values, schema);
    setErrors(found);
    if (Object.keys(found).length) return show(found);

    setSubmitting(true);
    try {
      await onValid(values);
    } catch (error) {
      const mapped = Object.fromEntries(Object.entries(error.fieldErrors || {}).filter(([k]) => k in values));
      if (codeFields[error.code]) mapped[codeFields[error.code]] = error.message;
      if (Object.keys(mapped).length) show(mapped);
      else setFormError(error.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return { values, errors, formError, submitting, field, setValue, setMany, handleSubmit, reset };
}
