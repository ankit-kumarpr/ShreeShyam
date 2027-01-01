import type { LucideIcon } from 'lucide-react';
import { ShoppingCart, CheckCircle, XCircle, Clock, TrendingUp, TrendingDown } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string;
  percentage: string;
  isPositive: boolean;
  color: string;
  iconBg: string;
  icon: string;
  isHighlighted?: boolean;
}

const iconMap: Record<string, LucideIcon> = {
  ShoppingCart,
  CheckCircle,
  XCircle,
  Clock,
};

export default function StatsCard({ title, value, percentage, isPositive, color, iconBg, icon, isHighlighted }: StatsCardProps) {
  const IconComponent = iconMap[icon] ?? ShoppingCart;

  if (isHighlighted) {
    return (
      <div
        className="rounded-xl p-4 text-white relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #167A45 0%, #0F4F2D 100%)' }}
      >
        <div className="flex items-start justify-between mb-3">
          <p className="text-xs text-primary-100 font-medium">{title}</p>
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: iconBg }}
          >
            <IconComponent size={16} color={color} />
          </div>
        </div>
        <p className="text-2xl font-bold text-white mb-1">{value}</p>
        {percentage ? (
          <div className="flex items-center gap-1.5">
            <div className={`flex items-center gap-0.5 text-xs font-medium ${isPositive ? 'text-green-300' : 'text-red-300'}`}>
              {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {percentage}
            </div>
          </div>
        ) : (
          <span className="text-xs text-primary-100">Live order count</span>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl p-4 border border-border shadow-card">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs text-subtext font-medium">{title}</p>
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: iconBg }}
        >
          <IconComponent size={16} color={color} />
        </div>
      </div>
      <p className="text-2xl font-bold text-maintext mb-1">{value}</p>
      {percentage ? (
        <div className="flex items-center gap-1.5">
          <div className={`flex items-center gap-0.5 text-xs font-medium ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
            {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {percentage}
          </div>
        </div>
      ) : (
        <span className="text-xs text-subtext">Live order count</span>
      )}
    </div>
  );
}
