import { Image, Text, View, token, type JSX } from "nsh";
import { svgDataUri, type IconName } from "./Icons";

export function PageHeader(props: { title: string; trailing?: JSX.Element }) {
  return (
    <View class="flex-row items-center justify-between bg-background px-4 py-3 min-h-[60px] android:min-h-[64px]">
      <Text class="text-xl font-bold tracking-tight text-foreground">{props.title}</Text>
      {props.trailing}
    </View>
  );
}

export type CardVariant = "elevated" | "filled" | "outlined" | "tonal";

const cardVariantClasses: Record<CardVariant, string> = {
  elevated: "bg-card border border-border/40 android:border-0",
  filled: "bg-surface-container border border-transparent",
  outlined: "bg-card border border-border",
  tonal: "bg-accent border border-transparent",
};

export function Card(props: { variant?: CardVariant; class?: string; children?: JSX.Element }) {
  const v = props.variant ?? "filled";
  return (
    <View
      android={{ elevation: v === "elevated" ? 2 : 0 }}
      class={`rounded-(--radius-lg) p-4 gap-3 ${cardVariantClasses[v]} ${props.class ?? ""}`}
    >
      {props.children}
    </View>
  );
}

export function CardHeader(props: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  trailing?: JSX.Element;
}) {
  return (
    <View class="flex-row items-center justify-between gap-2">
      <View class="flex-row items-center gap-2.5 flex-1">
        <If when={!!props.icon}>
          <View class="size-8 rounded-full bg-secondary items-center justify-center">
            <Image
              src={svgDataUri(props.icon!, token("secondary-foreground"))}
              style={{ width: 16, height: 16 }}
            />
          </View>
        </If>
        <View class="flex-1 gap-0.5">
          <Text class="text-sm font-semibold text-card-foreground">{props.title}</Text>
          <If when={!!props.subtitle}>
            <Text class="text-xs text-muted-foreground">{props.subtitle}</Text>
          </If>
        </View>
      </View>
      {props.trailing}
    </View>
  );
}

export type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "danger";

const badgeBg: Record<BadgeVariant, string> = {
  neutral: "bg-surface-container-high",
  primary: "bg-accent",
  success: "bg-success-container",
  warning: "bg-warning/15",
  danger: "bg-destructive-container",
};

const badgeText: Record<BadgeVariant, string> = {
  neutral: "text-muted-foreground",
  primary: "text-accent-foreground",
  success: "text-success-container-foreground",
  warning: "text-warning",
  danger: "text-destructive-container-foreground",
};

export function Badge(props: { label: string; variant?: BadgeVariant; class?: string }) {
  const v = props.variant ?? "neutral";
  return (
    <View class={`rounded-full px-3 py-1 self-start ${badgeBg[v]} ${props.class ?? ""}`}>
      <Text class={`text-xs font-semibold ${badgeText[v]}`}>{props.label}</Text>
    </View>
  );
}
