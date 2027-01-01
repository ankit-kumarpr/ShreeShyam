import PolicyPage from "@/views/StaticPages/PolicyPage";
import { pageMetadata } from "@/services/server/content";

export const generateMetadata = () => pageMetadata("privacy", "Privacy Policy");

export default function Page() {
  return <PolicyPage slug="privacy" fallbackTitle="Privacy Policy" />;
}
