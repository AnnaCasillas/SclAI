# PandaSet Challenge Viewer

Interactive 3D viewer for the PandaSet challenge frames. The app renders LiDAR points, annotated cuboids, frame navigation, camera controls, and a memory-aware frame cache.

## Features

- Renders point clouds in 3D using each point's original XYZ coordinates.
- Colors points by height using a blue-to-green-to-yellow-to-red gradient.
- Renders cuboids from annotation position, yaw rotation, and dimensions.
- Uses semi-transparent cuboid faces with solid, visible edges.
- Shows cuboid details on hover.
- Provides orbit, pan, zoom, WASD/QE, and arrow-key camera controls.
- Includes a 50-frame timeline with scrubber, previous/next buttons, progress, and frame status.
- Keeps a sliding cache window of frames in memory for smoother seeking.
- Tracks exact typed-array buffer memory usage against a configurable cache budget.

## Setup

Install dependencies:

```bash
npm install
```

Run the local dev server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Run lint checks:

```bash
npm run lint
```

## Camera Controls

- Left mouse drag: rotate
- Right mouse drag: pan
- Mouse wheel / middle drag: zoom
- `W` / `S`: move forward/backward parallel to the ground plane
- `A` / `D`: move left/right parallel to the ground plane
- `Q` / `E`: move down/up along the vertical axis
- Arrow keys: rotate the camera view
- `Shift` + arrow keys: pan the camera view

## Timeline

The viewer supports 50 frames from the provided bucket, indexed from `0` to `49`.

Use the timeline scrubber to jump between frames, or use the `Prev` and `Next` buttons for adjacent frames. The timeline also displays the current frame status, cache usage, active cache window, and included cached frames.

## Frame Cache

`FrameCache` owns frame loading, typed-array buffer creation, cache entries, eviction, and metrics.

Each cache entry tracks:

- `status`
- `byteSize`
- `lastAccess`
- point position/color buffers
- cuboid position/rotation/dimension buffers

By default, the cache keeps the previous, current, and next timeline frames in memory.

Configure cache size with a query parameter:

```text
http://localhost:5173/?MAX_FRAME_CACHE_MB=64
```

Default cache limit is `512MB`.

You can also set:

```bash
VITE_MAX_FRAME_CACHE_MB=64
VITE_FRAME_CACHE_WINDOW_RADIUS=1
```

The cache evicts old loaded frames when adding a new frame would exceed the hard memory cap. The UI and console surface a soft warning as usage approaches the configured budget.

## Data Source

Frames are loaded from:

```text
https://static.scale.com/uploads/pandaset-challenge/frame_XX.json
```

where `XX` is a zero-padded frame index, such as `00`, `01`, or `49`.
