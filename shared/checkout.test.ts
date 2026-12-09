import { describe, expect, it } from "vitest";
import {
  AUTO_OFFER_SLUG,
  autoOffer,
  checkoutOffers,
  checkoutPath,
  checkoutUrlFromProduct,
  discountedPriceCents,
  formatCep,
  formatCpf,
  formatPhone,
  isFullName,
  isSafeLandingUrl,
  isValidCep,
  isValidCpf,
  isValidEmail,
  isValidGtmId,
  isValidPhone,
  landingRedirectUrl,
  normalizePhone,
  offerCommissionCents,
  offerTotalCents,
  pickAttribution,
  slugify,
} from "./checkout";

describe("dados do cliente", () => {
  it("valida CPF pelos dígitos verificadores", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("formata CPF, CEP e telefone enquanto a pessoa digita", () => {
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
    expect(formatCep("01310100")).toBe("01310-100");
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
    expect(formatPhone("1132654321")).toBe("(11) 3265-4321");
  });

  it("aceita celular e fixo com DDD, com ou sem 55", () => {
    expect(normalizePhone("+55 (11) 98765-4321")).toBe("11987654321");
    expect(isValidPhone("(11) 98765-4321")).toBe(true);
    expect(isValidPhone("1132654321")).toBe(true);
    expect(isValidPhone("98765-4321")).toBe(false);
  });

  it("confere e-mail, CEP e nome completo", () => {
    expect(isValidEmail("ana@exemplo.com")).toBe(true);
    expect(isValidEmail("ana@exemplo")).toBe(false);
    expect(isValidCep("01310-100")).toBe(true);
    expect(isValidCep("0131")).toBe(false);
    expect(isFullName("Ana Souza")).toBe(true);
    expect(isFullName("Ana")).toBe(false);
  });
});

describe("valores", () => {
  it("aplica o cupom só no preço, não no frete", () => {
    expect(discountedPriceCents(6990, 10)).toBe(6291);
    expect(offerTotalCents({ priceCents: 6990, shippingCents: 1500 }, 10)).toBe(7791);
    expect(offerTotalCents({ priceCents: 3990, shippingCents: 0 })).toBe(3990);
  });

  it("limita o desconto a 90%", () => {
    expect(discountedPriceCents(10000, 150)).toBe(1000);
  });
});

describe("links", () => {
  it("leva afiliada e origem do tráfego para a landing page", () => {
    const from = new URLSearchParams("a=ana.divulga&l=12&utm_source=ig&outro=x");
    const url = landingRedirectUrl("https://xicleevc.com/?utm_source=site", from);
    const params = new URL(url).searchParams;
    expect(params.get("a")).toBe("ana.divulga");
    expect(params.get("l")).toBe("12");
    expect(params.get("utm_source")).toBe("site");
    expect(params.get("outro")).toBeNull();
  });

  it("só aceita landing https", () => {
    expect(isSafeLandingUrl("https://lizintotal.com")).toBe(true);
    expect(isSafeLandingUrl("http://lizintotal.com")).toBe(false);
    expect(isSafeLandingUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeLandingUrl("https://user:pass@site.com")).toBe(false);
  });

  it("guarda só a origem conhecida", () => {
    expect(pickAttribution(new URLSearchParams("utm_campaign=natal&x=1&fbclid=abc"))).toEqual({
      utm_campaign: "natal",
      fbclid: "abc",
    });
  });

  it("monta o caminho do checkout e o slug da oferta", () => {
    expect(checkoutPath("xicle", "body-splash-tutti-fruti-150ml", "kit-2")).toBe(
      "/comprar/xicle/body-splash-tutti-fruti-150ml?oferta=kit-2"
    );
    expect(slugify("Kit 2 Xiclé")).toBe("kit-2-xicle");
    expect(isValidGtmId("GTM-WR7V53XV")).toBe(true);
    expect(isValidGtmId("UA-123")).toBe(false);
  });
});

describe("offerCommissionCents", () => {
  it("segue o Programa × quantidade quando a oferta não tem comissão", () => {
    expect(offerCommissionCents({ commissionCents: null, quantity: 2, priceCents: 11980 }, 599)).toBe(1198);
    expect(offerCommissionCents({ commissionCents: null, quantity: 3, priceCents: 9900 }, 599)).toBe(1797);
    expect(offerCommissionCents({ commissionCents: null, quantity: 1, priceCents: 3990 }, null)).toBe(0);
  });
  it("usa o valor da oferta quando preenchido e nunca passa do preço", () => {
    expect(offerCommissionCents({ commissionCents: 500, quantity: 2, priceCents: 6990 }, 599)).toBe(500);
    expect(offerCommissionCents({ commissionCents: null, quantity: 10, priceCents: 3990 }, 599)).toBe(3990);
  });
});

describe("checkout automático", () => {
  it("todo produto com preço ganha a oferta de 1 unidade, com frete grátis e comissão do Programa", () => {
    expect(autoOffer({ priceCents: 4990, compareAtCents: 5990 })).toEqual({
      slug: AUTO_OFFER_SLUG,
      label: "1 unidade",
      quantity: 1,
      priceCents: 4990,
      compareAtCents: 5990,
      commissionCents: null,
      shippingCents: 0,
      active: true,
    });
    expect(autoOffer({ priceCents: 4990, compareAtCents: 4990 })?.compareAtCents).toBeNull();
    expect(autoOffer({ priceCents: null, compareAtCents: null })).toBeNull();
  });

  it("usa as ofertas cadastradas quando há alguma ativa", () => {
    const saved = [
      { slug: "kit-2", active: true },
      { slug: "velha", active: false },
    ];
    expect(checkoutOffers(saved, { priceCents: 3990, compareAtCents: null }).map(o => o.slug)).toEqual(["kit-2"]);
    expect(checkoutOffers([{ slug: "velha", active: false }], { priceCents: 3990, compareAtCents: null }).map(o => o.slug)).toEqual([
      AUTO_OFFER_SLUG,
    ]);
    expect(checkoutOffers([], { priceCents: null, compareAtCents: null })).toEqual([]);
  });
});

describe("checkoutUrlFromProduct", () => {
  it("leva afiliada, link, utm e cupom da página do produto para o checkout", () => {
    const from = new URLSearchParams("a=maria&l=12&utm_source=ig&outro=x");
    expect(checkoutUrlFromProduct("beunik", "perfume-angely-60ml", from, " MARIA10 ")).toBe(
      "/comprar/beunik/perfume-angely-60ml?a=maria&l=12&utm_source=ig&cupom=MARIA10"
    );
    expect(checkoutUrlFromProduct("beunik", "perfume-angely-60ml", new URLSearchParams())).toBe(
      "/comprar/beunik/perfume-angely-60ml"
    );
  });
});
