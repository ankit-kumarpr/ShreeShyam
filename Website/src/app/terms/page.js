import PolicyPage from "@/views/StaticPages/PolicyPage";
import { pageMetadata } from "@/services/server/content";

export const generateMetadata = () => pageMetadata("terms", "Terms & Conditions");

export default function Page() {
  return <PolicyPage slug="terms" fallbackTitle="Terms & Conditions" />;
}
