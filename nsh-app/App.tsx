import { Image, mount, Text, View, token } from "nsh";
import { createNavStack, NavStack, Tab, Tabs } from "nsh/base";
import { Window } from "nsh/desktop";
import { BackHandler, Icon, isAvailable as isMobile, TabBar } from "nsh/mobile";
import { CubePage } from "./pages/CubePage";
import { ScannerPage } from "./pages/ScannerPage";
import { ColorsPage } from "./pages/ColorsPage";
import { AlgebraPage } from "./pages/AlgebraPage";
import { activeTabIndex, scheduleSolverWarmup, setActiveTab } from "./store";
import { svgDataUri, TAB_SVG, type IconName } from "./ui/Icons";
import { hapticSelection } from "./utils/haptics";

type TabRoute = { id: "root" };

const cubeNav = createNavStack<TabRoute>([{ id: "root" }]);
const scannerNav = createNavStack<TabRoute>([{ id: "root" }]);
const colorsNav = createNavStack<TabRoute>([{ id: "root" }]);
const algebraNav = createNavStack<TabRoute>([{ id: "root" }]);

const TAB_ITEMS: { title: string; svg: string; iconName: IconName }[] = [
  { title: "Cubo", svg: TAB_SVG.cube, iconName: "cube" },
  { title: "Scansiona", svg: TAB_SVG.camera, iconName: "camera" },
  { title: "Colori", svg: TAB_SVG.palette, iconName: "palette" },
  { title: "Algebra", svg: TAB_SVG.algebra, iconName: "algebra" },
];

function App() {
  scheduleSolverWarmup();

  // Android back button returns to the Cube tab before exiting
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

      {/* Native iOS UITabBar (Liquid Glass on iOS 26) & Android Material 3 Navigation Bar */}
      <If when={isMobile}>
        <TabBar
          items={TAB_ITEMS.map((t) => ({
            title: t.title,
            icon: <Icon svg={t.svg} />,
          }))}
          selectedIndex={activeTabIndex()}
          onChange={({ index }) => {
            hapticSelection();
            setActiveTab(index);
          }}
          class="absolute inset-x-0 bottom-0 android:bg-card"
        />
      </If>

      {/* Clean cross-platform fallback TabBar for Web & Desktop previews */}
      <If when={!isMobile}>
        <View class="border-t border-border bg-card px-2 py-1.5">
          <Tabs
            class="flex-row gap-1 rounded-(--radius-lg) bg-muted p-1 max-w-[600px] self-center w-full"
            indicatorClass="inset-y-1 rounded-(--radius-md) bg-card"
          >
            <Each of={TAB_ITEMS} key={(t) => t.title}>
              {(item, idx) => (
                <Tab
                  selected={activeTabIndex() === idx()}
                  onPress={() => setActiveTab(idx())}
                  class="group flex-1 flex-row items-center justify-center gap-1.5 rounded-(--radius-md) py-2.5 px-2"
                >
                  <Image
                    src={svgDataUri(
                      item().iconName,
                      activeTabIndex() === idx() ? token("primary") : token("muted-foreground")
                    )}
                    style={{ width: 17, height: 17 }}
                  />
                  <Text class="text-xs font-semibold text-muted-foreground group-selected:text-foreground">
                    {item().title}
                  </Text>
                </Tab>
              )}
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
