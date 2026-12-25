import { describe, expect, it } from "vitest";
import { paintingSizeLabel } from "@/lib/painting-size";

describe("Подпись размера картины", () => {
  it("показывает стандартный размер", () => {
    expect(paintingSizeLabel("standard")).toBe("Стандартная картина");
  });

  it("показывает меньшую картину за половину стоимости", () => {
    expect(paintingSizeLabel("small")).toBe("Меньшая картина · половина стоимости");
  });
});