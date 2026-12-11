import featureStyles from './preview/Preview.module.css';
import { cameraFit, applyCameraFit } from './preview/camera.js';
import React, {
  Component,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import {
  BufferGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  EdgesGeometry,
  SRGBColorSpace,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { colorIndex } from './engine/project.js';

function Controls({ panel, mode, fitToken }) {
  const { camera, gl, invalidate, size: viewport } = useThree();
  const controlsRef = useRef(null);
  const { width, height, depth } = panel ?? {};
  const { width: viewportWidth, height: viewportHeight } = viewport;
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controlsRef.current = controls;
    controls.enableDamping = false;
    controls.addEventListener('change', invalidate);
    controls.minDistance = 1;
    return () => {
      controls.removeEventListener('change', invalidate);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate]);
  useEffect(() => {
    const controls = controlsRef.current;
    if (width === undefined || !controls) return;
    const { center, direction, distance, far } = cameraFit({
      width,
      height,
      depth,
      viewportWidth,
      viewportHeight,
      fov: camera.fov,
      mode,
    });
    applyCameraFit(camera, { center, direction, distance, far });
    controls.target.copy(center);
    controls.update();
    invalidate();
  }, [camera, gl, invalidate, viewportWidth, viewportHeight, width, height, depth, mode, fitToken]);
  return null;
}
function Chunk({ panel, start, end, project, onSelect }) {
  const invalidate = useThree((s) => s.invalidate);
  const { palette } = project;
  const smooth = project.shape.family === 'flared' && !panel.simplified && panel.count <= 480;
  const geometry = useMemo(() => {
    const first = panel.tiles[start],
      last = panel.tiles[end - 1],
      g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(panel.positions.slice(first.start * 3, (last.start + last.count) * 3), 3),
    );
    if (smooth) toCreasedNormals(g, Math.PI / 3);
    else g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }, [panel, start, end, smooth]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => {
    let attribute = geometry.getAttribute('color');
    if (!attribute) {
      attribute = new BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
      geometry.setAttribute('color', attribute);
    }
    const colors = attribute.array,
      c = new Color();
    let vertex = 0;
    for (let i = start; i < end; i++) {
      const tile = panel.tiles[i];
      c.set(palette.colors[colorIndex({ palette }, tile)]);
      for (let j = 0; j < tile.count; j++) {
        colors[vertex++] = c.r;
        colors[vertex++] = c.g;
        colors[vertex++] = c.b;
      }
    }
    attribute.needsUpdate = true;
    invalidate();
  }, [geometry, palette, panel, start, end, invalidate]);
  const edges = useMemo(
    () => (project.view.edges ? new EdgesGeometry(geometry, 25) : null),
    [geometry, project.view.edges],
  );
  useEffect(() => () => edges?.dispose(), [edges]);
  return (
    <group>
      <mesh
        geometry={geometry}
        onClick={(event) => {
          event.stopPropagation();
          const globalVertex = panel.tiles[start].start + event.faceIndex * 3;
          const tile = panel.tiles
            .slice(start, end)
            .find((t) => globalVertex >= t.start && globalVertex < t.start + t.count);
          if (tile) onSelect(tile);
        }}
      >
        <meshStandardMaterial
          vertexColors
          wireframe={project.view.wireframe}
          roughness={0.78}
          metalness={0}
        />
      </mesh>
      {edges && (
        <lineSegments geometry={edges}>
          <lineBasicMaterial color="#544237" transparent opacity={0.25} />
        </lineSegments>
      )}
    </group>
  );
}
function Selection({ panel, selectedId }) {
  const tile = panel?.tiles.find((t) => t.id === selectedId);
  const geometry = useMemo(() => {
    if (!tile) return null;
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(panel.positions.slice(tile.start * 3, (tile.start + tile.count) * 3), 3),
    );
    const edges = new EdgesGeometry(g);
    g.dispose();
    return edges;
  }, [panel, tile]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return geometry ? (
    <lineSegments geometry={geometry} renderOrder={10}>
      <lineBasicMaterial color="#422d22" depthTest={false} />
    </lineSegments>
  ) : null;
}
function RearLabels({ panel }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas'),
      scale = Math.min(3, 3072 / Math.max(panel.width, panel.height));
    canvas.width = Math.ceil(panel.width * scale);
    canvas.height = Math.ceil(panel.height * scale);
    const ctx = canvas.getContext('2d'),
      size = Math.min(
        32,
        (panel.width / Math.max(...panel.tiles.map((t) => t.column + 1))) * 0.24 * scale,
      );
    if (size >= 3) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${size}px monospace`;
      ctx.lineJoin = 'round';
      for (const tile of panel.tiles) {
        const x = (panel.width / 2 - tile.center[0]) * scale,
          y = (panel.height / 2 - tile.center[1]) * scale;
        const text = `${String(tile.row + 1).padStart(3, '0')}${String(tile.column + 1).padStart(3, '0')}`;
        ctx.lineWidth = size * 0.22;
        ctx.strokeStyle = '#fff8';
        ctx.fillStyle = '#271913';
        ctx.strokeText(text, x, y + size * 0.7);
        ctx.fillText(text, x, y + size * 0.7);
        ctx.save();
        ctx.translate(x, y - size * 0.5);
        ctx.rotate((tile.assemblyAngle * Math.PI) / 180);
        ctx.fillText('↑', 0, 0);
        ctx.restore();
      }
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [panel]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, 0, -0.1]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[panel.width, panel.height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
export const Scene = forwardRef(function Scene(
  { project, panel, onSelect, selectedId, cameraMode, fitToken, onReady },
  ref,
) {
  const { gl, scene, camera, invalidate } = useThree();
  useImperativeHandle(
    ref,
    () => ({
      capture() {
        gl.render(scene, camera);
        gl.domElement.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob),
            a = document.createElement('a');
          a.href = url;
          a.download = 'puragami-study.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
      },
    }),
    [gl, scene, camera],
  );
  useEffect(() => {
    invalidate();
  }, [project.view.lightAngle, invalidate]);
  useEffect(() => {
    if (!panel) return;
    const frame = requestAnimationFrame(() => {
      gl.render(scene, camera);
      onReady?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [gl, scene, camera, panel, onReady]);
  const a = (project.view.lightAngle * Math.PI) / 180,
    d = panel ? Math.max(panel.width, panel.height) * 2 : 1000;
  const chunks = [];
  if (panel)
    for (let i = 0; i < panel.tiles.length; i += 256)
      chunks.push(
        <Chunk
          key={`${i}-${panel.count}`}
          panel={panel}
          start={i}
          end={Math.min(panel.tiles.length, i + 256)}
          project={project}
          onSelect={onSelect}
        />,
      );
  return (
    <>
      <color attach="background" args={[project.view.background]} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[Math.cos(a) * d, Math.sin(a) * d, d * 1.4]} intensity={2.5} />
      <directionalLight position={[-d, -d, d * 0.8]} intensity={0.35} />
      <directionalLight position={[0, 0, -d]} intensity={0.85} />
      {chunks}
      {panel?.count > 0 && cameraMode === 'back' && <RearLabels panel={panel} />}
      <Selection panel={panel} selectedId={selectedId} />
      <Controls panel={panel} mode={cameraMode} fitToken={fitToken} />
    </>
  );
});
export class SceneBoundary extends Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch() {
    this.props.onUnavailable?.();
  }
  render() {
    return this.state.error ? (
      <div className={featureStyles.graphicsFallback} role="alert">
        <strong>3D preview unavailable</strong>
        <p>
          Enable hardware acceleration or use a browser with WebGL2. You can still edit, save and
          export your design.
        </p>
      </div>
    ) : (
      this.props.children
    );
  }
}
const Viewport = forwardRef(function Viewport(props, ref) {
  const [contextLost, setContextLost] = useState(false),
    [recovery, setRecovery] = useState(0);
  return (
    <div className="viewport" data-testid="viewport">
      <SceneBoundary key={recovery} onUnavailable={props.onUnavailable}>
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ fov: 38, position: [800, -800, 1300], near: 0.1, far: 100000 }}
          gl={{ antialias: true, preserveDrawingBuffer: false }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            canvas.addEventListener(
              'webglcontextlost',
              (event) => {
                event.preventDefault();
                setContextLost(true);
                props.onUnavailable?.();
              },
              { once: true },
            );
          }}
          fallback={
            <div className={featureStyles.graphicsFallback}>
              WebGL2 is unavailable. Saving and exporting remain available.
            </div>
          }
        >
          <Scene {...props} ref={ref} />
        </Canvas>
      </SceneBoundary>
      {contextLost && (
        <div className={featureStyles.graphicsFallback} role="alert">
          <strong>Graphics context lost</strong>
          <p>Your project is preserved.</p>
          <button
            type="button"
            onClick={() => {
              setContextLost(false);
              setRecovery((n) => n + 1);
            }}
          >
            Restore preview
          </button>
        </div>
      )}
    </div>
  );
});
export default Viewport;
