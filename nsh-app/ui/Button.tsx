import { Image, Text, token, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { hapticSelection } from "../utils/haptics";
import { svgDataUri, type IconName } from "./Icons";

export type AppButtonVariant = "primary" | "tonal" | "secondary" | "outline" | "ghost" | "danger" | "success";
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
  tonal: "bg-secondary active:opacity-85",
  secondary: "bg-secondary active:opacity-85",
  outline: "bg-transparent border border-border active:bg-surface-container-high",
  ghost: "bg-transparent active:bg-surface-container-high",
  danger: "bg-destructive-container active:opacity-85",
};

const textVariantClasses: Record<AppButtonVariant, string> = {
  primary: "text-primary-foreground font-semibold",
  success: "text-success-foreground font-semibold",
  tonal: "text-secondary-foreground font-semibold",
  secondary: "text-secondary-foreground font-semibold",
  outline: "text-primary font-semibold",
  ghost: "text-muted-foreground font-medium",
  danger: "text-destructive-container-foreground font-semibold",
};

function iconColorFor(variant: AppButtonVariant): string {
  switch (variant) {
    case "primary":
      return token("primary-foreground");
    case "success":
      return token("success-foreground");
    case "tonal":
    case "secondary":
      return token("secondary-foreground");
    case "outline":
      return token("primary");
    case "danger":
      return token("destructive-container-foreground");
    default:
      return token("muted-foreground");
  }
}

const sizeClasses: Record<AppButtonSize, string> = {
  sm: "px-3 py-2 min-h-[36px] ios:min-h-[38px] android:min-h-[40px] rounded-full ios:rounded-(--radius-sm) android:rounded-full gap-1.5",
  md: "px-4 py-2.5 min-h-[42px] ios:min-h-[44px] android:min-h-[48px] rounded-full ios:rounded-(--radius-md) android:rounded-full gap-2",
  lg: "px-6 py-3 min-h-[50px] ios:min-h-[52px] android:min-h-[56px] rounded-full ios:rounded-(--radius-lg) android:rounded-full gap-2.5",
};

export function AppButton(props: AppButtonProps) {
  const variant = props.variant ?? "primary";
  const size = props.size ?? "md";
  const iconSize = size === "sm" ? 16 : size === "lg" ? 20 : 18;
  const elevated = variant === "primary" || variant === "success";

  return (
    <BaseButton
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      onPress={() => {
        hapticSelection();
        props.onPress();
      }}
      android={{
        elevation: elevated ? 2 : 0,
        ripple: {
          color: elevated ? "rgba(255,255,255,0.22)" : "rgba(0,106,98,0.16)",
        },
      }}
      class={`flex-row items-center justify-center disabled:opacity-40 ${variantClasses[variant]} ${sizeClasses[size]} ${props.class ?? ""}`}
    >
      <If when={!!props.icon}>
        <Image
          src={svgDataUri(props.icon!, iconColorFor(variant))}
          style={{ width: iconSize, height: iconSize }}
        />
      </If>
      <If when={!!props.label}>
        <Text
          class={`${size === "sm" ? "text-xs" : size === "lg" ? "text-base" : "text-sm"} ${textVariantClasses[variant]}`}
        >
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
