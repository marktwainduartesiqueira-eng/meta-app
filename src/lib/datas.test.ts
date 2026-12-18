import { describe, expect, it } from "vitest";
import { dataBR, dataHoraBR, dataLongaBR } from "./datas";

describe("datas no horário de Brasília", () => {
  // 01h30 UTC de 1º/01 ainda é 31/12 em Brasília (UTC−3): o servidor não pode mudar o dia mostrado.
  const virada = "2027-01-01T01:30:00Z";
  it("usa o dia de Brasília, não o do servidor", () => {
    expect(dataBR(virada)).toBe("31/12/2026");
    expect(dataLongaBR(virada)).toBe("31 de dezembro de 2026");
  });
  it("mostra a hora de Brasília", () => {
    expect(dataHoraBR(virada).replace(",", "")).toBe("31/12/2026 22:30");
  });
});
