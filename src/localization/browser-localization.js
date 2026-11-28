import { i18n, resolveLanguage } from "./localization.js";

const languageStorageKey = "corrupta.language";

export function applyTranslations(root = document) {
  for (const element of root.querySelectorAll("[data-i18n]")) {
    element.textContent = i18n.t(element.dataset.i18n);
  }
  for (const attribute of ["aria-label", "content"]) {
    for (const element of root.querySelectorAll(`[data-i18n-${attribute}]`)) {
      element.setAttribute(attribute, i18n.t(element.getAttribute(`data-i18n-${attribute}`)));
    }
  }
  document.documentElement.lang = i18n.language;
}

export function initializeLocalization() {
  let savedLanguage;
  try {
    savedLanguage = localStorage.getItem(languageStorageKey);
  } catch { /* Language selection still works when storage is unavailable. */ }
  const requestedLanguage = new URLSearchParams(window.location.search).get("lang");
  const preferredLanguages = navigator.languages ?? [navigator.language];
  const language = [requestedLanguage, savedLanguage, ...preferredLanguages]
    .map(resolveLanguage).find(Boolean) ?? "en";
  const persist = () => {
    try {
      localStorage.setItem(languageStorageKey, i18n.language);
    } catch { /* Storage is optional. */ }
  };
  i18n.setLanguage(language);
  applyTranslations();
  persist();
  return i18n.subscribe(() => {
    applyTranslations();
    persist();
  });
}
