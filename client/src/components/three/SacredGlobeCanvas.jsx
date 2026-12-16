import { Line, OrbitControls, Stars } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { useLanguage } from '../../hooks/useLanguage';
import { resolveImageUrl } from '../../utils/formatters';
import {
  PILGRIMAGE_ROUTES,
  createGreatCircleArcPoints,
  createSacredEarthTexture,
  latLngToVector3,
} from '../../utils/globeMath';

const GLOBE_RADIUS = 1.92;

function CameraFlyRig({ targetPlace, controlsRef, onFlyComplete }) {
  const { camera, invalidate } = useThree();
  const desiredPosRef = useRef(null);

  useEffect(() => {
    if (!targetPlace?.location) return;
    const { latitude, longitude } = targetPlace.location;
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return;

    const currentDist = THREE.MathUtils.clamp(camera.position.length(), 3.3, 5.2);
    desiredPosRef.current = latLngToVector3(latitude, longitude, currentDist);
    invalidate();
  }, [targetPlace, camera, invalidate]);

  useFrame((_, delta) => {
    if (!desiredPosRef.current || !controlsRef.current) return;

    const step = 1 - Math.exp(-Math.min(delta, 0.05) * 4.2);
    const currentDist = camera.position.length();
    const targetDir = desiredPosRef.current.clone().normalize();
    const currentDir = camera.position.clone().normalize();

    currentDir.lerp(targetDir, step).normalize();
    camera.position.copy(currentDir.multiplyScalar(currentDist));
    camera.lookAt(0, 0, 0);
    controlsRef.current.update();
    invalidate();

    if (currentDir.angleTo(targetDir) < 0.025) {
      desiredPosRef.current = null;
      onFlyComplete?.();
    }
  });

  return null;
}

