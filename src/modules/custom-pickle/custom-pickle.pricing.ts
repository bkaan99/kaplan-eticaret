import type Decimal from "decimal.js";
import { roundMoney, toDecimal, type MoneyInput } from "@/shared/money";
import { FULL_SHARE } from "./custom-pickle.shares";

/** Bidonun kilogramı; tanımlı değilse 1 kg sayılır. */
export function bidonKg(weightGram: number | null): Decimal {
  return weightGram && weightGram > 0
    ? toDecimal(weightGram).dividedBy(1000)
    : toDecimal(1);
}

/**
 * Malzemenin bidona yansıyan tutarı.
 *
 * Bidon fiyatı o boyun satış tutarıdır. Malzeme kilo fiyatı bu tutarın kilo
 * karşılığına yakınsa ürün fiyatıdır: bidona yalnızca fark yazılır. Böylece
 * 1 kg kavanoz 400 TL iken 400 TL/kg malzeme toplamı 800 TL yapmaz.
 *
 * Bidon kilo fiyatının yarısından küçük tutarlar ek ücrettir ve eskisi gibi
 * kilo × pay olarak eklenir. 0, taban fiyata dahildir.
 *
 * Bidon fiyatı verilmezse eski ek ücret hesabı korunur.
 */
export function ingredientExtra(
  pricePerKg: Decimal.Value,
  weightGram: number | null,
  share: number = FULL_SHARE,
  jarPrice?: MoneyInput | null,
): Decimal {
  const kg = bidonKg(weightGram);
  const price = toDecimal(pricePerKg);
  const portion = price.times(kg).times(share).dividedBy(FULL_SHARE);

  if (jarPrice === undefined || jarPrice === null || jarPrice === "") {
    return roundMoney(portion);
  }
  if (price.lessThanOrEqualTo(0)) return roundMoney(0);

  const jar = toDecimal(jarPrice);
  const jarPerKg = kg.greaterThan(0) ? jar.dividedBy(kg) : jar;
  if (price.lessThan(jarPerKg.times("0.5"))) return roundMoney(portion);

  return roundMoney(
    price.minus(jarPerKg).times(kg).times(share).dividedBy(FULL_SHARE),
  );
}
