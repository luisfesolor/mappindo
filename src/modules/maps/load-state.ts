export type MapLoadState = "loading" | "ready" | "fatal";
type LoadEvent = "load" | "style.load" | "idle" | "error";
type LoadSource = {
  on(event: LoadEvent, listener: () => void): unknown;
  off(event: LoadEvent, listener: () => void): unknown;
  loaded(): boolean;
  resize(): unknown;
};
export function observeMapLoad(
  map: LoadSource,
  change: (state: MapLoadState) => void,
  timeout = 15000,
) {
  let ready = false;
  const finish = () => {
    ready = true;
    clearTimeout(timer);
    change("ready");
  };
  const style = () => {
    map.resize();
  };
  const idle = () => {
    if (map.loaded()) finish();
  };
  // Tile/glyph/sprite errors do not establish failure of the principal style.
  // Never emit the raw event: it can include an authenticated resource URL.
  const partialError = () => {};
  const timer = setTimeout(() => {
    if (!ready) change("fatal");
  }, timeout);
  map.on("load", finish);
  map.on("style.load", style);
  map.on("idle", idle);
  map.on("error", partialError);
  return () => {
    clearTimeout(timer);
    map.off("load", finish);
    map.off("style.load", style);
    map.off("idle", idle);
    map.off("error", partialError);
  };
}
