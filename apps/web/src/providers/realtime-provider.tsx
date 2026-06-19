"use client";

import { useEffect } from "react";
import { toast } from "sonner";

import { getRealtimeUrl } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { type RealtimeEventMessage, useRealtimeStore } from "@/store/realtime-store";

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const hydrated = useAuthStore((state) => state.hydrated);
  const setConnectionState = useRealtimeStore((state) => state.setConnectionState);
  const ingestEvent = useRealtimeStore((state) => state.ingestEvent);

  useEffect(() => {
    if (!hydrated || !accessToken || !user) {
      setConnectionState("disconnected");
      return;
    }

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let manuallyClosed = false;

    const connect = () => {
      setConnectionState("connecting");
      socket = new WebSocket(getRealtimeUrl(accessToken));

      socket.addEventListener("open", () => {
        setConnectionState("connected");
      });

      socket.addEventListener("message", (event) => {
        try {
          const payload = JSON.parse(event.data) as RealtimeEventMessage;
          ingestEvent(payload);

          if (payload.type === "notification.created" && typeof payload.payload.title === "string") {
            toast.message(payload.payload.title, {
              description:
                typeof payload.payload.message === "string" ? payload.payload.message : undefined
            });
          }

          if (payload.type === "report.insight.updated") {
            toast.success("AI-анализ карточки отчета обновлен");
          }
        } catch {
          // ignore malformed realtime payloads
        }
      });

      socket.addEventListener("close", () => {
        setConnectionState("disconnected");

        if (!manuallyClosed) {
          reconnectTimer = window.setTimeout(connect, 1600);
        }
      });

      socket.addEventListener("error", () => {
        socket?.close();
      });
    };

    connect();

    return () => {
      manuallyClosed = true;

      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
      }

      socket?.close();
    };
  }, [accessToken, hydrated, ingestEvent, setConnectionState, user]);

  return children;
}
