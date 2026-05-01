import type { Frame } from "../types/Frame";

export type CacheEntryStatus = "loading" | "loaded" | "error";

export type FrameBuffers = {
    pointPositions: Float32Array;
    pointColors: Float32Array;
    cuboidPositions: Float32Array;
    cuboidRotations: Float32Array;
    cuboidDimensions: Float32Array;
};

export type CachedFrame = {
    frame: Frame;
    buffers: FrameBuffers;
};

export type FrameCacheEntry = {
    frameId: number;
    status: CacheEntryStatus;
    byteSize: number;
    lastAccess: number;
    data?: CachedFrame;
    error?: string;
};

export type FrameCacheMetrics = {
    currentUsageBytes: number;
    currentUsageMb: number;
    limitMb: number;
    limitBytes: number;
    warningThresholdMb: number;
    isNearLimit: boolean;
    windowFrameIds: number[];
    entries: Array<{
        frameId: number;
        status: CacheEntryStatus;
        byteSize: number;
        byteSizeMb: number;
        lastAccess: number;
        points: number;
        cuboids: number;
        error?: string;
    }>;
};

type LoadingEntry = FrameCacheEntry & {
    loadPromise?: Promise<void>;
};

const DEFAULT_MAX_FRAME_CACHE_MB = 512;
const WARNING_THRESHOLD = 0.8;

function frameUrl(frameId: number) {
    const paddedFrameId = String(frameId).padStart(2, "0");
    return `https://static.scale.com/uploads/pandaset-challenge/frame_${paddedFrameId}.json`;
}

function readLimitMb() {
    const queryLimit = new URLSearchParams(window.location.search).get("MAX_FRAME_CACHE_MB");
    const envLimit = import.meta.env.VITE_MAX_FRAME_CACHE_MB;
    const parsedLimit = Number(queryLimit ?? envLimit ?? DEFAULT_MAX_FRAME_CACHE_MB);

    return Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : DEFAULT_MAX_FRAME_CACHE_MB;
}

function heightColor(normalizedHeight: number): [number, number, number] {
    if (normalizedHeight < 0.33) {
        const t = normalizedHeight / 0.33;
        return [0.145 + (0.133 - 0.145) * t, 0.388 + (0.773 - 0.388) * t, 0.922 + (0.369 - 0.922) * t];
    }

    if (normalizedHeight < 0.66) {
        const t = (normalizedHeight - 0.33) / 0.33;
        return [0.133 + (0.98 - 0.133) * t, 0.773 + (0.8 - 0.773) * t, 0.369 + (0.082 - 0.369) * t];
    }

    const t = (normalizedHeight - 0.66) / 0.34;
    return [0.98 + (0.937 - 0.98) * t, 0.8 + (0.267 - 0.8) * t, 0.082 + (0.267 - 0.082) * t];
}

function byteSizeOfBuffers(buffers: FrameBuffers) {
    return (
        buffers.pointPositions.byteLength +
        buffers.pointColors.byteLength +
        buffers.cuboidPositions.byteLength +
        buffers.cuboidRotations.byteLength +
        buffers.cuboidDimensions.byteLength
    );
}

function buildBuffers(frame: Frame): FrameBuffers {
    const pointPositions = new Float32Array(frame.points.length * 3);
    const pointColors = new Float32Array(frame.points.length * 3);
    const cuboids = frame.cuboids ?? [];
    const cuboidPositions = new Float32Array(cuboids.length * 3);
    const cuboidRotations = new Float32Array(cuboids.length * 3);
    const cuboidDimensions = new Float32Array(cuboids.length * 3);
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < frame.points.length; i++) {
        const point = frame.points[i];
        minZ = Math.min(minZ, point[2]);
        maxZ = Math.max(maxZ, point[2]);

        pointPositions[i * 3] = point[0];
        pointPositions[i * 3 + 1] = point[1];
        pointPositions[i * 3 + 2] = point[2];
    }

    const zRange = maxZ - minZ || 1;

    for (let i = 0; i < frame.points.length; i++) {
        const normalizedHeight = (frame.points[i][2] - minZ) / zRange;
        const color = heightColor(normalizedHeight);

        pointColors[i * 3] = color[0];
        pointColors[i * 3 + 1] = color[1];
        pointColors[i * 3 + 2] = color[2];
    }

    for (let i = 0; i < cuboids.length; i++) {
        const cuboid = cuboids[i];

        cuboidPositions[i * 3] = cuboid["position.x"];
        cuboidPositions[i * 3 + 1] = cuboid["position.y"];
        cuboidPositions[i * 3 + 2] = cuboid["position.z"];

        cuboidRotations[i * 3] = 0;
        cuboidRotations[i * 3 + 1] = 0;
        cuboidRotations[i * 3 + 2] = cuboid.yaw;

        cuboidDimensions[i * 3] = cuboid["dimensions.x"];
        cuboidDimensions[i * 3 + 1] = cuboid["dimensions.y"];
        cuboidDimensions[i * 3 + 2] = cuboid["dimensions.z"];
    }

    return {
        pointPositions,
        pointColors,
        cuboidPositions,
        cuboidRotations,
        cuboidDimensions,
    };
}

function frameInfo(entry: LoadingEntry) {
    return {
        frameId: entry.frameId,
        status: entry.status,
        byteSize: entry.byteSize,
        byteSizeMb: entry.byteSize / (1024 * 1024),
        lastAccess: entry.lastAccess,
        points: entry.data?.frame.points.length ?? 0,
        cuboids: entry.data?.frame.cuboids?.length ?? 0,
        error: entry.error,
    };
}

