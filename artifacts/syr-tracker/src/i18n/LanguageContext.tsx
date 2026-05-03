import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Lang = "ar" | "en";

interface LangCtx {
  lang: Lang;
  toggle: () => void;
  isEn: boolean;
  isAr: boolean;
}

const LanguageContext = createContext<LangCtx>({
  lang: "ar", toggle: () => {}, isEn: false, isAr: true,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() =>
    (localStorage.getItem("syr_lang") as Lang) || "ar"
  );

  useEffect(() => {
    document.documentElement.dir  = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [lang]);

  const toggle = () => setLang(l => {
    const next = l === "ar" ? "en" : "ar";
    localStorage.setItem("syr_lang", next);
    return next;
  });

  return (
    <LanguageContext.Provider value={{ lang, toggle, isEn: lang === "en", isAr: lang === "ar" }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() { return useContext(LanguageContext); }

export function useT() {
  const { lang } = useLang();
  return (ar: string, en: string) => lang === "en" ? en : ar;
}
