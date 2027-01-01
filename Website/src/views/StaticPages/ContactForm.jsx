"use client";

import { Mail } from "lucide-react";
import Button from "@/components/common/Button";
import { Input, Select, Textarea } from "@/components/forms/Field";
import { useForm } from "@/hooks/useForm";
import { useAuthStore } from "@/store/authStore";
import { rules } from "@/utils/validation";

const schema = {
  name: rules.name,
  phone: rules.phone,
  subject: rules.required("Subject"),
  message: rules.minLength("Message", 10),
};

// There is no contact API, so the message opens in the shopper's email app.
export default function ContactForm({ to }) {
  const user = useAuthStore((s) => s.user);
  return <Form key={user?.id || "guest"} to={to} user={user} />;
}

function Form({ to, user }) {
  const { field, handleSubmit } = useForm({ name: user?.name || "", phone: user?.phone || "", subject: "", message: "" }, schema);
  const submit = handleSubmit((v) => {
    const body = `${v.message.trim()}\n\n${v.name.trim()}\nPhone: ${v.phone}${user ? `\nCustomer ID: ${user.customerId}` : ""}`;
    window.location.assign(`mailto:${to}?subject=${encodeURIComponent(v.subject)}&body=${encodeURIComponent(body)}`);
  });

  return (
    <form noValidate className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-7" onSubmit={submit}>
      <h2 className="text-xl sm:col-span-2">Send us a message</h2>
      <Input label="Full Name" autoComplete="name" maxLength={80} placeholder="Enter your name" {...field("name")} />
      <Input label="Mobile Number" type="tel" inputMode="numeric" maxLength={10} placeholder="10-digit number" {...field("phone")} />
      <Select label="Subject" className="sm:col-span-2" placeholder="Choose a topic" options={["Order issue", "Delivery", "Refund", "Product quality", "Other"]} {...field("subject")} />
      <Textarea label="Message" className="sm:col-span-2" maxLength={1500} placeholder="How can we help?" {...field("message")} />
      <Button type="submit" size="lg" className="sm:col-span-2"><Mail className="size-4" aria-hidden /> Continue in Email App</Button>
      <p className="text-center text-xs text-muted-strong sm:col-span-2">This opens your email app with the message ready to send to {to}.</p>
    </form>
  );
}
