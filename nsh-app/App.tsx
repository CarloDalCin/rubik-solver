import { Image, mount, Text, View, token } from "nsh";
import { createNavStack, NavStack, Tab, Tabs } from "nsh/base";
import { Window } from "nsh/desktop";
import { BackHandler, Icon, isAvailable as isMobile, TabBar } from "nsh/mobile";
import { CubePage } from "./pages/CubePage";
import { ScannerPage } from "./pages/ScannerPage";
import { ColorsPage } from "./pages/ColorsPage";
import { AlgebraPage } from "./pages/AlgebraPage";
import { activeTabIndex, scheduleSolverWarmup, setActiveTab } from "./store";
import { svgDataUri, TAB_SVG, TAB_SVG_SELECTED, type IconName } from "./ui/Icons";
import { hapticSelection } from "./utils/haptics";

type TabRoute = { id: "root" };

const cubeNav = createNavStack<TabRoute>([{ id: "root" }]);
const scannerNav = createNavStack<TabRoute>([{ id: "root" }]);
const colorsNav = createNavStack<TabRoute>([{ id: "root" }]);
const algebraNav = createNavStack<TabRoute>([{ id: "root" }]);

const TAB_ITEMS: { title: string; svg: string; selectedSvg: string; iconName: IconName }[] = [
  { title: "Cubo", svg: TAB_SVG.cube, selectedSvg: TAB_SVG_SELECTED.cube, iconName: "cube" },
  { title: "Scansiona", svg: TAB_SVG.camera, selectedSvg: TAB_SVG_SELECTED.camera, iconName: "camera" },
  { title: "Colori", svg: TAB_SVG.palette, selectedSvg: TAB_SVG_SELECTED.palette, iconName: "palette" },
  { title: "Algebra", svg: TAB_SVG.algebra, selectedSvg: TAB_SVG_SELECTED.algebra, iconName: "algebra" },
];

function App() {
  scheduleSolverWarmup();

  // Android hardware/gesture back returns to the Cube tab before exiting
  if (isMobile && typeof BackHandler?.on === "function") {
    BackHandler.on("press", () => {
      if (activeTabIndex() !== 0) {
        setActiveTab(0);
        return true;
      }
      return false;
    });
  }

  const renderPageContent = () => (
    <View class="flex-1 bg-background">
      <View class={activeTabIndex() === 0 ? "flex-1" : "hidden"}>
        <NavStack state={cubeNav} class="flex-1">
          {() => <CubePage />}
        </NavStack>
      </View>
      <View class={activeTabIndex() === 1 ? "flex-1" : "hidden"}>
        <NavStack state={scannerNav} class="flex-1">
          {() => <ScannerPage />}
        </NavStack>
      </View>
      <View class={activeTabIndex() === 2 ? "flex-1" : "hidden"}>
        <NavStack state={colorsNav} class="flex-1">
          {() => <ColorsPage />}
        </NavStack>
      </View>
      <View class={activeTabIndex() === 3 ? "flex-1" : "hidden"}>
        <NavStack state={algebraNav} class="flex-1">
          {() => <AlgebraPage />}
        </NavStack>
      </View>
    </View>
  );

  return (
    <View class="flex-1 bg-background">
      {renderPageContent()}

      {/* Native Android Material 3 Expressive Navigation Bar & iOS UITabBar (Liquid Glass on iOS 26) */}
      <If when={isMobile}>
        <TabBar
          items={TAB_ITEMS.map((t) => ({
            title: t.title,
            icon: <Icon svg={t.svg} />,
            selectedIcon: <Icon svg={t.selectedSvg} />,
          }))}
          selectedIndex={activeTabIndex()}
          onChange={({ index }) => {
            hapticSelection();
            setActiveTab(index);
          }}
          class="absolute inset-x-0 bottom-0 android:bg-surface-container"
        />
      </If>

      {/* Material 3 Navigation Bar styling for Web & Desktop previews */}
      <If when={!isMobile}>
        <View class="bg-surface-container border-t border-border/40 px-3 py-2">
          <Tabs
            class="flex-row gap-1 max-w-[640px] self-center w-full"
            indicatorClass="hidden"
          >
            <Each of={TAB_ITEMS} key={(t) => t.title}>
              {(item, idx) => {
                const isActive = () => activeTabIndex() === idx();
                return (
                  <Tab
                    selected={isActive()}
                    onPress={() => setActiveTab(idx())}
                    class="group flex-1 items-center justify-center gap-1 py-1 rounded-(--radius-md)"
                  >
                    <View
                      class={`px-4 py-1 rounded-full items-center justify-center ${
                        isActive() ? "bg-secondary" : "bg-transparent"
                      }`}
                    >
                      <Image
                        src={svgDataUri(
                          item().iconName,
                          isActive() ? token("secondary-foreground") : token("muted-foreground")
                        )}
                        style={{ width: 19, height: 19 }}
                      />
                    </View>
                    <Text
                      class={`text-[11px] ${
                        isActive() ? "font-bold text-foreground" : "font-medium text-muted-foreground"
                      }`}
                    >
                      {item().title}
                    </Text>
                  </Tab>
                );
              }}
            </Each>
          </Tabs>
        </View>
      </If>
    </View>
  );
}

mount(() => (
  <Window id="main">
    <App />
  </Window>
));
