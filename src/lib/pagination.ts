export function pageNumber(value: unknown) {
  return typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(Number(value))
    ? Number(value)
    : 1;
}
export function catalogPageSize(value: unknown): 6 | 9 {
  return value === "9" ? 9 : 6;
}
export function pageWindow(total: number, requested: number, pageSize: number) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requested), pages);
  return { total, pages, page, pageSize, skip: (page - 1) * pageSize };
}
export function paginationItems(
  page: number,
  pages: number,
): (number | "gap")[] {
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  return numbers.flatMap((n, i) =>
    i && n > numbers[i - 1] + 1 ? ["gap" as const, n] : [n],
  );
}
