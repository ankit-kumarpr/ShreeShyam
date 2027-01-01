import { TriangleAlert } from "lucide-react";
import Button from "./Button";
import EmptyState from "./EmptyState";

export default function ErrorState({ title = "Couldn't load this", message, onRetry, retrying, compact, className }) {
  if (compact) {
    return (
      <div role="alert" className={`p-3 text-sm ${className || ""}`}>
        <p className="font-bold">{title}</p>
        {message && <p className="mt-1 text-xs text-muted-strong">{message}</p>}
        {onRetry && <Button size="sm" variant="soft" className="mt-3" onClick={onRetry} loading={retrying}>Try Again</Button>}
      </div>
    );
  }
  return (
    <div role="alert">
      <EmptyState icon={TriangleAlert} tone="error" title={title} text={message} className={className}>
        {onRetry && <Button onClick={onRetry} loading={retrying}>Try Again</Button>}
      </EmptyState>
    </div>
  );
}
