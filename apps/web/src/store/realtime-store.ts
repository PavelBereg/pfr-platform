"use client";

import { create } from "zustand";

export type RealtimeConnectionState = "disconnected" | "connecting" | "connected";

export type RealtimeEventMessage = {
  type:
    | "session.ready"
    | "notification.created"
    | "notification.read"
    | "notification.read-all"
    | "report.updated"
    | "report.insight.updated";
  payload: Record<string, unknown>;
  createdAt: string;
};

type RealtimeState = {
  connectionState: RealtimeConnectionState;
  notificationsRevision: number;
  reportsRevision: number;
  analyticsRevision: number;
  lastEventType: RealtimeEventMessage["type"] | null;
  setConnectionState: (connectionState: RealtimeConnectionState) => void;
  ingestEvent: (event: RealtimeEventMessage) => void;
};

export const useRealtimeStore = create<RealtimeState>()((set) => ({
  connectionState: "disconnected",
  notificationsRevision: 0,
  reportsRevision: 0,
  analyticsRevision: 0,
  lastEventType: null,
  setConnectionState: (connectionState) => set({ connectionState }),
  ingestEvent: (event) =>
    set((state) => {
      const nextState: Partial<RealtimeState> = {
        lastEventType: event.type
      };

      if (event.type.startsWith("notification.")) {
        nextState.notificationsRevision = state.notificationsRevision + 1;
      }

      if (event.type.startsWith("report.")) {
        nextState.reportsRevision = state.reportsRevision + 1;
        nextState.analyticsRevision = state.analyticsRevision + 1;
      }

      return nextState;
    })
}));
