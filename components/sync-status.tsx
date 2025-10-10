"use client";

import { useSync } from '@/components/sync-provider';
import { Wifi, WifiOff, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';

export function SyncStatus() {
  const { isOnline, isSyncing, pendingSubmissions, lastSync } = useSync();

  const getStatusIndicator = () => {
    if (isSyncing) {
      return (
        <div className="flex items-center gap-2 text-sm text-blue-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Syncing...</span>
        </div>
      );
    }

    if (!isOnline) {
      return (
        <div className="flex items-center gap-2 text-sm text-yellow-500">
          <WifiOff className="w-4 h-4" />
          <span>Offline</span>
        </div>
      );
    }

    if (pendingSubmissions > 0) {
      return (
        <div className="flex items-center gap-2 text-sm text-orange-500">
          <AlertTriangle className="w-4 h-4" />
          <span>{pendingSubmissions} pending submission(s)</span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 text-sm text-green-500">
        <CheckCircle className="w-4 h-4" />
        <span>Synced</span>
      </div>
    );
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="bg-card/80 backdrop-blur-sm p-3 rounded-full shadow-lg border border-border/20 flex items-center gap-3">
        {isOnline ? (
          <div title="You are online" className="text-green-500">
            <Wifi className="w-5 h-5" />
          </div>
        ) : (
          <div title="You are offline" className="text-yellow-500">
            <WifiOff className="w-5 h-5" />
          </div>
        )}
        <div className="pr-2">
          {getStatusIndicator()}
        </div>
      </div>
    </div>
  );
}