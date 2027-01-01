import { FileText } from "lucide-react";
import Button from "./Button";
import EmptyState from "./EmptyState";
import { ROUTES } from "@/routes/paths";

export default function ContentUnavailable({ title = "This content isn't available right now" }) {
  return (
    <EmptyState icon={FileText} title={title} text="Please check back in a little while.">
      <Button href={ROUTES.home}>Back to Home</Button>
    </EmptyState>
  );
}
