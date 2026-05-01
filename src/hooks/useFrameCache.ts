import { useEffect, useState } from "react";
import { frameCache } from "../services/FrameCache";
import type { FrameCacheMetrics } from "../services/FrameCache";

const FRAME_WINDOW_RADIUS = Number(import.meta.env.VITE_FRAME_CACHE_WINDOW_RADIUS ?? 1);

export function useFrameCache(frameId: number, frameCount: number) {
    const [metrics, setMetrics] = useState(() => frameCache.getMetrics());
    const entry = frameCache.getFrame(frameId);

    useEffect(() => frameCache.subscribe(() => setMetrics(frameCache.getMetrics())), []);

    useEffect(() => {
        const radius = Number.isFinite(FRAME_WINDOW_RADIUS) && FRAME_WINDOW_RADIUS >= 0 ? FRAME_WINDOW_RADIUS : 1;
        frameCache.setTimelineWindow(frameId, frameCount, radius);
    }, [frameCount, frameId]);

    return {
        entry,
        frame: entry?.data ?? null,
        metrics,
    };
}

export function useFrameCacheMetrics(): FrameCacheMetrics {
    const [metrics, setMetrics] = useState(() => frameCache.getMetrics());

    useEffect(() => frameCache.subscribe(() => setMetrics(frameCache.getMetrics())), []);

    return metrics;
}
