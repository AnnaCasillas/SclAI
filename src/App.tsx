import { useState } from "react";
import SceneCanvas from "./components/SceneCanvas";
import Timeline from "./components/Timeline";
import { useFrameCache } from "./hooks/useFrameCache";

const FRAME_COUNT = 50;

function App() {
  const [frameId, setFrameId] = useState(0);
  const { entry, frame, metrics } = useFrameCache(frameId, FRAME_COUNT);

  return (
      <div style={{ width: "100vw", height: "100vh", overflow: "hidden", margin: 0 }}>
        <SceneCanvas frame={frame} />
        <Timeline
            frameId={frameId}
            frameCount={FRAME_COUNT}
            frameStatus={entry?.status ?? "loading"}
            cacheMetrics={metrics}
            onFrameChange={setFrameId}
        />
      </div>
  );
}

export default App;
