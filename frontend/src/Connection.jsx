import React, { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function useOffline() {
  const [offline, set] = useState(() => !navigator.onLine);
  useEffect(() => {
    const update = () => set(!navigator.onLine);
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    update();
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
    };
  }, []);
  return offline;
}

export function ConnectionNotice() {
  const offline = useOffline();
  return offline ? (
    <div className="offline-note" role="status">
      <WifiOff size={16} />
      Offline · Updates will resume when you reconnect.
    </div>
  ) : null;
}
