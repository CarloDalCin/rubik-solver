import { Image, Text, View, token, type JSX } from "nsh";
import { svgDataUri, type IconName } from "./Icons";

export function PageHeader(props: { title: string; trailing?: JSX.Element }) {
  return (
    <View class="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
      <Text class="text-lg font-bold tracking-tight text-foreground">{props.title}</Text>
      {props.trailing}
    </View>
  );
}

export function Card(props: { class?: string; children?: JSX.Element }) {
  return (
    <View
      android={{ elevation: 1 }}
      class={`rounded-(--radius-lg) border border-border bg-card p-4 gap-3 ${props.class ?? ""}`}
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
      <View class="flex-row items-center gap-2 flex-1">
        <If when={!!props.icon}>
          <Image
            src={svgDataUri(props.icon!, token("primary"))}
            style={{ width: 17, height: 17 }}
          />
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
  neutral: "bg-muted",
  primary: "bg-accent",
  success: "bg-success/15",
  warning: "bg-warning/15",
  danger: "bg-destructive/15",
};

const badgeText: Record<BadgeVariant, string> = {
  neutral: "text-muted-foreground",
  primary: "text-accent-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
};

export function Badge(props: { label: string; variant?: BadgeVariant; class?: string }) {
  const v = props.variant ?? "neutral";
  return (
    <View class={`rounded-full px-2.5 py-1 self-start ${badgeBg[v]} ${props.class ?? ""}`}>
      <Text class={`text-xs font-semibold ${badgeText[v]}`}>{props.label}</Text>
    </View>
  );
}
