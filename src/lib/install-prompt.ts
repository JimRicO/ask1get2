/**
 * App-wide install prompt capture, kept outside React so the browser's
 * `beforeinstallprompt` event survives navigation and component remounts.
 * Browser globals are only touched inside startInstallCapture().
 */
export type InstallHelp = "ios" | "mac-safari" | "menu" | "retry";
export type InstallState = {
  installed: boolean;
  busy: boolean;
  help: InstallHelp | null;
};
type Choice = { outcome?: string } | undefined;
type PromptEvent = {
  preventDefault(): void;
  prompt(): Promise<Choice>;
  userChoice?: Promise<Choice>;
};
type InstallNavigator = {
  install?: () => Promise<unknown>;
  standalone?: boolean;
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
};
type Listen = (type: string, handler: (event: never) => void) => void;
export type InstallHost = {
  addEventListener: Listen;
  matchMedia(query: string): { matches: boolean; addEventListener?: Listen };
  navigator: InstallNavigator;
};

export const INSTALL_IDLE: InstallState = Object.freeze({
  installed: false,
  busy: false,
  help: null,
});

function guidance(nav: InstallNavigator): InstallHelp {
  const agent = nav.userAgent;
  if (
    /iPad|iPhone|iPod/.test(agent) ||
    (nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1)
  )
    return "ios";
  if (/Macintosh/.test(agent) && /Safari/.test(agent) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(agent))
    return "mac-safari";
  return "menu";
}

export function createInstallController() {
  let state = INSTALL_IDLE;
  let host: InstallHost | undefined;
  let deferred: PromptEvent | undefined;
  // navigator.install() failed once in this page: later clicks use the deferred prompt.
  let apiFailed = false;
  const listeners = new Set<() => void>();

  function set(change: Partial<InstallState>) {
    state = { ...state, ...change };
    listeners.forEach((fn) => fn());
  }
  function installed() {
    deferred = undefined;
    set({ installed: true, busy: false, help: null });
  }
  function settle(change: Partial<InstallState>) {
    // appinstalled may have landed while the dialog was open.
    if (!state.installed) set({ busy: false, ...change });
  }
  function unavailable(): InstallHelp {
    return deferred ? "retry" : guidance(host!.navigator);
  }

  return {
    getState: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    /** Idempotent: one set of listeners per page, however often it is called. */
    start(target: InstallHost) {
      if (host) return;
      host = target;
      target.addEventListener("beforeinstallprompt", (event: PromptEvent) => {
        event.preventDefault();
        deferred = event;
        if (state.help) set({ help: null });
      });
      target.addEventListener("appinstalled", installed);
      const standalone = target.matchMedia("(display-mode: standalone)");
      standalone.addEventListener?.("change", (event: { matches: boolean }) => {
        if (event.matches) installed();
      });
      if (standalone.matches || target.navigator.standalone) installed();
    },
    /**
     * Call directly from the click handler: the native dialog is requested
     * before anything is awaited, and at most one dialog per click.
     */
    request(): Promise<void> {
      if (!host || state.busy || state.installed) return Promise.resolve();
      const nav = host.navigator;
      let pending: Promise<unknown> | undefined;
      let viaApi = false;
      if (typeof nav.install === "function" && !apiFailed) {
        try {
          pending = nav.install();
          viaApi = true;
        } catch {
          // Thrown before any dialog (embedded frame, policy): try the deferred prompt now.
          apiFailed = true;
        }
      }
      if (!pending && deferred) {
        const event = deferred;
        deferred = undefined; // each deferred event is prompted at most once
        try {
          pending = event.prompt().then((choice) => choice ?? event.userChoice);
        } catch {
          set({ help: unavailable() });
          return Promise.resolve();
        }
      }
      if (!pending) {
        set({ help: unavailable() });
        return Promise.resolve();
      }
      set({ busy: true, help: null });
      return pending.then(
        (result) => {
          const outcome = viaApi ? "accepted" : (result as Choice)?.outcome;
          if (outcome === "accepted") installed();
          else settle({}); // dismissed: not a failure, no guidance
        },
        (error: unknown) => {
          const name = (error as { name?: unknown } | null)?.name;
          if (viaApi && name === "AbortError") {
            settle({}); // the visitor closed the dialog
            return;
          }
          if (viaApi) apiFailed = true;
          settle({ help: unavailable() });
        },
      );
    },
  };
}

const controller = createInstallController();
export const subscribeInstall = controller.subscribe;
export const getInstallState = controller.getState;
export const getServerInstallState = () => INSTALL_IDLE;
export const requestInstall = controller.request;
export function startInstallCapture() {
  if (typeof window !== "undefined")
    controller.start(window as unknown as InstallHost);
}
// The event can fire before React hydrates, so listen as soon as the client bundle loads.
startInstallCapture();
