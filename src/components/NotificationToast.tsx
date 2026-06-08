import React from 'react';

interface NotificationToastProps {
  notification: { message: string; type: 'success' | 'info' | 'error' } | null;
}

export default function NotificationToast({ notification }: NotificationToastProps) {
  if (!notification) return null;

  return (
    <div
      id="toast_node"
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4_5 py-3.5 rounded-xl shadow-xl border text-sm max-w-sm transition-all duration-350 animate-bounce ${
        notification.type === 'success'
          ? 'bg-emerald-900 border-emerald-600 text-emerald-100'
          : notification.type === 'error'
            ? 'bg-rose-900 border-rose-600 text-rose-100'
            : 'bg-slate-900 border-slate-600 text-slate-100'
      }`}
    >
      <div className="w-2.5 h-2.5 rounded-full bg-current animate-ping" />
      <span>{notification.message}</span>
    </div>
  );
}
