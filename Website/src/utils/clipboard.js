import { toast } from "@/store/uiStore";

export async function copyText(text, message = `Copied ${text}`) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    toast(`Use code ${text}`, { type: "info" });
  }
}
