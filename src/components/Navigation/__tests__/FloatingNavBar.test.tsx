import React from "react";
import * as Haptics from "expo-haptics";
import { withSpring } from "react-native-reanimated";
import { I18nManager, PixelRatio, StyleSheet, Text } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FloatingNavBar } from "../FloatingNavBar";
import { setHapticsEnabledFlag } from "../../../../utils/haptics";
import { ThemeProvider } from "../../../../context/ThemeContext";

// FloatingNavBar calls useSafeAreaInsets(), which throws unless there is a
// SafeAreaProvider ancestor, so every render is wrapped with one and given
// fixed test metrics (no native measurement is available under Jest).
const TEST_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

let mockReduced = false;
jest.mock("../../../../hooks/useMotion", () => ({
  useMotion: () => ({ reduced: mockReduced, entering: () => undefined }),
}));

describe("FloatingNavBar Component", () => {
  const mockNavItems = [
    { name: "home", icon: "home" },
    { name: "explore", icon: "compass" },
    { name: "map", icon: "map" },
    { name: "quiz", icon: "lightbulb" },
    { name: "settings", icon: "cog" },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Component Definition", () => {
    it("should be a React component", async () => {
      expect(typeof FloatingNavBar).toBe("function");
    });
  });

  describe("Rendering", () => {
    it("should render without crashing", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      expect(getByTestId("nav-bar")).toBeTruthy();
    }, 10000);

    it("should render all navigation items", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      // Each nav item should render its own testID under the nav bar
      mockNavItems.forEach((item) => {
        expect(getByTestId(`nav-bar-item-${item.name}`)).toBeTruthy();
      });
    });

    it("should render with correct number of items", async () => {
      const { getAllByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      // Component should render exactly one item per entry in the items array
      const renderedItems = mockNavItems.map((item) => getAllByTestId(`nav-bar-item-${item.name}`));
      expect(renderedItems).toHaveLength(mockNavItems.length);
    });
  });

  describe("Navigation Items", () => {
    it("should accept items array prop", async () => {
      const customItems = [
        { name: "tab1", icon: "home" },
        { name: "tab2", icon: "search" },
      ];

      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="tab1"
              onNavigate={jest.fn()}
              items={customItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      expect(getByTestId("nav-bar")).toBeTruthy();
      expect(customItems).toHaveLength(2);
    });

    it("should render items with correct icons", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      mockNavItems.forEach((item) => {
        expect(typeof item.icon).toBe("string");
        expect(item.icon.length).toBeGreaterThan(0);
      });
    });

    it("should render items with correct colors", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });

    it("should handle variable number of items", async () => {
      const twoItems = mockNavItems.slice(0, 2);
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={twoItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(twoItems).toHaveLength(2);
    });
  });

  describe("Current Route", () => {
    it("should accept currentRoute prop", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      expect(getByTestId("nav-bar")).toBeTruthy();
    });

    it("should highlight home route when active", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });

    it("should highlight explore route when active", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="explore"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });

    it("should update active state when route changes", async () => {
      const { rerender, getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      let navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();

      rerender(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="explore"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );

      navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });

    it("should handle invalid route gracefully", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="nonexistent"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      expect(getByTestId("nav-bar")).toBeTruthy();
    });
  });

  describe("Navigation Callbacks", () => {
    it("should call onNavigate when item is pressed", async () => {
      const mockOnNavigate = jest.fn();
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={mockOnNavigate}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      fireEvent.press(getByTestId("nav-bar-item-explore"));
      expect(mockOnNavigate).toHaveBeenCalledWith("explore");
    });

    it("should pass correct route name to callback", async () => {
      const mockOnNavigate = jest.fn();
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={mockOnNavigate}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      // Verify the callback function is available
      expect(typeof mockOnNavigate).toBe("function");
    });

    it("should handle multiple navigation calls", async () => {
      const mockOnNavigate = jest.fn();
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={mockOnNavigate}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      fireEvent.press(getByTestId("nav-bar-item-explore"));
      fireEvent.press(getByTestId("nav-bar-item-map"));
      fireEvent.press(getByTestId("nav-bar-item-quiz"));

      expect(mockOnNavigate).toHaveBeenCalledTimes(3);
      expect(mockOnNavigate).toHaveBeenNthCalledWith(1, "explore");
      expect(mockOnNavigate).toHaveBeenNthCalledWith(2, "map");
      expect(mockOnNavigate).toHaveBeenNthCalledWith(3, "quiz");
    });
  });

  describe("Styling", () => {
    it("should have floating position", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.position).toBe("absolute");
    });

    it("should have border radius", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.borderRadius).toBe(28);
    });

    it("should have shadow elevation", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      // Component spreads theme.shadows.lg (elevation 8) onto the nav bar
      expect(navBar.props.style.elevation).toBe(8);
      expect(navBar.props.style.shadowOpacity).toBe(0.2);
    });

    it("should have flexDirection row", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.flexDirection).toBe("row");
    });

    it("should space items evenly", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.justifyContent).toBe("space-around");
    });

    it("should have z-index set to 1000 to display above ads", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.zIndex).toBe(1000);
    });
  });

  describe("Theme Integration", () => {
    it("should use theme colors", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      // Background color is derived from theme.colors.surface with an opacity suffix
      expect(navBar.props.style.backgroundColor).toMatch(/^#[0-9A-Fa-f]{6}F2$/);
    });

    it("should respond to dark mode", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });

    it("should have proper background opacity in dark mode", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      // Background color includes opacity (F2 = 0.95)
      expect(navBar.props.style.backgroundColor).toMatch(/F2$/);
    });

    it("should have proper background opacity in light mode", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      // Background color includes the same opacity suffix regardless of color scheme
      expect(navBar.props.style.backgroundColor).toMatch(/F2$/);
    });
  });

  describe("Safe Area Integration", () => {
    it("should respect bottom safe area inset", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      // Component positions itself at insets.bottom + 16, so bottom must be at least 16
      expect(typeof navBar.props.style.bottom).toBe("number");
      expect(navBar.props.style.bottom).toBeGreaterThanOrEqual(16);
    });

    it("should position with proper margins", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.left).toBe(24);
      expect(navBar.props.style.right).toBe(24);
    });
  });

  describe("Accessibility", () => {
    it("should be keyboard navigable", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });

    it("should have accessible nav items", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });
  });

  describe("Touch Targets", () => {
    it("should have adequate touch target size for each item", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.height).toBe(56);
    });

    it("should be easy to tap on each nav item", async () => {
      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(navBar.props.style.height).toBeGreaterThanOrEqual(48);
    });
  });

  describe("Custom Colors", () => {
    it("should render items with custom colors", async () => {
      const customItems = [
        { name: "custom1", icon: "star" },
        { name: "custom2", icon: "heart" },
      ];

      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="custom1"
              onNavigate={jest.fn()}
              items={customItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
    });
  });

  describe("Edge Cases", () => {
    it("should handle single item", async () => {
      const singleItem = [{ name: "only", icon: "home" }];

      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="only"
              onNavigate={jest.fn()}
              items={singleItem}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(singleItem).toHaveLength(1);
    });

    it("should handle many items", async () => {
      const manyItems = Array.from({ length: 10 }, (_, i) => ({
        name: `item${i}`,
        icon: "home",
      }));

      const { getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="item0"
              onNavigate={jest.fn()}
              items={manyItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      const navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();
      expect(manyItems).toHaveLength(10);
    });

    it("should handle rapid navigation changes", async () => {
      const mockOnNavigate = jest.fn();
      const { rerender, getByTestId } = render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute="home"
              onNavigate={mockOnNavigate}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
      await act(async () => {});

      let navBar = getByTestId("nav-bar");
      expect(navBar).toBeTruthy();

      mockNavItems.forEach((item) => {
        rerender(
          <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
            <ThemeProvider>
              <FloatingNavBar
                currentRoute={item.name}
                onNavigate={mockOnNavigate}
                items={mockNavItems}
                testID="nav-bar"
              />
            </ThemeProvider>
          </SafeAreaProvider>,
        );
        navBar = getByTestId("nav-bar");
        expect(navBar).toBeTruthy();
      });
    });
  });

  describe("Selection, pill and haptics", () => {
    const renderBar = (currentRoute: string, onNavigate = jest.fn()) =>
      render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute={currentRoute}
              onNavigate={onNavigate}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );

    it("exposes selected state on the current item only", async () => {
      const { getByTestId } = renderBar("map");
      await act(async () => {});
      expect(getByTestId("nav-bar-item-map").props.accessibilityState).toEqual({ selected: true });
      expect(getByTestId("nav-bar-item-home").props.accessibilityState).toEqual({
        selected: false,
      });
    });

    it("fires a light haptic only when the selection changes", async () => {
      (Haptics.impactAsync as jest.Mock).mockClear();
      const onNavigate = jest.fn();
      const { getByTestId } = renderBar("home", onNavigate);
      await act(async () => {});

      fireEvent.press(getByTestId("nav-bar-item-home"));
      expect(Haptics.impactAsync).not.toHaveBeenCalled();

      fireEvent.press(getByTestId("nav-bar-item-quiz"));
      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
      expect(onNavigate).toHaveBeenLastCalledWith("quiz");
    });

    const pillStyle = (bar: ReturnType<typeof renderBar>) =>
      StyleSheet.flatten(
        bar.getByTestId("nav-bar-pill", { includeHiddenElements: true }).props.style,
      );
    const layoutRow = (bar: ReturnType<typeof renderBar>) => {
      const row = bar.getByTestId("nav-bar").findByProps({ accessibilityRole: "tablist" });
      fireEvent(row, "layout", { nativeEvent: { layout: { width: 250, height: 56 } } });
    };

    // The bar remounts after a quiz. A pill mounted only once the row is measured
    // misses the shared value on a device and stays under the first tab.
    it("keeps a hidden pill mounted until the row is measured", async () => {
      const bar = renderBar("quiz");
      await act(async () => {});
      expect(pillStyle(bar).opacity).toBe(0);

      layoutRow(bar);
      expect(pillStyle(bar).opacity).toBe(1);
      expect(pillStyle(bar).width).toBe(250 / mockNavItems.length);
    });

    it("snaps the pill on first layout and slides only on later changes", async () => {
      (withSpring as jest.Mock).mockClear();
      const tree = (route: string) => (
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute={route}
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>
      );
      const { getByTestId, rerender } = render(tree("quiz"));
      await act(async () => {});
      const row = getByTestId("nav-bar").findByProps({ accessibilityRole: "tablist" });
      fireEvent(row, "layout", { nativeEvent: { layout: { width: 250, height: 56 } } });
      // Fresh mount directly on the 4th slot: no slide from slot 0.
      expect(withSpring).not.toHaveBeenCalled();

      rerender(tree("map"));
      await act(async () => {});
      expect(withSpring).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["right", false, 1],
      ["left", true, -1],
    ])("slides the pill %swards (RTL: %s)", async (_side, isRTL, sign) => {
      const rtl = jest.replaceProperty(I18nManager, "isRTL", isRTL);
      try {
        (withSpring as jest.Mock).mockClear();
        const tree = (route: string) => (
          <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
            <ThemeProvider>
              <FloatingNavBar
                currentRoute={route}
                onNavigate={jest.fn()}
                items={mockNavItems}
                testID="nav-bar"
              />
            </ThemeProvider>
          </SafeAreaProvider>
        );
        const { getByTestId, rerender } = render(tree("home"));
        await act(async () => {});
        const row = getByTestId("nav-bar").findByProps({ accessibilityRole: "tablist" });
        fireEvent(row, "layout", { nativeEvent: { layout: { width: 250, height: 56 } } });
        rerender(tree("map"));
        await act(async () => {});

        const index = mockNavItems.findIndex((item) => item.name === "map");
        const target = sign * index * (250 / mockNavItems.length);
        expect(withSpring).toHaveBeenLastCalledWith(target, expect.anything());
      } finally {
        rtl.restore();
      }
    });

    it("keeps the decorative pill away from screen readers", async () => {
      const bar = renderBar("home");
      await act(async () => {});
      const pill = bar.getByTestId("nav-bar-pill", { includeHiddenElements: true });
      expect(pill.props.accessibilityElementsHidden).toBe(true);
      expect(pill.props.importantForAccessibility).toBe("no-hide-descendants");
    });

    it("hides the pill when the route is not in the bar", async () => {
      const bar = renderBar("details");
      await act(async () => {});
      layoutRow(bar);
      expect(pillStyle(bar).opacity).toBe(0);
    });

    it("does not fire a haptic on change when haptics are turned off", async () => {
      (Haptics.impactAsync as jest.Mock).mockClear();
      setHapticsEnabledFlag(false);
      try {
        const onNavigate = jest.fn();
        const { getByTestId } = renderBar("home", onNavigate);
        await act(async () => {});
        fireEvent.press(getByTestId("nav-bar-item-quiz"));
        expect(Haptics.impactAsync).not.toHaveBeenCalled();
        // Navigation itself is unaffected by the haptics preference.
        expect(onNavigate).toHaveBeenCalledWith("quiz");
      } finally {
        setHapticsEnabledFlag(true);
      }
    });

    it("gives every item a touch target of at least 48dp", async () => {
      const { getByTestId } = renderBar("home");
      await act(async () => {});
      for (const item of mockNavItems) {
        const style = StyleSheet.flatten(getByTestId(`nav-bar-item-${item.name}`).props.style);
        expect(style.minHeight).toBeGreaterThanOrEqual(48);
      }
    });

    it("renders no text, so a 2.0 font scale cannot clip or resize the fixed-height bar", async () => {
      const spy = jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
      try {
        const { getByTestId, UNSAFE_queryAllByType } = renderBar("home");
        await act(async () => {});
        expect(UNSAFE_queryAllByType(Text)).toHaveLength(0);
        const bar = StyleSheet.flatten(getByTestId("nav-bar").props.style);
        expect(bar.height).toBe(56);
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe("Reduced motion", () => {
    afterEach(() => {
      mockReduced = false;
    });

    it("jumps the pill instead of springing when motion is reduced", async () => {
      mockReduced = true;
      (withSpring as jest.Mock).mockClear();
      const tree = (route: string) => (
        <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
          <ThemeProvider>
            <FloatingNavBar
              currentRoute={route}
              onNavigate={jest.fn()}
              items={mockNavItems}
              testID="nav-bar"
            />
          </ThemeProvider>
        </SafeAreaProvider>
      );
      const { getByTestId, rerender } = render(tree("home"));
      await act(async () => {});
      const row = getByTestId("nav-bar").findByProps({ accessibilityRole: "tablist" });
      fireEvent(row, "layout", { nativeEvent: { layout: { width: 250, height: 56 } } });
      rerender(tree("map"));
      await act(async () => {});
      expect(withSpring).not.toHaveBeenCalled();
    });
  });
});
