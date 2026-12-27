import { describe, expect, it } from "vitest";
import { az } from "./az";
import { en } from "./en";
import { langOf, preferredLang, stripLang, switchLang } from "./lang";
import { ru } from "./ru";
import { translate } from "./translate";

describe("language from the address", () => {
  it("reads the prefix", () => {
    expect(langOf("/")).toBe("az");
    expect(langOf("/axtaris")).toBe("az");
    expect(langOf("/ru")).toBe("ru");
    expect(langOf("/en/kampaniya/1")).toBe("en");
    expect(langOf("/rus")).toBe("az");
  });
  it("switches the same page", () => {
    expect(switchLang("/kampaniya/1", "ru")).toBe("/ru/kampaniya/1");
    expect(switchLang("/ru/kampaniya/1", "az")).toBe("/kampaniya/1");
    expect(switchLang("/ru", "en")).toBe("/en");
    expect(switchLang("/en", "az")).toBe("/");
    expect(stripLang("/en/yaddas")).toBe("/yaddas");
  });
  it("follows a saved choice, else Russian browsers once", () => {
    expect(preferredLang("en", ["ru-RU"])).toBe("en");
    expect(preferredLang("az", ["ru-RU"])).toBe("az");
    expect(preferredLang(null, ["ru-RU", "en"])).toBe("ru");
    expect(preferredLang(null, ["en-US"])).toBeNull();
  });
});

describe("dictionaries", () => {
  it("have every key filled in all three languages", () => {
    for (const k of Object.keys(az) as (keyof typeof az)[]) {
      if (k === "auth.codeBefore") continue; // empty in Azerbaijani on purpose
      expect(az[k].length, k).toBeGreaterThan(0);
      expect(ru[k].length, k).toBeGreaterThan(0);
      expect(en[k].length, k).toBeGreaterThan(0);
    }
  });
  it("keep the same {placeholders}", () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    for (const k of Object.keys(az) as (keyof typeof az)[]) {
      expect(vars(ru[k]), k).toBe(vars(az[k]));
      expect(vars(en[k]), k).toBe(vars(az[k]));
    }
  });
  it("fills placeholders", () => {
    expect(translate("ru", "b.show", { count: 5 })).toBe("Показать товары: 5");
    expect(translate("en", "left.days", { n: 3 })).toBe("3 days left");
  });
});
