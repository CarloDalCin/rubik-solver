import { Haptics } from "nsh/mobile";

export function hapticSelection(): void {
  try {
    if (typeof Haptics?.selection === "function") {
      Haptics.selection();
    }
  } catch {
    // Ignore on platforms where haptics are unavailable
  }
}

export function hapticImpact(style: "light" | "medium" | "heavy" | "soft" | "rigid" = "medium"): void {
  try {
    if (typeof Haptics?.impact === "function") {
      Haptics.impact(style);
    }
  } catch {
    // Ignore on platforms where haptics are unavailable
  }
}

export function hapticNotification(kind: "success" | "warning" | "error" = "success"): void {
  try {
    if (typeof Haptics?.notification === "function") {
      Haptics.notification(kind);
    }
  } catch {
    // Ignore on platforms where haptics are unavailable
  }
}
