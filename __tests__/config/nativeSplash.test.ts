import fs from "fs";
import path from "path";

import { fixedColors } from "../../theme/tokens";

const root = path.resolve(__dirname, "../..");
const res = path.join(root, "android/app/src/main/res");
const read = (file: string) => fs.readFileSync(path.join(res, file), "utf8");

const color = (file: string, name: string) =>
  new RegExp(`<color name="${name}">([^<]+)</color>`).exec(read(file))?.[1].toLowerCase();

const styleItem = (style: string, item: string) => {
  const block = new RegExp(`<style name="${style}"[^>]*>([\\s\\S]*?)</style>`).exec(
    read("values/styles.xml"),
  )?.[1];
  return new RegExp(`<item name="${item}"[^>]*>([^<]+)</item>`).exec(block ?? "")?.[1];
};

const DENSITIES = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"];
const LIGHT = fixedColors.splash.background.toLowerCase();
const DARK = fixedColors.splashDark.background.toLowerCase();

describe("native splash matches the JS splash", () => {
  it("uses the JS splash background in each system theme", () => {
    expect(color("values/colors.xml", "splashscreen_background")).toBe(LIGHT);
    expect(color("values-night/colors.xml", "splashscreen_background")).toBe(DARK);
  });

  it("points the Android 12+ system splash at that colour", () => {
    expect(styleItem("Theme.App.SplashScreen", "android:windowSplashScreenBackground")).toBe(
      "@color/splashscreen_background",
    );
  });

  it("gives the activity window the dark app background, and keeps light as before", () => {
    expect(styleItem("AppTheme", "android:windowBackground")).toBe("@color/app_window_background");
    // #fafafa is AppCompat 1.7.0 background_material_light, what light mode showed already.
    expect(color("values/colors.xml", "app_window_background")).toBe("#fafafa");
    expect(color("values-night/colors.xml", "app_window_background")).toBe(DARK);
  });

  it.each(DENSITIES)("has a night logo for %s on the dark background", (density) => {
    const png = (folder: string) =>
      fs.readFileSync(path.join(res, folder, "splashscreen_logo.png"));
    // PNG IHDR: width and height are big-endian at bytes 16 and 20.
    const size = (data: Buffer) => [data.readUInt32BE(16), data.readUInt32BE(20)];
    const night = png(`drawable-night-${density}`);
    expect(size(night)).toEqual(size(png(`drawable-${density}`)));

    // The canvas colour is baked into the bitmap, so check its corner pixel.
    const Jimp = jest.requireActual<{
      read: (data: Buffer) => Promise<{ getPixelColor: (x: number, y: number) => number }>;
    }>("jimp-compact");
    return Jimp.read(night).then((image) => {
      expect(image.getPixelColor(0, 0).toString(16).padStart(8, "0")).toBe(`${DARK.slice(1)}ff`);
    });
  });

  it("keeps app.config.js consistent for a future prebuild", () => {
    const appConfig = jest.requireActual<{ expo: object }>(path.join(root, "app.config.js")).expo;
    // The installed prebuild plugin reads dark Android splash only from android.splash.
    const { getAndroidSplashConfig, getAndroidDarkSplashConfig } = jest.requireActual(
      "@expo/prebuild-config/build/plugins/unversioned/expo-splash-screen/getAndroidSplashConfig",
    );
    const light = getAndroidSplashConfig(appConfig, null);
    const dark = getAndroidDarkSplashConfig(appConfig, null);

    expect(light.backgroundColor.toLowerCase()).toBe(LIGHT);
    expect(dark.backgroundColor.toLowerCase()).toBe(DARK);
    for (const density of DENSITIES) {
      expect(light[density]).toBe("./assets/world.png");
      expect(dark[density]).toBe("./assets/world.png");
    }
  });
});
