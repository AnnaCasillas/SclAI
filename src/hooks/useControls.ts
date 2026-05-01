import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

export function useControls() {
    const { camera } = useThree();

    useEffect(() => {
        function handleKey(e: KeyboardEvent) {
            const speed = 1;

            switch (e.key.toLowerCase()) {
                case "w":
                    camera.position.z -= speed;
                    break;
                case "s":
                    camera.position.z += speed;
                    break;
                case "a":
                    camera.position.x -= speed;
                    break;
                case "d":
                    camera.position.x += speed;
                    break;
                case "q":
                    camera.position.y += speed;
                    break;
                case "e":
                    camera.position.y -= speed;
                    break;
                case "arrowup":
                    camera.rotation.x -= 0.05;
                    break;
                case "arrowdown":
                    camera.rotation.x += 0.05;
                    break;
                case "arrowleft":
                    camera.rotation.y -= 0.05;
                    break;
                case "arrowright":
                    camera.rotation.y += 0.05;
                    break;
            }
        }

        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [camera]);
}