function DestinationMarker({ place, selected, highlighted, onHover, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const ringRef = useRef(null);

  const pos = useMemo(
    () => latLngToVector3(place.location.latitude, place.location.longitude, GLOBE_RADIUS + 0.045),
    [place.location.latitude, place.location.longitude]
  );

  const normalQuat = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const dir = pos.clone().normalize();
    return new THREE.Quaternion().setFromUnitVectors(up, dir);
  }, [pos]);

  const isBookable = Boolean(place.darshanAvailability);
  const color = selected
    ? '#ffffff'
    : highlighted
      ? '#38bdf8'
      : isBookable
        ? '#ffd670'
        : '#fb923c';
  const scale = hovered || selected ? 1.55 : isBookable || highlighted ? 1.2 : 0.95;

  useFrame((state) => {
    if (ringRef.current && (isBookable || selected)) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.2) * 0.16;
      ringRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  return (
    <group position={pos} quaternion={normalQuat}>
      <mesh
        position={[0, 0.03, 0]}
        scale={scale}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(place);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          onHover(place);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[0.04, 14, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={selected ? '#f59e0b' : highlighted ? '#0284c7' : isBookable ? '#d97706' : '#9a3412'}
          emissiveIntensity={hovered || selected ? 1.35 : 0.75}
          roughness={0.25}
          metalness={0.2}
        />
      </mesh>
      {(isBookable || selected) && (
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <ringGeometry args={[0.055, 0.078, 24]} />
          <meshBasicMaterial
            color={selected ? '#ffffff' : '#ffd670'}
            side={THREE.DoubleSide}
            transparent
            opacity={0.8}
          />
        </mesh>
      )}
    </group>
  );
}

function RoutePilgrimOrb({ segments, color }) {
  const orbRef = useRef(null);
  const fullPath = useMemo(() => segments.flat(), [segments]);

  useFrame((state) => {
    if (!orbRef.current || fullPath.length < 2) return;
    const progress = (state.clock.elapsedTime * 0.14) % 1;
    const idxFloat = progress * (fullPath.length - 1);
    const idx = Math.floor(idxFloat);
    const nextIdx = Math.min(idx + 1, fullPath.length - 1);
    const frac = idxFloat - idx;
    orbRef.current.position.lerpVectors(fullPath[idx], fullPath[nextIdx], frac);
  });

  if (fullPath.length < 2) return null;
  return (
    <mesh ref={orbRef}>
      <sphereGeometry args={[0.05, 14, 14]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

function GlobeScene({
  places,
  selectedPlace,
  routeStops,
  routeColor,
  onHoverPlace,
  onSelectPlace,
  autoRotate,
  controlsRef,
  onFlyComplete,
}) {
  const earthTexture = useMemo(() => createSacredEarthTexture(), []);

  useEffect(() => {
    return () => earthTexture.dispose();
  }, [earthTexture]);

  const routeSegments = useMemo(() => {
    const segs = [];
    for (let i = 0; i < routeStops.length - 1; i += 1) {
      segs.push(
        createGreatCircleArcPoints(
          routeStops[i].location.latitude,
          routeStops[i].location.longitude,
          routeStops[i + 1].location.latitude,
          routeStops[i + 1].location.longitude,
          GLOBE_RADIUS + 0.02,
          32
        )
      );
    }
    return segs;
  }, [routeStops]);

  const routeIds = useMemo(() => new Set(routeStops.map((s) => s._id)), [routeStops]);

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[5, 4, 5]} intensity={1.45} color="#fff7e6" />
      <directionalLight position={[-4, -2, -4]} intensity={0.45} color="#ffd670" />
      <Stars radius={36} depth={22} count={420} factor={2.3} saturation={0.3} fade={false} />

      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 48]} />
        <meshStandardMaterial map={earthTexture} roughness={0.76} metalness={0.12} />
      </mesh>

      <mesh scale={1.032}>
        <sphereGeometry args={[GLOBE_RADIUS, 32, 32]} />
        <meshBasicMaterial color="#d4a017" transparent opacity={0.09} side={THREE.BackSide} />
      </mesh>

      {routeSegments.map((pts, idx) => (
        <Line
          key={`arc-${idx}`}
          points={pts.map((p) => [p.x, p.y, p.z])}
          color={routeColor}
          lineWidth={2.1}
          transparent
          opacity={0.88}
        />
      ))}

      {routeSegments.length > 0 && <RoutePilgrimOrb segments={routeSegments} color="#ffffff" />}

      {places.map((place) => (
        <DestinationMarker
          key={place._id}
          place={place}
          selected={selectedPlace?._id === place._id}
          highlighted={routeIds.has(place._id)}
          onHover={onHoverPlace}
          onSelect={onSelectPlace}
        />
      ))}

      <CameraFlyRig
        targetPlace={selectedPlace}
        controlsRef={controlsRef}
        onFlyComplete={onFlyComplete}
      />

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom
        minDistance={3.0}
        maxDistance={6.0}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.68}
        autoRotate={autoRotate}
        autoRotateSpeed={0.85}
      />
    </>
  );
}

