export function AccentDot() {
  return <span className="accent-dot">.</span>;
}
export function AccentEnding({ text, suffix }: { text: string; suffix?: string }) {
  const accent = suffix ?? (text.endsWith(".") ? "." : undefined);
  return accent && text.endsWith(accent) ? (
    <>
      {text.slice(0, -accent.length)}
      <span className="accent-dot">{accent}</span>
    </>
  ) : (
    <>{text}</>
  );
}
