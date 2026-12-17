import { expect, it } from "vitest";
import { showGroupFields } from "@/lib/workshop-flow";

it("индивидуальное участие скрывает групповые поля", () => {
  expect(showGroupFields("Индивидуально")).toBe(false);
  expect(showGroupFields("С семьёй")).toBe(true);
});