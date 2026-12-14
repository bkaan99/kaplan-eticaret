import { describe, expect, it } from "vitest";
import { assignSortSlots } from "./product-sort";

describe("assignSortSlots", () => {
  it("benzersiz sıra değerlerini küçükten büyüğe korur", () => {
    expect(assignSortSlots([9, 2, 5])).toEqual([2, 5, 9]);
  });

  it("eşit değerlerde baştan numaralandırır", () => {
    expect(assignSortSlots([0, 0, 0])).toEqual([0, 1, 2]);
  });
});
