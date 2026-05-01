import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {OrbitControls} from "@react-three/drei";
import { MOUSE, TOUCH, Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import Points from "../render/Points";
import Cuboids from "../render/Cuboids";
import type { CachedFrame } from "../services/FrameCache";

const FRAME_CENTER: [number, number, number] = [34.016, 60.83, 7.6145];
const KEYBOARD_MOVE_SPEED = 55;
const KEYBOARD_VERTICAL_SPEED = 45;
const KEYBOARD_PAN_SPEED = 45;
const KEYBOARD_ROTATE_SPEED = 1.4;
const WORLD_UP = new Vector3(0, 0, 1);

function KeyboardCameraControls({ controlsRef }: { controlsRef: RefObject<OrbitControlsImpl | null> }) {
    const pressedKeys = useRef(new Set<string>());
    const forward = useRef(new Vector3());
    const right = useRef(new Vector3());
    const viewUp = useRef(new Vector3());
    const movement = useRef(new Vector3());
    const panMovement = useRef(new Vector3());
    const orbitOffset = useRef(new Vector3());

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            const target = event.target;
            const isTyping =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement;

            if (isTyping) return;

            const key = event.key.toLowerCase();
            const isCameraKey =
                key === "w" ||
                key === "a" ||
                key === "s" ||
                key === "d" ||
                key === "q" ||
                key === "e" ||
                key === "arrowup" ||
                key === "arrowleft" ||
                key === "arrowdown" ||
                key === "arrowright" ||
                key === "shift";

            if (isCameraKey) {
                event.preventDefault();
                pressedKeys.current.add(key);
            }
        }

        function handleKeyUp(event: KeyboardEvent) {
            pressedKeys.current.delete(event.key.toLowerCase());
        }

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
        };
    }, []);

    useFrame(({ camera }, delta) => {
        const controls = controlsRef.current;
        if (!controls || pressedKeys.current.size === 0) return;

        camera.getWorldDirection(forward.current);
        forward.current.z = 0;

        movement.current.set(0, 0, 0);

        if (forward.current.lengthSq() >= 0.0001) {
            forward.current.normalize();
            right.current.set(forward.current.y, -forward.current.x, 0).normalize();

            if (pressedKeys.current.has("w")) movement.current.add(forward.current);
            if (pressedKeys.current.has("s")) movement.current.sub(forward.current);
            if (pressedKeys.current.has("d")) movement.current.add(right.current);
            if (pressedKeys.current.has("a")) movement.current.sub(right.current);
        }

        if (movement.current.lengthSq() > 0) {
            movement.current.normalize().multiplyScalar(KEYBOARD_MOVE_SPEED * delta);
        }

        if (pressedKeys.current.has("e")) movement.current.z += KEYBOARD_VERTICAL_SPEED * delta;
        if (pressedKeys.current.has("q")) movement.current.z -= KEYBOARD_VERTICAL_SPEED * delta;

        const isShiftPressed = pressedKeys.current.has("shift");
        const hasArrowKey =
            pressedKeys.current.has("arrowup") ||
            pressedKeys.current.has("arrowleft") ||
            pressedKeys.current.has("arrowdown") ||
            pressedKeys.current.has("arrowright");

        if (hasArrowKey && isShiftPressed) {
            panMovement.current.set(0, 0, 0);
            camera.getWorldDirection(forward.current);
            right.current.copy(forward.current).cross(WORLD_UP);

            if (right.current.lengthSq() >= 0.0001) {
                right.current.normalize();
                viewUp.current.copy(right.current).cross(forward.current).normalize();

                if (pressedKeys.current.has("arrowleft")) panMovement.current.sub(right.current);
                if (pressedKeys.current.has("arrowup")) panMovement.current.add(viewUp.current);
                if (pressedKeys.current.has("arrowdown")) panMovement.current.sub(viewUp.current);
                if (pressedKeys.current.has("arrowright")) panMovement.current.add(right.current);

                if (panMovement.current.lengthSq() > 0) {
                    panMovement.current.normalize().multiplyScalar(KEYBOARD_PAN_SPEED * delta);
                    movement.current.add(panMovement.current);
                }
            }
        }

        if (movement.current.lengthSq() > 0) {
            camera.position.add(movement.current);
            controls.target.add(movement.current);
        }

        if (hasArrowKey && !isShiftPressed) {
            orbitOffset.current.copy(camera.position).sub(controls.target);

            if (pressedKeys.current.has("arrowleft")) {
                orbitOffset.current.applyAxisAngle(WORLD_UP, KEYBOARD_ROTATE_SPEED * delta);
            }
            if (pressedKeys.current.has("arrowright")) {
                orbitOffset.current.applyAxisAngle(WORLD_UP, -KEYBOARD_ROTATE_SPEED * delta);
            }

            camera.getWorldDirection(forward.current);
            right.current.copy(forward.current).cross(WORLD_UP);

            if (right.current.lengthSq() >= 0.0001) {
                right.current.normalize();

                if (pressedKeys.current.has("arrowup")) {
                    orbitOffset.current.applyAxisAngle(right.current, KEYBOARD_ROTATE_SPEED * delta);
                }
                if (pressedKeys.current.has("arrowdown")) {
                    orbitOffset.current.applyAxisAngle(right.current, -KEYBOARD_ROTATE_SPEED * delta);
                }
            }

            camera.position.copy(controls.target).add(orbitOffset.current);
        }

        if (movement.current.lengthSq() === 0 && !hasArrowKey) return;

        controls.update();
    });

    return null;
}

export default function SceneCanvas({ frame }: { frame: CachedFrame | null }) {
    const controlsRef = useRef<OrbitControlsImpl | null>(null);

    return (
        <Canvas
            style={{ width: "100%", height: "100%" }}
            camera={{
                position: [FRAME_CENTER[0], FRAME_CENTER[1] - 260, FRAME_CENTER[2] + 130],
                fov: 60,
                near: 0.1,
                far: 1000,
            }}
            gl={{ antialias: true }}
        >
            <color attach="background" args={["#ffffff"]} />
            <ambientLight />

            <Points frame={frame} />
            <Cuboids frame={frame} />
            <KeyboardCameraControls controlsRef={controlsRef} />

            <OrbitControls
                ref={controlsRef}
                target={FRAME_CENTER}
                enableRotate
                enablePan
                enableZoom
                enableDamping
                dampingFactor={0.08}
                rotateSpeed={0.6}
                panSpeed={0.8}
                zoomSpeed={1}
                minDistance={10}
                maxDistance={700}
                mouseButtons={{
                    LEFT: MOUSE.ROTATE,
                    MIDDLE: MOUSE.DOLLY,
                    RIGHT: MOUSE.PAN,
                }}
                touches={{
                    ONE: TOUCH.ROTATE,
                    TWO: TOUCH.DOLLY_PAN,
                }}
            />
        </Canvas>
    );
}
