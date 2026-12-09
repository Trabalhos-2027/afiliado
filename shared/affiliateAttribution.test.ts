import { describe, expect, it } from "vitest";
import {
  AFFILIATE_DAYS,
  affiliateFromParams,
  currentAffiliate,
  parseStoredAffiliate,
  serializeAffiliate,
} from "./affiliateAttribution";

describe("rastreio da afiliada", () => {
  it("lê ?a= e ?l= do link", () => {
    expect(affiliateFromParams(new URLSearchParams("a=Lucasmoreira.ads&l=12"))).toEqual({ a: "lucasmoreira.ads", l: 12 });
    expect(affiliateFromParams(new URLSearchParams("utm_source=meta"))).toBeNull();
    expect(affiliateFromParams(new URLSearchParams("a=<script>&l=abc"))).toBeNull();
  });

  it("vale por 30 dias e depois expira", () => {
    const now = Date.UTC(2026, 11, 8);
    const saved = serializeAffiliate({ a: "maria", l: 3 }, now);
    expect(parseStoredAffiliate(saved, now + 2 * 3600e3)).toEqual({ a: "maria", l: 3 });
    expect(parseStoredAffiliate(saved, now + (AFFILIATE_DAYS - 1) * 864e5)).toEqual({ a: "maria", l: 3 });
    expect(parseStoredAffiliate(saved, now + (AFFILIATE_DAYS + 1) * 864e5)).toBeNull();
    expect(parseStoredAffiliate("lixo")).toBeNull();
  });

  it("o link da visita vence o guardado; sem link, vale o guardado", () => {
    const stored = { a: "maria", l: 3 };
    expect(currentAffiliate(new URLSearchParams("a=ana&l=9"), stored)).toEqual({ a: "ana", l: 9 });
    expect(currentAffiliate(new URLSearchParams("utm_source=meta"), stored)).toEqual(stored);
    expect(currentAffiliate(new URLSearchParams(""), null)).toBeNull();
  });
});
