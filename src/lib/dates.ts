const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function toLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(value: string): Date {
  const match = ISO_DATE.exec(value);
  if (!match) throw new Error("Usa una fecha válida con formato AAAA-MM-DD.");

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("La fecha capturada no existe.");
  }

  return date;
}

export function inferServiceYear(startDate: string, calculationDate: string): number {
  const completedYears = getCompletedServiceYears(startDate, calculationDate);
  const serviceYear = completedYears + 1;
  if (serviceYear > 100) {
    throw new Error("La versión actual admite hasta el año de servicio 100.");
  }
  return serviceYear;
}

export function getCompletedServiceYears(startDate: string, calculationDate: string): number {
  const start = parseIsoDate(startDate);
  const calculation = parseIsoDate(calculationDate);
  if (calculation < start) {
    throw new Error("La fecha de cálculo no puede ser anterior a la fecha de ingreso.");
  }

  let completedYears = calculation.getUTCFullYear() - start.getUTCFullYear();
  const beforeAnniversary =
    calculation.getUTCMonth() < start.getUTCMonth() ||
    (calculation.getUTCMonth() === start.getUTCMonth() &&
      calculation.getUTCDate() < start.getUTCDate());
  if (beforeAnniversary) completedYears -= 1;
  return completedYears;
}
