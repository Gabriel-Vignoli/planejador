import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-ink text-on-ink hover:bg-ink/85",
  soft: "bg-paper text-ink shadow-lift hover:bg-well",
  quiet: "text-ink-2 hover:bg-ink/6 hover:text-ink",
  danger: "text-alert hover:bg-alert/10",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof VARIANTS;
  size?: "sm" | "md";
  icon?: LucideIcon;
};

export function Button({
  variant = "soft",
  size = "md",
  icon: Icon,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,color,opacity,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
        size === "sm"
          ? "relative h-8 px-3 text-[13px] after:absolute after:inset-x-0 after:-inset-y-1.5"
          : "h-10 px-4 text-sm",
        VARIANTS[variant],
        className,
      )}
    >
      {Icon && <Icon size={16} strokeWidth={1.75} aria-hidden />}
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ComponentProps<"button">, "aria-label"> & {
  label: string;
  icon: LucideIcon;
  variant?: keyof typeof VARIANTS;
  size?: "sm" | "md";
};

/** O alvo de toque passa do círculo visível, para acertar com o dedo. */
export function IconButton({
  label,
  icon: Icon,
  variant = "soft",
  size = "md",
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={clsx(
        "relative inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,color,opacity,transform] duration-150 after:absolute after:-inset-1 active:scale-[0.94] disabled:pointer-events-none disabled:opacity-45",
        size === "sm" ? "size-8" : "size-10",
        VARIANTS[variant],
        className,
      )}
    >
      <Icon size={size === "sm" ? 16 : 18} strokeWidth={1.75} aria-hidden />
    </button>
  );
}
