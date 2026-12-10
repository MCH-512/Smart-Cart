import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-safran-600 text-white px-4 py-2 text-xs font-semibold"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center sm:justify-start gap-2">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>Mode hors ligne — Cache local actif (synchro auto au retour du réseau)</span>
      </div>
    </div>
  );
}
