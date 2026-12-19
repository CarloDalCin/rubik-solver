import { Scroll, Text, View } from "nsh";
import { Button as BaseButton, NavPage } from "nsh/base";
import type { MoveNotation } from "../../src/types/cube";
import { MOVE_DESCRIPTIONS } from "../../src/utils/cubeConstants";
import { ALL_MOVES, formatFaceletIndex, formatMatrixRow, MOVE_TRANSFORMS } from "../../src/utils/linearAlgebra";
import { applySingleMove, isBusy, lastInspectedMove, runRandomScramble, setActiveTab, setInspectedMove } from "../store";
import { AppButton } from "../ui/Button";
import { Badge, Card, CardHeader, PageHeader } from "../ui/Card";

const planeEquation = (normal: readonly [number, number, number]): string => {
  if (normal[0] === 1) return "x = +1";
  if (normal[0] === -1) return "x = −1";
  if (normal[1] === 1) return "y = +1";
  if (normal[1] === -1) return "y = −1";
  if (normal[2] === 1) return "z = +1";
  return "z = −1";
};

export function AlgebraPage() {
  const tr = () => MOVE_TRANSFORMS[lastInspectedMove()];

  return (
    <NavPage title="Algebra SO(3)" headerLargeTitle={false} header={<PageHeader title="Algebra SO(3)" />}>
      <Scroll class="flex-1 bg-background" contentClass="px-4 pt-3 pb-28 gap-4 max-w-[760px] w-full self-center">
        <Card>
          <CardHeader
            title="Seleziona mossa Singmaster"
            subtitle="Ogni mossa è una rotazione ortogonale propria R ∈ SO(3)"
            icon="algebra"
            trailing={<Badge label={`det = +${tr().determinant}`} variant="primary" />}
          />

          <View class="grid grid-cols-6 gap-1.5">
            <Each of={[...ALL_MOVES]} key={(m) => m}>
              {(m) => {
                const active = () => lastInspectedMove() === m();
                return (
                  <BaseButton
                    onPress={() => setInspectedMove(m() as MoveNotation)}
                    android={{ ripple: { color: "rgba(0,106,98,0.16)" } }}
                    class={`h-10 items-center justify-center rounded-full border ${
                      active() ? "bg-primary border-primary" : "bg-surface-container-low border-border"
                    }`}
                  >
                    <Text
                      class={`font-mono text-xs font-bold ${
                        active() ? "text-primary-foreground" : "text-foreground"
                      }`}
                    >
                      {m()}
                    </Text>
                  </BaseButton>
                );
              }}
            </Each>
          </View>

          <Text class="text-xs text-muted-foreground">
            {MOVE_DESCRIPTIONS[lastInspectedMove()]}
          </Text>
        </Card>

        {/* 3x3 Rotation Matrix */}
        <Card variant="elevated">
          <CardHeader title="Matrice di rotazione R₃ₓ₃ (Rodrigues)" />
          <View class="rounded-(--radius-md) bg-accent p-4 items-center">
            <Text class="font-mono text-base font-bold text-accent-foreground">
              {`┌ ${formatMatrixRow(tr().rotationMatrix[0])} ┐`}
            </Text>
            <Text class="font-mono text-base font-bold text-accent-foreground">
              {`│ ${formatMatrixRow(tr().rotationMatrix[1])} │`}
            </Text>
            <Text class="font-mono text-base font-bold text-accent-foreground">
              {`└ ${formatMatrixRow(tr().rotationMatrix[2])} ┘`}
            </Text>
          </View>

          <View class="flex-row items-center justify-between flex-wrap gap-2">
            <Badge
              label={tr().isOrthogonal ? "RᵀR = I₃ (ortogonale)" : "Non ortogonale"}
              variant={tr().isOrthogonal ? "success" : "danger"}
            />
            <Badge label={`det(R) = +${tr().determinant}`} variant="neutral" />
          </View>
        </Card>

        {/* Geometric Parameters */}
        <Card variant="filled">
          <CardHeader title="Parametri geometrici in ℝ³" />
          <View class="gap-2">
            <View class="flex-row items-center justify-between py-1 border-b border-border/50">
              <Text class="text-xs text-muted-foreground">Asse di rotazione u</Text>
              <Text class="font-mono text-xs font-bold text-foreground">
                {`(${tr().axis[0]}, ${tr().axis[1]}, ${tr().axis[2]})`}
              </Text>
            </View>
            <View class="flex-row items-center justify-between py-1 border-b border-border/50">
              <Text class="text-xs text-muted-foreground">Angolo θ (mano destra)</Text>
              <Text class="font-mono text-xs font-bold text-foreground">{`${tr().angleDeg}°`}</Text>
            </View>
            <View class="flex-row items-center justify-between py-1 border-b border-border/50">
              <Text class="text-xs text-muted-foreground">Equazione piano attivo</Text>
              <Text class="font-mono text-xs font-bold text-foreground">{planeEquation(tr().layerNormal)}</Text>
            </View>
            <View class="flex-row items-center justify-between py-1 border-b border-border/50">
              <Text class="text-xs text-muted-foreground">Ordine permutazione Pᵏ = I₅₄</Text>
              <Text class="font-mono text-xs font-bold text-foreground">{`k = ${tr().order}`}</Text>
            </View>
            <View class="flex-row items-center justify-between py-1">
              <Text class="text-xs text-muted-foreground">Cicli disgiunti</Text>
              <Text class="font-mono text-xs font-bold text-foreground">{`${tr().cycles.length} cicli`}</Text>
            </View>
          </View>
        </Card>

        {/* Cycle decomposition */}
        <Card variant="outlined">
          <CardHeader title="Cicli di permutazione P₅₄×₅₄" />
          <View class="flex-row flex-wrap gap-1.5">
            <Each of={[...tr().cycles]} key={(c) => c.join("-")}>
              {(cycle) => (
                <View class="rounded-full bg-surface-container px-2.5 py-1">
                  <Text class="font-mono text-[11px] font-medium text-foreground">
                    {`(${cycle().map(formatFaceletIndex).join(" → ")})`}
                  </Text>
                </View>
              )}
            </Each>
          </View>
        </Card>

        <View class="gap-2.5">
          <AppButton
            label={`Applica ${lastInspectedMove()} sul cubo 3D`}
            icon="play"
            variant="primary"
            size="lg"
            disabled={isBusy()}
            onPress={() => {
              applySingleMove(lastInspectedMove());
              setActiveTab(0);
            }}
          />
          <AppButton
            label="Mescola cubo (18 mosse casuali)"
            icon="shuffle"
            variant="outline"
            size="md"
            disabled={isBusy()}
            onPress={() => runRandomScramble(18)}
          />
        </View>
      </Scroll>
    </NavPage>
  );
}
