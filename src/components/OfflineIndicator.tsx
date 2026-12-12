import React, { useEffect, useState } from "react";

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-[#facc15]/50 bg-[#1a1506]/95 px-3.5 py-2 text-xs font-extrabold text-[#fde047] shadow-lg backdrop-blur-md">
      <span className="h-2 w-2 animate-pulse rounded-full bg-[#facc15]" />
      Mode Offline — Proyek tersimpan di perangkat
    </div>
  );
};
