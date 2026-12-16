import { Line, OrbitControls, Stars } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { resolveImageUrl } from '../../utils/formatters';
import {
  PILGRIMAGE_ROUTES,
  createGreatCircleArcPoints,
  createSacredEarthTexture,
  latLngToVector3,
} from '../../utils/globeMath';

const GLOBE_RADIUS = 1.95;

function CameraFlyController({ targetTemple, controlsRef, onFlyEnd }) {
  const { camera, invalidate } = useThree();
  const targetVecRef = useRef(null);

  useEffect(() => {
    if (!targetTemple?.location) return;
    const { latitude, longitude } = targetTemple.location;
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return;

    const dist = THREE.MathUtils.clamp(camera.position.length(), 3.2, 5.2);
    targetVecRef.current = latLngToVector3(latitude, longitude, dist);
    invalidate();
  }, [targetTemple, camera, invalidate]);

  useFrame((_, delta) => {
    if (!targetVecRef.current || !controlsRef.current) return;
    const step = 1 - Math.exp(-Math.min(delta, 0.05) * 4.5);
    const dist = camera.position.length();
    const targetDir = targetVecRef.current.clone().normalize();
    const curDir = camera.position.clone().normalize().lerp(targetDir, step).normalize();

    camera.position.copy(curDir.multiplyScalar(dist));
    camera.lookAt(0, 0, 0);
    controlsRef.current.update();
    invalidate();

    if (curDir.angleTo(targetDir) < 0.02) {
      targetVecRef.current = null;
      onFlyEnd?.();
    }
  });

  return null;
}

function RouteArc({ arcPoints, color }) {
  const vectors = useMemo(() => arcPoints.map((p) => [p.x, p.y, p.z]), [arcPoints]);
  if (vectors.length < 2) return null;
  return <Line points={vectors} color={color} lineWidth={2.4} transparent opacity={0.9} />;
}

function AnimatedRouteBeacon({ segments }) {
  const meshRef = useRef(null);
  const pathPoints = useMemo(() => segments.flatMap((s) => s.points), [segments]);

  useFrame((state) => {
    if (!meshRef.current || pathPoints.length < 2) return;
    const t = (state.clock.elapsedTime * 0.12) % 1;
    const rawIdx = t * (pathPoints.length - 1);
    const i0 = Math.floor(rawIdx);
    const i1 = Math.min(i0 + 1, pathPoints.length - 1);
    meshRef.current.position.lerpVectors(pathPoints[i0], pathPoints[i1], rawIdx - i0);
  });

  if (pathPoints.length < 2) return null;
  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.055, 16, 16]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  );
}

function MapBeacon({ temple, inActiveRoute, isSelected, onHover, onSelect }) {
  const pos = useMemo(
    () => latLngToVector3(temple.location.latitude, temple.location.longitude, GLOBE_RADIUS + 0.045),
    [temple.location.latitude, temple.location.longitude]
  );

  const isBookable = Boolean(temple.darshanAvailability);
  const color = isSelected
    ? '#ffffff'
    : inActiveRoute
      ? '#38bdf8'
      : isBookable
        ? '#ffd670'
        : '#fb923c';
  const radius = isSelected ? 0.058 : inActiveRoute ? 0.05 : 0.036;

  return (
    <group position={pos}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect(temple);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(temple);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[radius, 14, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={isSelected ? '#f59e0b' : inActiveRoute ? '#0284c7' : isBookable ? '#d97706' : '#9a3412'}
          emissiveIntensity={isSelected || inActiveRoute ? 1.2 : 0.55}
        />
      </mesh>
    </group>
  );
}

function PilgrimageGlobeScene({
  temples,
  activeRouteStops,
  routeColor,
  selectedTemple,
  onHoverTemple,
  onSelectTemple,
  autoRotate,
  controlsRef,
  onFlyEnd,
}) {
  const earthTexture = useMemo(() => createSacredEarthTexture(), []);

  useEffect(() => {
    return () => earthTexture.dispose();
  }, [earthTexture]);

  const routeSegments = useMemo(() => {
    const segments = [];
    for (let i = 0; i < activeRouteStops.length - 1; i += 1) {
      const a = activeRouteStops[i];
      const b = activeRouteStops[i + 1];
      if (!a || !b) continue;
      segments.push({
        key: `${a._id}-${b._id}`,
        points: createGreatCircleArcPoints(
          a.location.latitude,
          a.location.longitude,
          b.location.latitude,
          b.location.longitude,
          GLOBE_RADIUS + 0.02,
          36
        ),
      });
    }
    return segments;
  }, [activeRouteStops]);

  const routeIdSet = useMemo(
    () => new Set(activeRouteStops.map((s) => s._id)),
    [activeRouteStops]
  );

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[5, 4, 5]} intensity={1.45} color="#fff7e6" />
      <Stars radius={38} depth={25} count={400} factor={2.2} saturation={0.25} fade={false} />

      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 48]} />
        <meshStandardMaterial map={earthTexture} roughness={0.78} metalness={0.1} />
      </mesh>
      <mesh scale={1.03}>
        <sphereGeometry args={[GLOBE_RADIUS, 32, 32]} />
        <meshBasicMaterial color="#d4a017" transparent opacity={0.08} side={THREE.BackSide} />
      </mesh>

      {routeSegments.map((seg) => (
        <RouteArc key={seg.key} arcPoints={seg.points} color={routeColor} />
      ))}

      {routeSegments.length > 0 && <AnimatedRouteBeacon segments={routeSegments} />}

      {temples.map((temple) => (
        <MapBeacon
          key={temple._id}
          temple={temple}
          inActiveRoute={routeIdSet.has(temple._id)}
          isSelected={selectedTemple?._id === temple._id}
          onHover={onHoverTemple}
          onSelect={onSelectTemple}
        />
      ))}

      <CameraFlyController
        targetTemple={selectedTemple}
        controlsRef={controlsRef}
        onFlyEnd={onFlyEnd}
      />

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom
        minDistance={2.9}
        maxDistance={6.2}
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate}
        autoRotateSpeed={0.65}
      />
    </>
  );
}

