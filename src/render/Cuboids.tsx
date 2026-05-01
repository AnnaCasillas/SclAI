import { useEffect, useState } from "react";
import { Edges, Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import type { Cuboid as CuboidData } from "../types/Frame";
import type { CachedFrame } from "../services/FrameCache";

function formatMeters(value: number) {
    return `${value.toFixed(2)}m`;
}

function CuboidTooltip({ cuboid }: { cuboid: CuboidData }) {
    return (
        <Html center distanceFactor={18} position={[0, 0, cuboid["dimensions.z"] * 0.75]}>
            <div
                style={{
                    minWidth: 180,
                    padding: "8px 10px",
                    border: "1px solid rgba(15, 23, 42, 0.18)",
                    borderRadius: 6,
                    background: "rgba(255, 255, 255, 0.94)",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.16)",
                    color: "#111827",
                    fontFamily: "system-ui, sans-serif",
                    fontSize: 12,
                    lineHeight: 1.35,
                    pointerEvents: "none",
                    textAlign: "left",
                    whiteSpace: "nowrap",
                }}
            >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{cuboid.label}</div>
                <div>Position: {formatMeters(cuboid["position.x"])}, {formatMeters(cuboid["position.y"])}, {formatMeters(cuboid["position.z"])}</div>
                <div>Dimensions: {formatMeters(cuboid["dimensions.x"])} x {formatMeters(cuboid["dimensions.y"])} x {formatMeters(cuboid["dimensions.z"])}</div>
                <div>Yaw: {cuboid.yaw.toFixed(2)} rad</div>
                <div>Status: {cuboid.stationary ? "Stationary" : "Moving"}</div>
            </div>
        </Html>
    );
}

function Cuboids({ frame }: { frame: CachedFrame | null }) {
    const [hoveredUuid, setHoveredUuid] = useState<string | null>(null);

    useEffect(() => {
        document.body.style.cursor = hoveredUuid ? "pointer" : "";

        return () => {
            document.body.style.cursor = "";
        };
    }, [hoveredUuid]);

    if (!frame || !frame.frame.cuboids) return null;

    function handlePointerOver(event: ThreeEvent<PointerEvent>, uuid: string) {
        event.stopPropagation();
        setHoveredUuid(uuid);
    }

    function handlePointerOut(event: ThreeEvent<PointerEvent>) {
        event.stopPropagation();
        setHoveredUuid(null);
    }

    return (
        <>
            {frame.frame.cuboids.map((c, i) => (
                <group
                    key={c.uuid ?? i}
                    position={[
                        frame.buffers.cuboidPositions[i * 3],
                        frame.buffers.cuboidPositions[i * 3 + 1],
                        frame.buffers.cuboidPositions[i * 3 + 2],
                    ]}
                    rotation={[
                        frame.buffers.cuboidRotations[i * 3],
                        frame.buffers.cuboidRotations[i * 3 + 1],
                        frame.buffers.cuboidRotations[i * 3 + 2],
                    ]}
                >
                    <mesh
                        onPointerOver={(event) => handlePointerOver(event, c.uuid)}
                        onPointerOut={handlePointerOut}
                    >
                        <boxGeometry
                            args={[
                                frame.buffers.cuboidDimensions[i * 3],
                                frame.buffers.cuboidDimensions[i * 3 + 1],
                                frame.buffers.cuboidDimensions[i * 3 + 2],
                            ]}
                        />
                        <meshStandardMaterial
                            color={hoveredUuid === c.uuid ? "#f97316" : "#ef4444"}
                            transparent
                            opacity={hoveredUuid === c.uuid ? 0.36 : 0.22}
                            depthWrite={false}
                        />
                        <Edges
                            color={hoveredUuid === c.uuid ? "#111827" : "#7f1d1d"}
                            lineWidth={1.5}
                            renderOrder={2}
                        />
                    </mesh>
                    {hoveredUuid === c.uuid && <CuboidTooltip cuboid={c} />}
                </group>
            ))}
        </>
    );
}

export default Cuboids
