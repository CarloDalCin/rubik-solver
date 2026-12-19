import { Image, Scroll, signal, Text, View, token } from "nsh";
import { Button as BaseButton, NavPage } from "nsh/base";
import { CubeCanvas3D } from "../components/CubeCanvas3D";
import {
  activeOverlayMove,
  animatingMove,
  currentScrambleMove,
  currentStepIndex,
  displayedFacelets,
  isBusy,
  isScrambling,
  isSolving,
  paintMode3D,
  resetCube,
  runRandomScramble,
  scrambleText,
  selectedColor,
  setActiveTab,
  setFaceletColor,
  setPaintMode3D,
  solution,
  solveCurrentCube,
  stepTo,
  validation,
} from "../store";
import { AppButton } from "../ui/Button";
import { Badge, Card, PageHeader } from "../ui/Card";
import { svgDataUri } from "../ui/Icons";

export function CubePage() {
  const isPlaying = signal(false);
  let playTimer: ReturnType<typeof setTimeout> | null = null;

  const stopPlay = () => {
    isPlaying.set(false);
    if (playTimer) {
      clearTimeout(playTimer);
      playTimer = null;
    }
  };

  const scheduleNext = () => {
    const sol = solution();
    if (!isPlaying() || !sol || !sol.isSolvable) {
      stopPlay();
      return;
    }
    const idx = currentStepIndex();
    if (idx < sol.steps.length) {
      playTimer = setTimeout(() => {
        if (!isPlaying()) return;
        stepTo(idx + 1, true);
        scheduleNext();
      }, 900);
    } else {
      stopPlay();
    }
  };

  const toggleAutoPlay = () => {
    const sol = solution();
    if (!sol || !sol.isSolvable || sol.steps.length === 0) return;
    if (isPlaying()) {
      stopPlay();
    } else {
      if (currentStepIndex() >= sol.steps.length) {
        stepTo(0, false);
      }
      isPlaying.set(true);
      scheduleNext();
    }
  };

  const resetAction = () => (
    <BaseButton
      onPress={() => {
        stopPlay();
        resetCube();
      }}
      disabled={isBusy()}
      accessibilityLabel="Ripristina cubo risolto"
      android={{ ripple: { color: "rgba(0,106,98,0.16)" } }}
      class="px-3.5 py-2 rounded-full bg-surface-container active:opacity-75 disabled:opacity-40"
    >
      <Text class="text-xs font-semibold text-primary">Reset</Text>
    </BaseButton>
  );

  return (
    <NavPage
      title="Rubik Solver"
      headerLargeTitle={false}
      header={<PageHeader title="Rubik Solver" trailing={resetAction()} />}
      headerRight={resetAction()}
    >
      <Scroll class="flex-1 bg-background" contentClass="px-4 pt-2 pb-28 gap-4 max-w-[760px] w-full self-center">
        {/* 3D Interactive Cube Stage */}
        <CubeCanvas3D
          facelets={displayedFacelets}
          selectedColor={selectedColor}
          paintMode={paintMode3D}
          onTogglePaintMode={setPaintMode3D}
          onStickerTap={(idx) => setFaceletColor(idx)}
          animatingMove={animatingMove}
          overlayMove={activeOverlayMove}
          height={295}
        />

        {/* M3 Primary Action Strip */}
        <View class="gap-2.5">
          <AppButton
            label={isSolving() ? "Calcolo soluzione..." : isScrambling() ? `Mescolo... ${currentScrambleMove() ?? ""}` : "Risolvi Cubo"}
            icon="sparkles"
            variant="primary"
            size="lg"
            class="w-full"
            disabled={!validation().isValid || isBusy()}
            onPress={() => {
              stopPlay();
              solveCurrentCube();
            }}
          />

          <View class="flex-row gap-2.5">
            <AppButton
              label="Scansiona"
              icon="camera"
              variant="tonal"
              size="md"
              class="flex-1"
              disabled={isBusy()}
              onPress={() => {
                stopPlay();
                setActiveTab(1);
              }}
            />
            <AppButton
              label="Mescola"
              icon="shuffle"
              variant="outline"
              size="md"
              class="flex-1"
              disabled={isBusy()}
              onPress={() => {
                stopPlay();
                runRandomScramble(18);
              }}
            />
          </View>
        </View>

        {/* Validation Warning when invalid (M3 Error Container) */}
        <If when={!validation().isValid}>
          <Card variant="filled" class="bg-destructive-container">
            <View class="flex-row items-start gap-2.5">
              <Image
                src={svgDataUri("alert", token("destructive-container-foreground"))}
                style={{ width: 18, height: 18, marginTop: 1 }}
              />
              <View class="flex-1 gap-1.5">
                <Text class="text-sm font-semibold text-destructive-container-foreground">Configurazione non valida</Text>
                <Text class="text-xs text-destructive-container-foreground/85">
                  {validation().errors[0] ?? "Controlla i colori delle 6 facce."}
                </Text>
                <BaseButton
                  onPress={() => setActiveTab(2)}
                  class="self-start mt-0.5 px-3.5 py-1.5 rounded-full bg-card active:opacity-80"
                >
                  <Text class="text-xs font-semibold text-primary">Correggi colori</Text>
                </BaseButton>
              </View>
            </View>
          </Card>
        </If>

        {/* Step-by-Step Guided Solution Card */}
        <If when={!!solution() && solution()!.isSolvable}>
          {() => {
            const sol = () => solution()!;
            const total = () => sol().steps.length;
            const idx = () => currentStepIndex();
            const isFinished = () => total() > 0 && idx() >= total();
            const activeStep = () => (idx() > 0 ? sol().steps[idx() - 1] : null);
            const nextStep = () => (idx() < total() ? sol().steps[idx()] : null);
            const shown = () => activeStep() ?? nextStep();
            const pct = () => (total() === 0 ? 100 : Math.round((idx() / total()) * 100));

            return (
              <Card variant="elevated">
                <If
                  when={total() > 0}
                  else={
                    <View class="flex-row items-center gap-3">
                      <View class="size-12 rounded-(--radius-lg) bg-success items-center justify-center">
                        <Image
                          src={svgDataUri("check", token("success-foreground"))}
                          style={{ width: 22, height: 22 }}
                        />
                      </View>
                      <View class="flex-1 gap-0.5">
                        <Text class="text-base font-bold text-foreground">Cubo già risolto</Text>
                        <Text class="text-xs text-muted-foreground">
                          Premi Mescola oppure scansiona un cubo reale.
                        </Text>
                      </View>
                    </View>
                  }
                >
                  <View class="gap-3.5">
                    {/* Hero move */}
                    <View class="flex-row items-center gap-3.5">
                      <View
                        class={`size-16 rounded-(--radius-lg) items-center justify-center ${
                          isFinished() ? "bg-success" : "bg-primary"
                        }`}
                      >
                        <Text class="font-mono text-2xl font-bold text-primary-foreground">
                          {isFinished() ? "OK" : idx() === 0 ? nextStep()?.move ?? "GO" : activeStep()?.move ?? "OK"}
                        </Text>
                      </View>
                      <View class="flex-1 gap-1">
                        <View class="flex-row items-center gap-2 flex-wrap">
                          <Badge
                            label={
                              isFinished()
                                ? "Risolto"
                                : idx() === 0
                                ? "Prima mossa"
                                : activeStep()?.phase ?? "Kociemba"
                            }
                            variant={isFinished() ? "success" : "primary"}
                          />
                          <Text class="font-mono text-xs text-muted-foreground">
                            {`${idx()} / ${total()} · ${sol().solveTimeMs ?? 0} ms`}
                          </Text>
                        </View>
                        <Text class="text-sm font-semibold text-foreground">
                          {isFinished()
                            ? "Ottimo lavoro! Il cubo è risolto."
                            : shown()?.simpleInstruction ?? ""}
                        </Text>
                      </View>
                    </View>

                    {/* Progress bar */}
                    <View class="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <View
                        class="h-full rounded-full bg-primary"
                        style={{ width: `${pct()}%` }}
                      />
                    </View>

                    {/* Large mobile-friendly transport controls */}
                    <View class="flex-row items-center gap-2">
                      <AppButton
                        icon="skipBack"
                        variant="outline"
                        size="md"
                        accessibilityLabel="Torna all'inizio"
                        disabled={idx() === 0}
                        onPress={() => {
                          stopPlay();
                          stepTo(0, false);
                        }}
                      />
                      <AppButton
                        label="Indietro"
                        icon="chevronLeft"
                        variant="secondary"
                        size="md"
                        class="flex-1"
                        disabled={idx() === 0}
                        onPress={() => {
                          stopPlay();
                          stepTo(idx() - 1, false);
                        }}
                      />
                      <AppButton
                        label={isPlaying() ? "Pausa" : isFinished() ? "Rivedi" : "Play"}
                        icon={isPlaying() ? "pause" : "play"}
                        variant={isPlaying() ? "secondary" : "primary"}
                        size="md"
                        onPress={toggleAutoPlay}
                      />
                      <AppButton
                        label="Avanti"
                        iconRight="chevronRight"
                        variant="secondary"
                        size="md"
                        class="flex-1"
                        disabled={isFinished()}
                        onPress={() => {
                          stopPlay();
                          stepTo(idx() + 1, true);
                        }}
                      />
                    </View>

                    {/* Horizontal move chips strip */}
                    <Scroll horizontal scrollbar={false} contentClass="flex-row gap-1.5 py-0.5">
                      <Each of={sol().steps} key={(s) => s.stepNumber}>
                        {(st) => {
                          const isAct = () => st().stepNumber === idx();
                          const isDone = () => st().stepNumber < idx();
                          return (
                            <BaseButton
                              onPress={() => {
                                stopPlay();
                                stepTo(st().stepNumber, st().stepNumber === idx() + 1);
                              }}
                              class={`min-w-[40px] h-9 items-center justify-center rounded-(--radius-sm) border px-2.5 ${
                                isAct()
                                  ? "bg-primary border-primary"
                                  : isDone()
                                  ? "bg-success/15 border-success/35"
                                  : "bg-muted border-border"
                              }`}
                            >
                              <Text
                                class={`font-mono text-xs font-bold ${
                                  isAct()
                                    ? "text-primary-foreground"
                                    : isDone()
                                    ? "text-success"
                                    : "text-foreground"
                                }`}
                              >
                                {st().move}
                              </Text>
                            </BaseButton>
                          );
                        }}
                      </Each>
                    </Scroll>
                  </View>
                </If>
              </Card>
            );
          }}
        </If>

        {/* Active scramble summary */}
        <If when={!!scrambleText() && !solution()}>
          <Card class="py-3">
            <Text class="text-xs font-semibold text-muted-foreground">Sequenza applicata</Text>
            <Text class="font-mono text-xs text-foreground">{scrambleText()}</Text>
          </Card>
        </If>
      </Scroll>
    </NavPage>
  );
}
