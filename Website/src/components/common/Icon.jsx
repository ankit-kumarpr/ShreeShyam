import { Award, Leaf, Recycle, RotateCcw, ShieldCheck, Snowflake, Sprout, Truck } from "lucide-react";

const icons = { truck: Truck, leaf: Leaf, shield: ShieldCheck, returns: RotateCcw, sprout: Sprout, award: Award, snowflake: Snowflake, recycle: Recycle };

export default function Icon({ name, ...props }) {
  const Cmp = icons[name] || Leaf;
  return <Cmp aria-hidden {...props} />;
}
