import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "text" | "destructive";
type ButtonProps = ComponentProps<"button"> & { href?: never };
type LinkProps = ComponentProps<typeof Link>;
type Props = (ButtonProps | LinkProps) & { variant?: Variant };
const variants: Record<Variant, string> = {
  primary: "primary-action",
  secondary: "secondary",
  text: "text-action",
  destructive: "destructive",
};

/** Shared action presentation; links navigate and buttons retain native behavior. */
export function Action({ variant = "primary", className = "", ...props }: Props) {
  const classes = `button ${variants[variant]} ${className}`.trim();
  return props.href !== undefined ? (
    <Link {...(props as LinkProps)} className={classes} />
  ) : (
    <button {...(props as ButtonProps)} className={classes} />
  );
}
