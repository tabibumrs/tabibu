// Static image imports (`import bg from "@/assets/images/bg.png"`). Metro
// resolves these to an asset reference — a module id on native, a URI
// source object on web — which is exactly what Image/expo-image accept as
// `source`, so they're typed as ImageSourcePropType rather than `any`.
declare module "*.png" {
  const source: import("react-native").ImageSourcePropType;
  export default source;
}
declare module "*.jpg" {
  const source: import("react-native").ImageSourcePropType;
  export default source;
}
declare module "*.jpeg" {
  const source: import("react-native").ImageSourcePropType;
  export default source;
}
declare module "*.webp" {
  const source: import("react-native").ImageSourcePropType;
  export default source;
}
