import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, RefreshCw, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOnline } from "@/hooks/use-online";
import {
  clearOfflineCellars,
  offlineUser,
  readBarSnapshot,
  readCellarSnapshot,
  setOfflineOwner,
} from "@/lib/offline-cellar";
import { syncLibrary } from "@/lib/offline-sync";
import {
  getInstallState,
  getServerInstallState,
  requestInstall,
  subscribeInstall,
  type InstallHelp,
} from "@/lib/install-prompt";

const INSTALL_HELP: Record<InstallHelp, string> = {
  ios: "Open in Safari, tap Share, then Add to Home Screen.",
  "mac-safari": "In Safari, choose File, then Add to Dock.",
  menu: "Open your browser menu and choose Install app or Add to Home screen.",
  retry: "Installation did not start. Tap Install to try again.",
};

type Status = {
  active?: boolean;
  sync?: "loading" | "ready" | "error";
};
let device: Status = {};
const listeners = new Set<() => void>();
function publish(change: Status) {
  device = { ...device, ...change };
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

let flight = 0;
async function refresh() {
  const id = offlineUser();
  if (!id || !navigator.onLine) {
    publish({ sync: "error" });
    return;
  }
  const current = ++flight;
  publish({ sync: "loading" });
  const ok = await syncLibrary(supabase, id);
  const [cellar, bar] = await Promise.all([
    readCellarSnapshot(id),
    readBarSnapshot(id),
  ]);
  if (current === flight && offlineUser() === id)
    publish({
      sync: ok && cellar?.complete && bar?.complete ? "ready" : "error",
    });
}

export function OfflineCellarSetup() {
  const online = useOnline();
  const [active, setActive] = useState(false);
  useEffect(() => {
    let disposed = false;
    let account: string | undefined;
    let pending: number | undefined;
    // The old worker may still be controlling this tab during an upgrade.
    // Only report readiness when the controlling worker can serve its copy.
    function checkWorker() {
      if (disposed) return;
      const worker = navigator.serviceWorker.controller;
      if (!worker) return;
      if (worker.state === "activating") {
        worker.addEventListener("statechange", checkWorker, { once: true });
      } else if (worker.state === "activated") {
        worker.postMessage({ type: "CHECK_OFFLINE_READER" });
      }
    }
    function status(event: MessageEvent) {
      if (
        disposed ||
        event.source !== navigator.serviceWorker.controller ||
        event.data?.type !== "OFFLINE_READER"
      )
        return;
      setActive(event.data.ready);
      publish({ active: event.data.ready });
    }
    if ("serviceWorker" in navigator && "caches" in window) {
      navigator.serviceWorker.addEventListener("message", status);
      navigator.serviceWorker.addEventListener("controllerchange", checkWorker);
      void navigator.serviceWorker
        .register("/cellar-sw.js", { updateViaCache: "none" })
        .then((registration) => {
          if (disposed) return;
          if (registration.active) checkWorker();
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "activated") checkWorker();
            if (worker.state === "redundant") publish({ active: false });
          });
        })
        .catch(() => publish({ active: false }));
    } else publish({ active: false });
    function schedule() {
      clearTimeout(pending);
      if (account && navigator.onLine) pending = window.setTimeout(refresh, 0);
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (disposed) return;
      const id = session?.user.id;
      if (!id && (event === "INITIAL_SESSION" || event === "SIGNED_OUT")) {
        account = undefined;
        clearTimeout(pending);
        flight++;
        publish({ sync: undefined });
        navigator.serviceWorker?.controller?.postMessage({
          type: "CLEAR_PRIVATE_MEDIA",
        });
        void clearOfflineCellars();
      } else if (id && id !== account) {
        if (account) void clearOfflineCellars();
        account = id;
        // Same project-specific storage key used by supabase-js. Never store the token.
        const project = new URL(
          import.meta.env.VITE_SUPABASE_URL,
        ).hostname.split(".")[0];
        setOfflineOwner(id, "sb-" + project + "-auth-token");
        schedule();
      }
    });
    window.addEventListener("online", schedule);
    return () => {
      disposed = true;
      clearTimeout(pending);
      subscription.unsubscribe();
      navigator.serviceWorker?.removeEventListener("message", status);
      navigator.serviceWorker?.removeEventListener(
        "controllerchange",
        checkWorker,
      );
      window.removeEventListener("online", schedule);
    };
  }, []);
  if (online || !active) return null;
  const target =
    location.pathname === "/cocktail"
      ? location.hash || "#bar"
      : location.pathname.startsWith("/wine/")
        ? "#cellar/" + location.pathname.split("/")[2]
        : "#cellar";
  return (
    <a
      href={"/wv-offline/index.html" + target}
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(6.2rem+env(safe-area-inset-bottom))] z-[70] flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg whitespace-nowrap"
    >
      <WifiOff size={16} />
      Browse offline
    </a>
  );
}

export function InstallApp() {
  const { active, sync } = useSyncExternalStore(
    subscribe,
    () => device,
    () => device,
  );
  const { installed, busy, help } = useSyncExternalStore(
    subscribeInstall,
    getInstallState,
    getServerInstallState,
  );
  const online = useOnline();
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <img className="h-12 w-12 rounded-md" src="/icons/wv-192.png" alt="" />
        <div className="grow">
          <h2 className="font-serif text-xl text-primary">Wine &amp; Virtue</h2>
          <p role="status" className="text-sm text-muted-foreground">
            {!online
              ? "Offline"
              : sync === "error" || active === false
                ? "Offline copy unavailable or out of date"
                : active && sync === "ready"
                  ? "Ready offline on this device"
                  : "Preparing offline access…"}
          </p>
        </div>
        <button
          type="button"
          aria-label="Sync offline copy"
          disabled={!online || sync === "loading"}
          onClick={refresh}
          className="p-3 text-primary disabled:opacity-50"
        >
          <RefreshCw
            className={sync === "loading" ? "animate-spin" : ""}
            size={18}
          />
        </button>
      </div>
      <p className="text-sm">
        Browse your cellar, bar and saved recipes offline. Signing out removes
        the offline copy.
      </p>
      {!installed && (
        <button
          type="button"
          aria-label="Install Wine & Virtue"
          disabled={busy}
          onClick={() => void requestInstall()}
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          <Download size={16} aria-hidden />
          Install
        </button>
      )}
      {!installed && help && (
        <p className="text-sm text-muted-foreground" role="status">
          {INSTALL_HELP[help]}
        </p>
      )}
    </section>
  );
}
