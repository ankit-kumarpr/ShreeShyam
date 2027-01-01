import { Globe, Smartphone } from 'lucide-react';
import { customerPlatformLabel, type CustomerPlatform } from '../../services/customerService';

export default function PlatformBadge({ platform }: { platform?: CustomerPlatform }) {
  const web = platform === 'website';
  const Icon = web ? Globe : Smartphone;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${web ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>
      <Icon size={11} /> {customerPlatformLabel(platform)}
    </span>
  );
}
