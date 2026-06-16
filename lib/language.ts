import { I18n } from "i18n-js";
import en from "@/locales/en.json";
import es from "@/locales/es.json";
import { getLocales } from "expo-localization";

const translations = {
  en,
  es,
};
export const i18n = new I18n(translations);
i18n.locale = getLocales()[0].languageCode ?? "en";
i18n.enableFallback = true;
