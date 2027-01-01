import PolicyPage from "@/views/StaticPages/PolicyPage";
import { pageMetadata } from "@/services/server/content";

export const generateMetadata = () => pageMetadata("shipping", "Shipping Policy");

export default function Page() {
  return <PolicyPage slug="shipping" fallbackTitle="Shipping Policy" />;
}
