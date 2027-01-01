import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onNext: () => void;
  onPrev: () => void;
  canGoNext: boolean;
  canGoPrev: boolean;
  startIndex?: number;
  endIndex?: number;
  total?: number;
}

export default function Pagination({
  currentPage,
  totalPages,
  onNext,
  onPrev,
  canGoNext,
  canGoPrev,
  startIndex,
  endIndex,
  total,
}: PaginationProps) {
  return (
    <div className="flex items-center gap-2">
      {total !== undefined && startIndex !== undefined && endIndex !== undefined && (
        <span className="text-xs text-subtext mr-2">
          {startIndex}–{endIndex} of {total}
        </span>
      )}
      <button
        onClick={onPrev}
        disabled={!canGoPrev}
        className="p-1.5 rounded border border-border hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Previous page"
      >
        <ChevronLeft size={14} className="text-maintext" />
      </button>
      <span className="text-xs text-subtext px-1">{currentPage}/{totalPages}</span>
      <button
        onClick={onNext}
        disabled={!canGoNext}
        className="p-1.5 rounded border border-border hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Next page"
      >
        <ChevronRight size={14} className="text-maintext" />
      </button>
    </div>
  );
}
