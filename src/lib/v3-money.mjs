import Decimal from "decimal.js";
// Isolated constructor: never mutate the shared V1 Decimal configuration.
const Money = Decimal.clone({precision:40, rounding:Decimal.ROUND_HALF_UP});
export function readAmount(value) {
  if (typeof value !== "string" || !/^\d{1,15}(?:\.\d{1,8})?$/.test(value)) throw new Error("Importe inválido.");
  return new Money(value);
}
// Only arithmetic on supplied, already determined bases. Not a legal calculator.
export function amountForUnits(rate, units) {
  return readAmount(rate).mul(readAmount(units)).toFixed(2);
}
export function percentageOf(base, percent) {
  return readAmount(base).mul(readAmount(percent)).div(100).toFixed(2);
}
export function sumAmounts(values) {
  if (!Array.isArray(values) || values.length > 20000) throw new Error("Cantidad de registros inválida.");
  return values.reduce((total, v) => total.plus(readAmount(v)), new Money(0)).toFixed(2);
}
