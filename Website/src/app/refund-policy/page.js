import PolicyPage from "@/views/StaticPages/PolicyPage";
import { pageMetadata } from "@/services/server/content";

export const generateMetadata = () => pageMetadata("refund", "Refund Policy");

export default function Page() {
  return <PolicyPage slug="refund" fallbackTitle="Refund Policy" />;
}
