// Direct link to the welcome tutorial (/?tuto=1), used by the Discord tutorials.
// The request survives sign-in and sign-up in the same tab, then starts the tour once.
const key = "mentora-tuto";
const lifetime = 2 * 60 * 60 * 1000;

export function requestTour() {
  const url = new URL(window.location.href);
  if (url.searchParams.get("tuto") !== "1") return;
  try {
    sessionStorage.setItem(key, String(Date.now()));
  } catch {}
  url.searchParams.delete("tuto");
  // #workspace already asks visitors to sign in and opens the member space for members.
  url.hash = "workspace";
  window.history.replaceState(window.history.state, "", url);
}

export function takeTourRequest() {
  // The homepage demo runs the same workspace in an iframe of the same tab: it must not consume the request.
  if (window !== window.top) return false;
  try {
    const at = Number(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    return at > 0 && Date.now() - at < lifetime;
  } catch {
    return false;
  }
}