export default function PilgrimageGlobe3D({
  temples = [],
  height = '480px',
  onFallbackTo2D,
}) {
  const wrapperRef = useRef(null);
  const controlsRef = useRef(null);
  const [selectedRouteId, setSelectedRouteId] = useState(PILGRIMAGE_ROUTES[0].id);
  const [hoveredTemple, setHoveredTemple] = useState(null);
  const [selectedTemple, setSelectedTemple] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [isInView, setIsInView] = useState(true);

  const validTemples = useMemo(
    () =>
      (temples || []).filter(
        (t) =>
          typeof t?.location?.latitude === 'number' &&
          typeof t?.location?.longitude === 'number'
      ),
    [temples]
  );

  const activeRoute = useMemo(
    () => PILGRIMAGE_ROUTES.find((r) => r.id === selectedRouteId) || null,
    [selectedRouteId]
  );

  const activeRouteStops = useMemo(() => {
    if (!activeRoute) return [];
    const byName = new Map(validTemples.map((t) => [t.name, t]));
    return activeRoute.stops.map((name) => byName.get(name)).filter(Boolean);
  }, [activeRoute, validTemples]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleSelectTemple = (temple) => {
    setSelectedTemple(temple);
    setIsFlying(true);
    setIsPaused(true);
  };

  const handleZoom = (factor) => {
    const ctrl = controlsRef.current;
    if (!ctrl || !ctrl.object) return;
    const cam = ctrl.object;
    cam.position.setLength(THREE.MathUtils.clamp(cam.position.length() * factor, 2.9, 6.2));
    ctrl.update();
  };

  const initialCameraPos = useMemo(() => {
    const v = latLngToVector3(21, 74, 4.35);
    return [v.x, v.y, v.z];
  }, []);

  const needsContinuousLoop =
    isInView && (!isPaused || isFlying || activeRouteStops.length > 1);

  const activeInfo = hoveredTemple || selectedTemple;

  return (
    <div ref={wrapperRef}>
      {/* Pilgrimage Trail Selector */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex flex-wrap gap-2">
          {PILGRIMAGE_ROUTES.map((route) => (
            <button
              key={route.id}
              type="button"
              className={`btn btn-sm rounded-pill ${
                selectedRouteId === route.id ? 'btn-de-primary' : 'btn-outline-secondary'
              }`}
              onClick={() => {
                setSelectedRouteId(route.id);
                setSelectedTemple(null);
                setIsPaused(false);
              }}
            >
              <i className="bi bi-signpost-2 me-1" aria-hidden="true" />
              {route.name}
            </button>
          ))}
          <button
            type="button"
            className={`btn btn-sm rounded-pill ${
              selectedRouteId === 'none' ? 'btn-de-primary' : 'btn-outline-secondary'
            }`}
            onClick={() => setSelectedRouteId('none')}
          >
            All Pins Only
          </button>
        </div>
        {onFallbackTo2D && (
          <button
            type="button"
            className="btn btn-sm btn-outline-dark rounded-pill"
            onClick={onFallbackTo2D}
          >
            <i className="bi bi-map me-1" aria-hidden="true" />
            Switch to 2D Leaflet Map
          </button>
        )}
      </div>

      {/* 3D Canvas Container */}
      <div
        className="de-globe-shell position-relative rounded-4 overflow-hidden"
        style={{ height }}
        aria-label="Interactive 3D pilgrimage map globe"
      >
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: initialCameraPos, fov: 42 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          frameloop={needsContinuousLoop ? 'always' : 'demand'}
        >
          <PilgrimageGlobeScene
            temples={validTemples}
            activeRouteStops={activeRouteStops}
            routeColor={activeRoute?.color || '#ffd670'}
            selectedTemple={selectedTemple}
            onHoverTemple={setHoveredTemple}
            onSelectTemple={handleSelectTemple}
            autoRotate={!isPaused && !selectedTemple}
            controlsRef={controlsRef}
            onFlyEnd={() => setIsFlying(false)}
          />
        </Canvas>

        {/* Controls */}
        <div className="de-globe-toolbar d-flex justify-content-between align-items-center px-3 py-2">
          <span className="badge rounded-pill de-hero-badge small">
            {activeRoute
              ? `${activeRoute.name} (${activeRouteStops.length} Stops)`
              : `Global Directory (${validTemples.length} Sites)`}
          </span>
          <div className="d-flex gap-1">
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Resume rotation' : 'Pause rotation'}
            >
              <i className={`bi ${isPaused ? 'bi-play-fill' : 'bi-pause-fill'}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => handleZoom(0.84)}
              aria-label="Zoom in 3D map"
            >
              <i className="bi bi-plus-lg" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => handleZoom(1.18)}
              aria-label="Zoom out 3D map"
            >
              <i className="bi bi-dash-lg" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => {
                controlsRef.current?.reset();
                setSelectedTemple(null);
                setIsFlying(false);
                setIsPaused(false);
              }}
              aria-label="Reset 3D map"
            >
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Selected / Hovered Stop Banner with Real Destination Photo */}
        <div className="de-globe-caption px-3 py-2">
          <AnimatePresence mode="wait">
            {activeInfo ? (
              <motion.div
                key={activeInfo._id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="d-flex justify-content-between align-items-center gap-2"
              >
                <div className="d-flex align-items-center gap-2 min-w-0">
                  <img
                    src={resolveImageUrl(activeInfo.images?.[0])}
                    alt={activeInfo.name}
                    className="rounded-3 border border-warning border-opacity-50 flex-shrink-0"
                    style={{ width: '58px', height: '42px', objectFit: 'cover' }}
                  />
                  <div className="text-truncate">
                    <strong className="small text-warning d-block text-truncate">
                      {activeInfo.name}
                    </strong>
                    <span className="small text-white-50">
                      {[activeInfo.religion, activeInfo.location?.city, activeInfo.location?.country]
                        .filter(Boolean)
                        .join(' • ')}
                    </span>
                  </div>
                </div>
                <Link
                  to={`/temples/${activeInfo._id}`}
                  className="btn btn-de-saffron btn-sm rounded-3 flex-shrink-0"
                >
                  {activeInfo.darshanAvailability ? 'View & Book' : 'Open Guide'}
                </Link>
              </motion.div>
            ) : (
              <motion.div
                key="route-idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="small text-white-50"
              >
                {activeRoute
                  ? `${activeRoute.subtitle} — Click any highlighted stop or waypoint below`
                  : 'Showing all sacred sites — Select a pilgrimage route above to trace corridors'}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Route Itinerary Strip */}
      {activeRoute && activeRouteStops.length > 0 && (
        <div className="card de-card rounded-4 p-3 mt-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <strong className="small" style={{ color: 'var(--de-maroon)' }}>
              <i className="bi bi-compass me-1" aria-hidden="true" />
              {activeRoute.name} &mdash; Route Waypoints
            </strong>
            <span className="small text-muted">{activeRouteStops.length} verified stops</span>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {activeRouteStops.map((stop, idx) => (
              <button
                key={stop._id}
                type="button"
                className={`btn btn-sm rounded-pill d-inline-flex align-items-center gap-2 ${
                  selectedTemple?._id === stop._id ? 'btn-de-saffron' : 'btn-outline-secondary'
                }`}
                onClick={() => handleSelectTemple(stop)}
              >
                <img
                  src={resolveImageUrl(stop.images?.[0])}
                  alt=""
                  className="rounded-circle"
                  style={{ width: '20px', height: '20px', objectFit: 'cover' }}
                />
                <span className="fw-bold">{idx + 1}. </span>
                <span>{stop.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
