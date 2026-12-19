import { Image, Scroll, signal, Text, View, token } from "nsh";
import { Button as BaseButton, NavPage, Tab, Tabs } from "nsh/base";
import type { CubeColor, Face } from "../../src/types/cube";
import {
  CUBE_COLOR_HEX,
  CUBE_COLOR_NAMES,
  FACE_NAMES,
  FACE_OFFSETS,
  FACE_SHORT_NAMES,
} from "../../src/utils/cubeConstants";
import { getScanStep, SCAN_FACE_ORDER } from "../../src/utils/scanOrientation";
import {
  baseFacelets,
  isBusy,
  rotateFaceInEditor,
  selectedColor,
  setFaceletColor,
  setSelectedColor,
  solveCurrentCube,
  validation,
} from "../store";
import { AppButton } from "../ui/Button";
import { Badge, Card, CardHeader, PageHeader } from "../ui/Card";
import { svgDataUri } from "../ui/Icons";

const COLORS: CubeColor[] = ["W", "Y", "G", "B", "O", "R"];

export function ColorsPage() {
  const editorMode = signal<"single" | "net">("single");
  const activeFaceIdx = signal(0);

  const activeFace = () => SCAN_FACE_ORDER[activeFaceIdx()];
  const activeStep = () => getScanStep(activeFace());

  const renderNetFace = (face: Face) => {
    const start = FACE_OFFSETS[face];
    return (
      <View class="items-center gap-1 rounded-(--radius-sm) border border-border bg-muted p-1">
        <Text class="text-[10px] font-bold text-muted-foreground">{face}</Text>
        <View class="grid grid-cols-3 gap-0.5">
          <Each of={[0, 1, 2, 3, 4, 5, 6, 7, 8]} key={(i) => i}>
            {(i) => {
              const idx = start + i();
              const isCenter = i() === 4;
              return (
                <BaseButton
                  onPress={() => setFaceletColor(idx)}
                  class="size-5 items-center justify-center rounded-[3px] border border-black/35"
                  style={{ backgroundColor: CUBE_COLOR_HEX[baseFacelets()[idx] ?? "W"] }}
                  accessibilityLabel={`${face} ${i() + 1}`}
                >
                  <If when={isCenter}>
                    <View class="rounded-[2px] bg-black/55 px-0.5">
                      <Text class="font-mono text-[8px] font-bold text-white">{face}</Text>
                    </View>
                  </If>
                </BaseButton>
              );
            }}
          </Each>
        </View>
      </View>
    );
  };

  return (
    <NavPage title="Colori Cubo" headerLargeTitle={false} header={<PageHeader title="Colori Cubo" />}>
      <Scroll class="flex-1 bg-background" contentClass="px-4 pt-2 pb-28 gap-4 max-w-[760px] w-full self-center">
        {/* Validation banner (M3 Container) */}
        <Card
          variant="filled"
          class={
            validation().isValid
              ? "bg-success-container py-3"
              : "bg-destructive-container py-3"
          }
        >
          <View class="flex-row items-center gap-2.5">
            <Image
              src={svgDataUri(
                validation().isValid ? "check" : "alert",
                validation().isValid ? token("success-container-foreground") : token("destructive-container-foreground")
              )}
              style={{ width: 18, height: 18 }}
            />
            <View class="flex-1 gap-0.5">
              <Text
                class={`text-sm font-semibold ${
                  validation().isValid ? "text-success-container-foreground" : "text-destructive-container-foreground"
                }`}
              >
                {validation().isValid ? "Cubo valido e pronto" : "Configurazione da correggere"}
              </Text>
              <If when={!validation().isValid}>
                <Text class="text-xs text-destructive-container-foreground/85">{validation().errors[0]}</Text>
              </If>
            </View>
          </View>
        </Card>

        {/* Color palette with live counts (M3 Filter Chips) */}
        <Card variant="elevated">
          <CardHeader title="Scegli colore pennello" icon="palette" />
          <View class="grid grid-cols-2 gap-2">
            <Each of={COLORS} key={(c) => c}>
              {(col) => {
                const count = () => validation().colorCounts?.[col()] ?? 0;
                const isSel = () => selectedColor() === col();
                const isExact = () => count() === 9;
                return (
                  <BaseButton
                    onPress={() => setSelectedColor(col())}
                    android={{ ripple: { color: "rgba(0,106,98,0.16)" } }}
                    class={`flex-row items-center justify-between gap-2 rounded-full border px-3.5 py-2.5 min-h-[44px] ${
                      isSel() ? "border-primary bg-accent" : "border-border bg-surface-container-low"
                    }`}
                  >
                    <View class="flex-row items-center gap-2">
                      <View
                        class="size-5 rounded-full border border-black/30"
                        style={{ backgroundColor: CUBE_COLOR_HEX[col()] }}
                      />
                      <Text class={`text-xs font-semibold ${isSel() ? "text-accent-foreground" : "text-foreground"}`}>
                        {CUBE_COLOR_NAMES[col()]}
                      </Text>
                    </View>
                    <Text
                      class={`font-mono text-[11px] font-bold ${
                        isExact() ? "text-success" : "text-warning"
                      }`}
                    >
                      {`${count()}/9`}
                    </Text>
                  </BaseButton>
                );
              }}
            </Each>
          </View>
        </Card>

        {/* M3 Segmented Button toggle */}
        <Tabs
          class="flex-row gap-1 rounded-full border border-border bg-surface-container p-1"
          indicatorClass="inset-y-1 rounded-full bg-secondary"
        >
          <Tab
            selected={editorMode() === "single"}
            onPress={() => editorMode.set("single")}
            class="group flex-1 items-center justify-center rounded-full py-2.5"
          >
            <Text class="text-xs font-semibold text-muted-foreground group-selected:text-secondary-foreground">
              Faccia Singola
            </Text>
          </Tab>
          <Tab
            selected={editorMode() === "net"}
            onPress={() => editorMode.set("net")}
            class="group flex-1 items-center justify-center rounded-full py-2.5"
          >
            <Text class="text-xs font-semibold text-muted-foreground group-selected:text-secondary-foreground">
              Rete 2D Completa
            </Text>
          </Tab>
        </Tabs>

        {/* Single Face Editor with 4-edge neighbor colors and ±90° rotate */}
        <If when={editorMode() === "single"}>
          <Card variant="elevated">
            <View class="flex-row items-center justify-between">
              <AppButton
                icon="chevronLeft"
                variant="outline"
                size="sm"
                accessibilityLabel="Faccia precedente"
                onPress={() =>
                  activeFaceIdx.update((i) => (i - 1 + SCAN_FACE_ORDER.length) % SCAN_FACE_ORDER.length)
                }
              />
              <View class="items-center">
                <Text class="text-sm font-bold text-foreground">{FACE_NAMES[activeFace()]}</Text>
                <Text class="text-[11px] text-muted-foreground">{activeStep().shortHint}</Text>
              </View>
              <AppButton
                icon="chevronRight"
                variant="outline"
                size="sm"
                accessibilityLabel="Faccia successiva"
                onPress={() =>
                  activeFaceIdx.update((i) => (i + 1) % SCAN_FACE_ORDER.length)
                }
              />
            </View>

            {/* 3x3 face with 4 colored neighbor references */}
            <View class="items-center gap-1.5 py-1">
              {/* Top neighbor */}
              <Badge
                label={`↑ ${FACE_SHORT_NAMES[activeStep().neighbors.top.face]} (${CUBE_COLOR_NAMES[activeStep().neighbors.top.color]})`}
                variant="neutral"
              />

              <View class="flex-row items-center gap-2">
                {/* Left neighbor bar */}
                <View class="w-4 h-44 items-center justify-center rounded-full border border-black/25"
                  style={{ backgroundColor: CUBE_COLOR_HEX[activeStep().neighbors.left.color] }}
                />

                {/* 3x3 touch grid */}
                <View class="grid grid-cols-3 gap-2 rounded-(--radius-lg) border border-border bg-muted p-2.5">
                  <Each of={[0, 1, 2, 3, 4, 5, 6, 7, 8]} key={(i) => i}>
                    {(i) => {
                      const idx = () => FACE_OFFSETS[activeFace()] + i();
                      const isCenter = i() === 4;
                      return (
                        <BaseButton
                          onPress={() => setFaceletColor(idx())}
                          class={`size-[58px] items-center justify-center rounded-(--radius-md) border-2 active:scale-95 ${
                            isCenter ? "border-foreground/70" : "border-black/30"
                          }`}
                          style={{ backgroundColor: CUBE_COLOR_HEX[baseFacelets()[idx()] ?? "W"] }}
                          accessibilityLabel={`${activeFace()} faccetta ${i() + 1}`}
                        >
                          <If when={isCenter}>
                            <View class="rounded bg-black/60 px-1.5 py-0.5">
                              <Text class="font-mono text-xs font-bold text-white">{activeFace()}</Text>
                            </View>
                          </If>
                        </BaseButton>
                      );
                    }}
                  </Each>
                </View>

                {/* Right neighbor bar */}
                <View class="w-4 h-44 items-center justify-center rounded-full border border-black/25"
                  style={{ backgroundColor: CUBE_COLOR_HEX[activeStep().neighbors.right.color] }}
                />
              </View>

              {/* Bottom neighbor */}
              <Badge
                label={`↓ ${FACE_SHORT_NAMES[activeStep().neighbors.bottom.face]} (${CUBE_COLOR_NAMES[activeStep().neighbors.bottom.color]})`}
                variant="neutral"
              />
            </View>

            {/* Quick face rotation controls */}
            <View class="flex-row gap-2">
              <AppButton
                label="Ruota -90°"
                icon="rotateCcw"
                variant="outline"
                size="sm"
                class="flex-1"
                disabled={isBusy()}
                onPress={() => rotateFaceInEditor(activeFace(), -1)}
              />
              <AppButton
                label="Ruota +90°"
                icon="rotateCw"
                variant="outline"
                size="sm"
                class="flex-1"
                disabled={isBusy()}
                onPress={() => rotateFaceInEditor(activeFace(), 1)}
              />
            </View>

            {/* Face picker pills */}
            <View class="flex-row gap-1.5">
              <Each of={[...SCAN_FACE_ORDER]} key={(f) => f}>
                {(face, idx) => {
                  const isCurr = () => idx() === activeFaceIdx();
                  return (
                    <BaseButton
                      onPress={() => activeFaceIdx.set(idx())}
                      class={`flex-1 flex-row items-center justify-center gap-1 rounded-full border py-2 ${
                        isCurr() ? "border-primary bg-accent" : "border-border bg-surface-container-low"
                      }`}
                    >
                      <View
                        class="size-2.5 rounded-full border border-black/30"
                        style={{ backgroundColor: CUBE_COLOR_HEX[baseFacelets()[FACE_OFFSETS[face()] + 4]] }}
                      />
                      <Text class="font-mono text-xs font-bold text-foreground">{face()}</Text>
                    </BaseButton>
                  );
                }}
              </Each>
            </View>
          </Card>
        </If>

        {/* Full 2D Cross Net */}
        <If when={editorMode() === "net"}>
          <Card variant="elevated">
            <Scroll horizontal scrollbar={false} contentClass="items-center justify-center py-2 px-1">
              <View class="items-center gap-1.5">
                {renderNetFace("U")}
                <View class="flex-row gap-1.5">
                  {renderNetFace("L")}
                  {renderNetFace("F")}
                  {renderNetFace("R")}
                  {renderNetFace("B")}
                </View>
                {renderNetFace("D")}
              </View>
            </Scroll>
          </Card>
        </If>

        <AppButton
          label="Risolvi questo cubo"
          icon="sparkles"
          variant="primary"
          size="lg"
          disabled={!validation().isValid || isBusy()}
          onPress={solveCurrentCube}
        />
      </Scroll>
    </NavPage>
  );
}
