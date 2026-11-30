import en from "./en.js";
import tr from "./tr.js";

export const catalogs = Object.freeze({ en, tr });
const locales = { en: "en-US", tr: "tr-TR" };

export function resolveLanguage(language) {
  const code = String(language ?? "").toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(catalogs, code) ? code : null;
}

export class Localization {
  constructor(language = "en") {
    this.listeners = new Set();
    this.setLanguage(language);
  }

  setLanguage(language) {
    const code = resolveLanguage(language);
    if (!code) throw new RangeError(`Unsupported language: ${language}`);
    if (code === this.language) return;
    this.language = code;
    this.numberFormat = new Intl.NumberFormat(locales[code]);
    this.decimalFormat = new Intl.NumberFormat(locales[code], {
      minimumFractionDigits: 1, maximumFractionDigits: 1,
    });
    this.percentFormat = new Intl.NumberFormat(locales[code], {
      style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1,
    });
    this.moneyFormat = new Intl.NumberFormat(locales[code], {
      style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 2,
    });
    for (const listener of this.listeners) listener(code);
  }

  t(key, parameters = {}) {
    const catalog = catalogs[this.language];
    const text = Object.hasOwn(catalog, key) ? catalog[key]
      : Object.hasOwn(en, key) ? en[key] : key;
    return text.replace(/\{(\w+)\}/g, (placeholder, name) =>
      Object.hasOwn(parameters, name) ? String(parameters[name]) : placeholder,
    );
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const i18n = new Localization();
