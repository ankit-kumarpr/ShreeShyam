"use client";

import { useState } from "react";
import { CircleCheck, Send } from "lucide-react";
import Button from "@/components/common/Button";
import { useForm } from "@/hooks/useForm";
import { engagementService } from "@/services/mockApi";
import { toast } from "@/store/uiStore";
import { rules } from "@/utils/validation";
import { inputClass } from "./Field";

const schema = { email: rules.email };

export default function NewsletterForm() {
  const [done, setDone] = useState("");
  const { field, errors, handleSubmit, submitting, reset } = useForm({ email: "" }, schema);
  const { error, ...input } = field("email");

  if (done) {
    return (
      <div className="flex animate-pop items-start gap-3 rounded-2xl bg-white/10 p-4 text-sm text-white" role="status">
        <CircleCheck className="size-5 shrink-0 text-lime-300" aria-hidden />
        <div>
          <p className="font-bold">Thanks! {done} was accepted.</p>
          <p className="mt-0.5 text-white/70">This is a demo form, so no subscription was created.</p>
          <button type="button" className="mt-2 font-bold text-lime-300 hover:underline" onClick={() => { reset(); setDone(""); }}>Use another email</button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(async ({ email }) => { await engagementService.subscribe(email); setDone(email); toast("Newsletter form submitted (demo)"); })}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input {...input} type="email" aria-label="Email address" aria-invalid={error ? true : undefined} placeholder="Enter your email address" className={`${inputClass(error)} h-12 flex-1`} />
        <Button type="submit" size="lg" variant="light" loading={submitting}>
          Subscribe {!submitting && <Send className="size-4" aria-hidden />}
        </Button>
      </div>
      {errors.email && <p role="alert" className="mt-2 text-sm font-medium text-amber-200">{errors.email}</p>}
    </form>
  );
}
