import { Image, Text, token, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { hapticSelection } from "../utils/haptics";
import { svgDataUri, type IconName } from "./Icons";

export type AppButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
export type AppButtonSize = "sm" | "md" | "lg";

interface AppButtonProps {
  label?: string;
  icon?: IconName;
  iconRight?: IconName;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  disabled?: boolean;
  class?: string;
  accessibilityLabel?: string;
  onPress: () => void;
  children?: JSX.Element;
}

const variantClasses: Record<AppButtonVariant, string> = {
  primary: "bg-primary active:opacity-85",
  success: "bg-success active:opacity-85",
  secondary: "bg-secondary active:opacity-80",
  outline: "bg-card border border-border active:bg-muted",
  ghost: "bg-transparent active:bg-muted",
  danger: "bg-destructive/15 border border-destructive/30 active:bg-destructive/25",
};

const textVariantClasses: Record<AppButtonVariant, string> = {
  primary: "text-primary-foreground font-semibold",
  success: "text-success-foreground font-semibold",
  secondary: "text-secondary-foreground font-semibold",
  outline: "text-foreground font-semibold",
  ghost: "text-muted-foreground font-medium",
  danger: "text-destructive font-semibold",
};

function iconColorFor(variant: AppButtonVariant): string {
  switch (variant) {
    case "primary":
      return token("primary-foreground");
    case "success":
      return token("success-foreground");
    case "secondary":
      return token("secondary-foreground");
    case "outline":
      return token("foreground");
    case "danger":
      return token("destructive");
    default:
      return token("muted-foreground");
  }
}

const sizeClasses: Record<AppButtonSize, string> = {
  sm: "px-2.5 py-2 min-h-[36px] ios:min-h-[38px] android:min-h-[40px] rounded-(--radius-sm) gap-1.5",
  md: "px-3 py-2.5 min-h-[42px] ios:min-h-[44px] android:min-h-[48px] rounded-(--radius-md) gap-1.5",
  lg: "px-5 py-3 min-h-[48px] ios:min-h-[50px] android:min-h-[52px] rounded-(--radius-lg) gap-2",
};

export function AppButton(props: AppButtonProps) {
  const variant = props.variant ?? "primary";
  const size = props.size ?? "md";
  const iconSize = size === "sm" ? 15 : size === "lg" ? 19 : 17;

  return (
    <BaseButton
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      onPress={() => {
        hapticSelection();
        props.onPress();
      }}
      android={{ ripple: { color: variant === "primary" || variant === "success" ? "rgba(255,255,255,0.2)" : "rgba(128,128,128,0.18)" } }}
      class={`flex-row items-center justify-center disabled:opacity-40 ${variantClasses[variant]} ${sizeClasses[size]} ${props.class ?? ""}`}
    >
      <If when={!!props.icon}>
        <Image
          src={svgDataUri(props.icon!, iconColorFor(variant))}
          style={{ width: iconSize, height: iconSize }}
        />
      </If>
      <If when={!!props.label}>
        <Text class={`${size === "sm" ? "text-xs" : size === "lg" ? "text-base" : "text-sm"} ${textVariantClasses[variant]}`}>
          {props.label}
        </Text>
      </If>
      {props.children}
      <If when={!!props.iconRight}>
        <Image
          src={svgDataUri(props.iconRight!, iconColorFor(variant))}
          style={{ width: iconSize, height: iconSize }}
        />
      </If>
    </BaseButton>
  );
}
