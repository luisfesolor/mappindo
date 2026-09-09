export function dailyCounts(dates: Date[], start: Date) {
  const counts = Array.from({ length: 30 }, (_, i) => ({
    day: new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10),
    count: 0,
  }));
  for (const date of dates) {
    const index = Math.floor((date.getTime() - start.getTime()) / 86400000);
    if (index >= 0 && index < 30) counts[index].count++;
  }
  return counts;
}
