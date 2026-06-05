import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useEffect, useRef } from 'react';
import type { MonitorEvent, AlertEvent } from '../types';

/**
 * 调用 Rust 后端命令
 * 直接封装 Tauri invoke，保留泛型支持
 */
export async function invokeCmd<T = any>(cmd: string, args?: Record<string, any>): Promise<T> {
  return invoke<T>(cmd, args);
}

/**
 * 监听后端事件的 hook
 */
export function useMonitorEvent(onUpdate: (event: MonitorEvent) => void) {
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;

  useEffect(() => {
    const unlisten = listen<MonitorEvent>('monitor-update', (event) => {
      callbackRef.current(event.payload);
    });
    return () => {
      unlisten.then(fn => fn());
    };
  }, []);
}

export function useAlertEvent(onAlert: (event: AlertEvent) => void) {
  const callbackRef = useRef(onAlert);
  callbackRef.current = onAlert;

  useEffect(() => {
    const unlisten = listen<AlertEvent>('alert', (event) => {
      callbackRef.current(event.payload);
    });
    return () => {
      unlisten.then(fn => fn());
    };
  }, []);
}
