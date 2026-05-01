import { useCallback, useEffect } from "react";
import type { CacheEntryStatus, FrameCacheMetrics } from "../services/FrameCache";

type TimelineProps = {
    frameId: number;
    frameCount: number;
    frameStatus: CacheEntryStatus;
    cacheMetrics: FrameCacheMetrics;
    onFrameChange: (frameId: number) => void;
};

function clampFrame(frameId: number, frameCount: number) {
    return Math.min(frameCount - 1, Math.max(0, frameId));
}

function formatMb(value: number) {
    return `${value.toFixed(2)}MB`;
}

export default function Timeline({ frameId, frameCount, frameStatus, cacheMetrics, onFrameChange }: TimelineProps) {
    const progress = frameCount > 1 ? (frameId / (frameCount - 1)) * 100 : 0;
    const includedFrames = cacheMetrics.entries.length
        ? cacheMetrics.entries.map((entry) => `${entry.frameId}:${entry.status}`).join(", ")
        : "none";

    const setAdjacentFrame = useCallback((offset: number) => {
        onFrameChange(clampFrame(frameId + offset, frameCount));
    }, [frameCount, frameId, onFrameChange]);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            const target = event.target;
            const isTyping =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement;

            if (isTyping && target.type !== "range") return;

            if (event.key === "Home") {
                event.preventDefault();
                onFrameChange(0);
            }

            if (event.key === "End") {
                event.preventDefault();
                onFrameChange(frameCount - 1);
            }
        }

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [frameCount, onFrameChange]);

    return (
        <div
            style={{
                position: "absolute",
                left: "50%",
                bottom: 24,
                width: "min(720px, calc(100vw - 32px))",
                padding: "12px 14px",
                border: "1px solid rgba(15, 23, 42, 0.16)",
                borderRadius: 8,
                background: "rgba(255, 255, 255, 0.94)",
                boxShadow: "0 14px 36px rgba(15, 23, 42, 0.16)",
                color: "#111827",
                fontFamily: "system-ui, sans-serif",
                transform: "translateX(-50%)",
            }}
        >
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    marginBottom: 8,
                    fontSize: 13,
                    fontWeight: 700,
                }}
            >
                <span>Frame {frameId + 1} / {frameCount}</span>
                <span style={{ color: "#475569", fontWeight: 500 }}>
                    {frameStatus} · {Math.round(progress)}%
                </span>
            </div>
            <div
                style={{
                    height: 6,
                    marginBottom: 10,
                    overflow: "hidden",
                    borderRadius: 999,
                    background: "#e2e8f0",
                }}
            >
                <div
                    style={{
                        width: `${progress}%`,
                        height: "100%",
                        background: "#2563eb",
                    }}
                />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                    type="button"
                    onClick={() => setAdjacentFrame(-1)}
                    disabled={frameId === 0}
                    aria-label="Previous frame"
                    style={{
                        width: 54,
                        height: 36,
                        border: "1px solid rgba(15, 23, 42, 0.18)",
                        borderRadius: 6,
                        background: frameId === 0 ? "#f1f5f9" : "#ffffff",
                        color: frameId === 0 ? "#94a3b8" : "#111827",
                        cursor: frameId === 0 ? "not-allowed" : "pointer",
                        fontSize: 13,
                    }}
                >
                    Prev
                </button>
                <input
                    type="range"
                    min={0}
                    max={frameCount - 1}
                    value={frameId}
                    onChange={(e) => onFrameChange(Number(e.target.value))}
                    aria-label="Frame timeline"
                    style={{
                        flex: 1,
                        accentColor: "#2563eb",
                        cursor: "pointer",
                    }}
                />
                <button
                    type="button"
                    onClick={() => setAdjacentFrame(1)}
                    disabled={frameId === frameCount - 1}
                    aria-label="Next frame"
                    style={{
                        width: 54,
                        height: 36,
                        border: "1px solid rgba(15, 23, 42, 0.18)",
                        borderRadius: 6,
                        background: frameId === frameCount - 1 ? "#f1f5f9" : "#ffffff",
                        color: frameId === frameCount - 1 ? "#94a3b8" : "#111827",
                        cursor: frameId === frameCount - 1 ? "not-allowed" : "pointer",
                        fontSize: 13,
                    }}
                >
                    Next
                </button>
            </div>
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginTop: 8,
                    color: "#64748b",
                    fontSize: 11,
                }}
            >
                <span>0</span>
                <span>Use buttons or scrub the slider</span>
                <span>{frameCount - 1}</span>
            </div>
            <div
                style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: "1px solid rgba(15, 23, 42, 0.1)",
                    color: cacheMetrics.isNearLimit ? "#b45309" : "#475569",
                    fontSize: 11,
                    lineHeight: 1.4,
                }}
            >
                Cache {formatMb(cacheMetrics.currentUsageMb)} / {formatMb(cacheMetrics.limitMb)}
                {" · "}
                Window [{cacheMetrics.windowFrameIds.join(", ")}]
                {" · "}
                Included {includedFrames}
                {cacheMetrics.isNearLimit && (
                    <span> · Approaching {formatMb(cacheMetrics.warningThresholdMb)} soft warning threshold</span>
                )}
            </div>
        </div>
    );
}
