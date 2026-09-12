export function AccentDot() {
  return <span className="accent-dot">.</span>;
}
export function AccentEnding({ text }: { text: string }) {
  return text.endsWith(".") ? (
    <>
      {text.slice(0, -1)}
      <AccentDot />
    </>
  ) : (
    <>{text}</>
  );
}
