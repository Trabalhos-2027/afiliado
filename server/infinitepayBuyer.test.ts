import { describe, expect, it } from "vitest";
import { infinitePayBuyerFields } from "./_core/infinitepay";

describe("dados do comprador na InfinitePay", () => {
  it("manda customer e address no formato da documentação", () => {
    expect(
      infinitePayBuyerFields({
        name: "Maria Teste",
        email: "maria@exemplo.com",
        phone: "11987654321",
        address: {
          cep: "01310-100",
          street: "Avenida Paulista",
          number: "1000",
          neighborhood: "Bela Vista",
          city: "São Paulo",
          state: "SP",
          complement: null,
        },
      })
    ).toEqual({
      customer: { name: "Maria Teste", email: "maria@exemplo.com", phone_number: "+5511987654321" },
      address: {
        cep: "01310100",
        street: "Avenida Paulista",
        number: "1000",
        neighborhood: "Bela Vista",
        city: "São Paulo",
        state: "SP",
      },
    });
  });
});
