import { X } from 'lucide-react';
import Sidebar from './Sidebar';

interface MobileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileSidebar({ isOpen, onClose }: MobileSidebarProps) {
  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/50 lg:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      {/* Drawer */}
      <div
        className={`fixed left-0 top-0 h-full z-50 lg:hidden transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="relative h-full">
          <button
            onClick={onClose}
            className="absolute right-3 top-3 z-10 p-1.5 rounded-lg bg-white/80 hover:bg-white shadow text-maintext"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
          <Sidebar onClose={onClose} />
        </div>
      </div>
    </>
  );
}