export class FrameCache {
    private entries = new Map<number, LoadingEntry>();
    private listeners = new Set<() => void>();
    private currentUsageBytes = 0;
    private windowFrameIds = new Set<number>();
    readonly limitMb: number;
    readonly limitBytes: number;

    constructor(limitMb = readLimitMb()) {
        this.limitMb = limitMb;
        this.limitBytes = limitMb * 1024 * 1024;
        console.info(
            `[FrameCache] MAX_FRAME_CACHE_MB=${this.limitMb}. Use ?MAX_FRAME_CACHE_MB=<mb> or VITE_MAX_FRAME_CACHE_MB to emulate constrained hardware.`,
        );
    }

    subscribe(listener: () => void) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    getMetrics(): FrameCacheMetrics {
        const currentUsageMb = this.currentUsageBytes / (1024 * 1024);

        return {
            currentUsageBytes: this.currentUsageBytes,
            currentUsageMb,
            limitMb: this.limitMb,
            limitBytes: this.limitBytes,
            warningThresholdMb: this.limitMb * WARNING_THRESHOLD,
            isNearLimit: currentUsageMb >= this.limitMb * WARNING_THRESHOLD,
            windowFrameIds: [...this.windowFrameIds].sort((a, b) => a - b),
            entries: [...this.entries.values()].map(frameInfo).sort((a, b) => a.frameId - b.frameId),
        };
    }

    getFrame(frameId: number) {
        const entry = this.entries.get(frameId);

        if (!entry) return null;

        return entry;
    }

    async loadFrame(frameId: number) {
        const existing = this.entries.get(frameId);

        if (existing) {
            existing.lastAccess = Date.now();
            this.emit();
            await existing.loadPromise;
            return this.entries.get(frameId) ?? null;
        }

        const entry: LoadingEntry = {
            frameId,
            status: "loading",
            byteSize: 0,
            lastAccess: Date.now(),
        };

        this.entries.set(frameId, entry);
        this.emit();

        entry.loadPromise = this.fetchAndStoreFrame(frameId, entry);
        await entry.loadPromise;

        return this.entries.get(frameId) ?? null;
    }

    setTimelineWindow(centerFrameId: number, frameCount: number, radius = 1) {
        this.windowFrameIds = new Set<number>();

        for (let frameId = centerFrameId - radius; frameId <= centerFrameId + radius; frameId++) {
            if (frameId >= 0 && frameId < frameCount) {
                this.windowFrameIds.add(frameId);
            }
        }

        this.evictOutsideWindow();
        this.emit();

        for (const frameId of this.windowFrameIds) {
            void this.loadFrame(frameId);
        }
    }

    private async fetchAndStoreFrame(frameId: number, entry: LoadingEntry) {
        try {
            const res = await fetch(frameUrl(frameId));

            if (!res.ok) {
                throw new Error(`Failed to load frame ${frameId}: ${res.status} ${res.statusText}`);
            }

            const frame = (await res.json()) as Frame;
            const buffers = buildBuffers(frame);
            const byteSize = byteSizeOfBuffers(buffers);

            if (byteSize > this.limitBytes) {
                throw new Error(
                    `Frame ${frameId} requires ${(byteSize / (1024 * 1024)).toFixed(2)}MB, above cache limit ${this.limitMb.toFixed(2)}MB.`,
                );
            }

            this.evictIfNeeded(byteSize, frameId);

            entry.status = "loaded";
            entry.byteSize = byteSize;
            entry.lastAccess = Date.now();
            entry.data = { frame, buffers };
            entry.error = undefined;
            this.currentUsageBytes += byteSize;
            if (!this.windowFrameIds.has(frameId)) {
                this.evict(frameId);
            }
            this.warnIfNearLimit();
        } catch (error) {
            entry.status = "error";
            entry.byteSize = 0;
            entry.lastAccess = Date.now();
            entry.error = error instanceof Error ? error.message : "Unknown frame load error";
        } finally {
            entry.loadPromise = undefined;
            this.emit();
        }
    }

    private evictOutsideWindow() {
        for (const [frameId, entry] of this.entries) {
            if (!this.windowFrameIds.has(frameId) && entry.status !== "loading") {
                this.evict(frameId);
            }
        }
    }

    private evictIfNeeded(newSize: number, incomingFrameId: number) {
        while (this.currentUsageBytes + newSize > this.limitBytes) {
            const evictable = [...this.entries.values()]
                .filter((entry) => entry.frameId !== incomingFrameId && entry.status !== "loading")
                .sort((a, b) => a.lastAccess - b.lastAccess)[0];

            if (!evictable) break;
            this.evict(evictable.frameId);
        }
    }

    private evict(frameId: number) {
        const entry = this.entries.get(frameId);
        if (!entry) return;

        this.currentUsageBytes -= entry.byteSize;
        this.entries.delete(frameId);
    }

    private warnIfNearLimit() {
        const metrics = this.getMetrics();

        if (metrics.isNearLimit) {
            console.warn(
                `[FrameCache] Cache usage ${metrics.currentUsageMb.toFixed(2)}MB is near limit ${metrics.limitMb.toFixed(2)}MB.`,
            );
        }
    }

    private emit() {
        for (const listener of this.listeners) {
            listener();
        }
    }
}

export const frameCache = new FrameCache();
