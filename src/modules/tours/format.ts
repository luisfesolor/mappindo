export function approximateDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min aprox.`;
  const hours = minutes / 60;
  return `${hours.toLocaleString("es-CO", { maximumFractionDigits: 2 })} ${hours === 1 ? "hora" : "horas"} aprox.`;
}