export default function SacredGlobeCanvas({
  places = [],
  height = 380,
  onFallbackTo2D,
}) {
  const { t, translateReligion } = useLanguage();
  const wrapperRef = useRef(null);
  const controlsRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [hoveredPlace, setHoveredPlace] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [activeRouteId, setActiveRouteId] = useState(PILGRIMAGE_ROUTES[0].id);

  const validPlaces = useMemo(
    () =>
      (places || []).filter(
        (p) =>
          typeof p?.location?.latitude === 'number' &&
          typeof p?.location?.longitude === 'number'
      ),
    [places]
  );

  // Quick-spotlight diverse sample landmarks across faiths & continents
  const quickSpotlightPlaces = useMemo(() => {
    const preferred = [
      'Shree Somnath Jyotirlinga Temple',
      'Notre-Dame Cathedral of Paris',
      'Sheikh Zayed Grand Mosque',
      'Fushimi Inari Taisha',
      'Sri Harmandir Sahib (Golden Temple)',
      'Paro Taktsang (Tiger\'s Nest Monastery)',
    ];
    const byName = new Map(validPlaces.map((p) => [p.name, p]));
    const picked = preferred.map((n) => byName.get(n)).filter(Boolean);
    return picked.length > 0 ? picked : validPlaces.slice(0, 5);
  }, [validPlaces]);

  const activeRoute = useMemo(
    () => PILGRIMAGE_ROUTES.find((r) => r.id === activeRouteId) || null,
    [activeRouteId]
  );

  const routeStops = useMemo(() => {
    if (!activeRoute) return [];
    const byName = new Map(validPlaces.map((p) => [p.name, p]));
    return activeRoute.stops.map((n) => byName.get(n)).filter(Boolean);
  }, [activeRoute, validPlaces]);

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

  useEffect(() => {
    const handleVis = () => setIsInView(!document.hidden);
    document.addEventListener('visibilitychange', handleVis);
    return () => document.removeEventListener('visibilitychange', handleVis);
  }, []);

  const handleSelectPlace = (place) => {
    setSelectedPlace(place);
    setIsPaused(true);
    setIsFlying(true);
  };

  const handleZoom = (factor) => {
    const ctrl = controlsRef.current;
    if (!ctrl || !ctrl.object) return;
    ctrl.object.position.setLength(
      THREE.MathUtils.clamp(ctrl.object.position.length() * factor, 3.0, 6.0)
    );
    ctrl.update();
  };

  const handleResetView = () => {
    controlsRef.current?.reset();
    setSelectedPlace(null);
    setIsFlying(false);
    setIsPaused(false);
  };

  // Start camera angled over India / Eurasia instead of blank ocean
  const initialCameraPos = useMemo(() => {
    const v = latLngToVector3(21, 74, 4.35);
    return [v.x, v.y, v.z];
  }, []);

  const needsContinuousLoop =
    isInView && (!isPaused || isFlying || routeStops.length > 1);

  const displayPlace = hoveredPlace || selectedPlace;

  return (
    <div className="d-grid gap-2">
      <div
        ref={wrapperRef}
        className="de-globe-shell position-relative rounded-4 overflow-hidden"
        style={{ height: `${height}px` }}
        aria-label="Interactive 3D sacred places globe"
      >
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: initialCameraPos, fov: 42 }}
          gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
          frameloop={needsContinuousLoop ? 'always' : 'demand'}
        >
          <GlobeScene
            places={validPlaces}
            selectedPlace={selectedPlace}
            routeStops={routeStops}
            routeColor={activeRoute?.color || '#ffd670'}
            onHoverPlace={setHoveredPlace}
            onSelectPlace={handleSelectPlace}
            autoRotate={!isPaused && !selectedPlace}
            controlsRef={controlsRef}
            onFlyComplete={() => setIsFlying(false)}
          />
        </Canvas>

        {/* Top Controls Bar */}
        <div className="de-globe-toolbar d-flex justify-content-between align-items-center gap-2 px-3 py-2">
          <span className="badge rounded-pill de-hero-badge small">
            <i className="bi bi-globe2 me-1" aria-hidden="true" />
            {t('globe.sitesCount', { count: validPlaces.length })}
          </span>
          <div className="d-flex gap-1">
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => setIsPaused((prev) => !prev)}
              title={isPaused ? t('globe.resumeRotation') : t('globe.pauseRotation')}
            >
              <i className={`bi ${isPaused ? 'bi-play-fill' : 'bi-pause-fill'}`} aria-hidden="true" />
              <span className="visually-hidden">
                {isPaused ? t('globe.resumeRotation') : t('globe.pauseRotation')}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => handleZoom(0.85)}
              aria-label={t('globe.zoomIn')}
              title={t('globe.zoomIn')}
            >
              <i className="bi bi-plus-lg" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() => handleZoom(1.15)}
              aria-label={t('globe.zoomOut')}
              title={t('globe.zoomOut')}
            >
              <i className="bi bi-dash-lg" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={handleResetView}
              aria-label={t('globe.resetView')}
              title={t('globe.resetView')}
            >
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
            </button>
            {onFallbackTo2D && (
              <button
                type="button"
                className="btn btn-sm btn-outline-warning py-0 px-2"
                onClick={onFallbackTo2D}
              >
                {t('globe.twoDView')}
              </button>
            )}
          </div>
        </div>

        {/* Rich Animated Destination Preview Overlay with Authentic Photo */}
        <div className="de-globe-caption px-3 py-2">
          <AnimatePresence mode="wait">
            {displayPlace ? (
              <motion.div
                key={displayPlace._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="d-flex align-items-center justify-content-between gap-2"
              >
                <div className="d-flex align-items-center gap-2 min-w-0">
                  <img
                    src={resolveImageUrl(displayPlace.images?.[0])}
                    alt={displayPlace.name}
                    className="rounded-3 border border-warning border-opacity-50 flex-shrink-0"
                    style={{ width: '56px', height: '42px', objectFit: 'cover' }}
                  />
                  <div className="text-truncate">
                    <strong className="d-block small text-warning text-truncate">
                      {displayPlace.name}
                    </strong>
                    <span className="small text-white-50 d-block text-truncate">
                      {[
                        translateReligion(displayPlace.religion),
                        displayPlace.location?.city,
                        displayPlace.location?.country,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </span>
                  </div>
                </div>
                <Link
                  to={`/temples/${displayPlace._id}`}
                  className="btn btn-de-saffron btn-sm rounded-3 flex-shrink-0"
                >
                  {displayPlace.darshanAvailability ? t('common.viewAndBook') : t('common.explore')}
                </Link>
              </motion.div>
            ) : (
              <motion.div
                key="idle-prompt"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="d-flex justify-content-between align-items-center small text-white-50"
              >
                <span>{t('globe.dragHint')}</span>
                <span className="d-none d-sm-inline">
                  <span style={{ color: '#ffd670' }}>&#9679;</span> {t('globe.darshanLegend')} &nbsp;
                  <span style={{ color: '#fb923c' }}>&#9679;</span> {t('globe.heritageLegend')}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Quick Multi-Faith Destination Jump & Trail Selector */}
      <div className="d-flex flex-wrap align-items-center gap-1">
        {quickSpotlightPlaces.map((place) => (
          <button
            key={place._id}
            type="button"
            className={`btn btn-sm rounded-pill py-0 px-2 ${
              selectedPlace?._id === place._id
                ? 'btn-warning text-dark fw-semibold'
                : 'btn-outline-light border-opacity-25 text-light'
            }`}
            style={{ fontSize: '0.73rem' }}
            onClick={() => handleSelectPlace(place)}
          >
            {place.location?.country === 'India'
              ? place.name.split(' ')[1] || place.location.city
              : place.location?.city || place.name}
          </button>
        ))}
        <button
          type="button"
          className={`btn btn-sm rounded-pill py-0 px-2 ms-auto ${
            activeRouteId ? 'btn-outline-warning' : 'btn-outline-light'
          }`}
          style={{ fontSize: '0.73rem' }}
          onClick={() =>
            setActiveRouteId((prev) => {
              if (!prev) return PILGRIMAGE_ROUTES[0].id;
              const idx = PILGRIMAGE_ROUTES.findIndex((r) => r.id === prev);
              return idx === PILGRIMAGE_ROUTES.length - 1 ? '' : PILGRIMAGE_ROUTES[idx + 1].id;
            })
          }
        >
          <i className="bi bi-signpost-2 me-1" aria-hidden="true" />
          {activeRoute
            ? t('globe.trailLabel', { name: activeRoute.name.split(' ')[0] })
            : t('globe.showTrail')}
        </button>
      </div>
    </div>
  );
}
