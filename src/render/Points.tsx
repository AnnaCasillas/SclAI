import { useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";
import type { CachedFrame } from "../services/FrameCache";

export default function Points({ frame }: { frame: CachedFrame | null }) {
    const geometry = useMemo(() => {
        if (!frame) return null;

        const nextGeometry = new BufferGeometry();
        nextGeometry.setAttribute("position", new BufferAttribute(frame.buffers.pointPositions, 3));
        nextGeometry.setAttribute("color", new BufferAttribute(frame.buffers.pointColors, 3));
        nextGeometry.computeBoundingSphere();

        return nextGeometry;
    }, [frame]);

    if (!geometry) return null;

    return (
        <points geometry={geometry} frustumCulled={false}>
            <pointsMaterial
                vertexColors
                size={2}
                sizeAttenuation={false}
                transparent
                opacity={0.95}
            />
        </points>
    );
}
