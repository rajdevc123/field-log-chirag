// A page that plays its own exit before navigating (home → /work) marks the
// move here, so the chrome can skip its generic route FX and its fade-in
// delay for the page that follows: the exit already did that job.
//
// Reading is pure (no consume), so double renders in dev are safe; a mark
// simply expires.

const TTL_MS = 2000;

let mark: { to: string; at: number } | null = null;

export function markHandoff(to: string) {
  mark = { to, at: Date.now() };
}

export function isHandoff(pathname: string) {
  return !!mark && mark.to === pathname && Date.now() - mark.at < TTL_MS;
}
