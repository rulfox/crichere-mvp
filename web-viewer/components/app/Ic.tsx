import { Icon, type IconName } from "@/components/ui/Icon";

/** A board `.ic` glyph: sized by the CSS font-size, coloured by `color`, like the icon font it replaces. */
export function Ic({ name, className, label }: { name: IconName; className?: string; label?: string }) {
  return <Icon name={name} size="1em" className={className ? `ic ${className}` : "ic"} label={label} />;
}
