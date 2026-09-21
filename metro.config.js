// Learn more https://docs.expo.io/guides/customizing-metro
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");
/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// zustand's package "exports" map resolves the bare `import` condition to its
// ESM build (esm/*.mjs), which contains a raw `import.meta.env` reference
// inside the (unused) devtools middleware. Metro bundles everything into one
// classic <script> for the browser, not a real ES module, so `import.meta`
// there is a hard SyntaxError that fails to parse the ENTIRE bundle — not a
// caught runtime error, a blank white screen with nothing in the console.
// zustand's CJS build (plain *.js) has none of that (it uses
// process.env.NODE_ENV instead) — resolve straight to that file's absolute
// path for every zustand import, on every platform, bypassing the exports
// map entirely so this can't regress if condition-name resolution changes.
const zustandRoot = path.dirname(require.resolve("zustand/package.json"));
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "zustand" || moduleName.startsWith("zustand/")) {
    const subpath = moduleName === "zustand" ? "index" : moduleName.slice("zustand/".length);
    return {
      type: "sourceFile",
      filePath: require.resolve(path.join(zustandRoot, subpath)),
    };
  }
  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = withUniwindConfig(config, {
  // relative path to your global.css file (from previous step)
  cssEntryFile: "./global.css",
  // (optional) path where we gonna auto-generate typings
  // defaults to project's root
  dtsFile: "./types/uniwind-types.d.ts",
  // theme.css ships Moon and Grass as named light/dark pairs alongside the
  // default light/dark — see theme.css's "Named themes" comment. Uniwind
  // throws "it was not registered" from setTheme() without this, and
  // ThemeName (types/uniwind-types.d.ts) won't include them either.
  extraThemes: ["moon", "moon-dark", "grass", "grass-dark"],
});
