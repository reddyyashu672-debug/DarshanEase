import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { useLanguage } from '../../hooks/useLanguage';
import LoadingSpinner from '../LoadingSpinner';
import { buildImageDepthSceneData } from '../../utils/imageDepth3D';

function ForegroundDepthParticles({ accentHex, speed, direction, animate }) {
  const pointsRef = useRef(null);

  const positions = useMemo(() => {
    const count = 48;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const f1 = Math.sin(i * 19.31 + 1.1) * 0.5 + 0.5;
      const f2 = Math.cos(i * 31.73 + 2.4) * 0.5 + 0.5;
      const f3 = Math.sin(i * 47.17 + 0.7) * 0.5 + 0.5;
      arr[i * 3] = (f1 - 0.5) * 5.6;
      arr[i * 3 + 1] = (f2 - 0.5) * 3.4;
      arr[i * 3 + 2] = 0.55 + f3 * 0.75;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    if (!animate || !pointsRef.current) return;
    const t = state.clock.elapsedTime;
    pointsRef.current.position.x = Math.sin(t * speed) * 0.18 * direction;
    pointsRef.current.position.y = Math.cos(t * speed * 0.8) * 0.1;
    pointsRef.current.rotation.z += Math.min(delta, 0.05) * 0.02 * direction;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color={accentHex}
        size={0.045}
        transparent
        opacity={0.42}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

function PhotoMotionCamera({
  mode,
  motionProfile,
  animate,
  userInteracting,
  controlsRef,
  resetTrigger,
}) {
  const { camera, invalidate } = useThree();
  const goalPosRef = useRef(new THREE.Vector3(0, 0, motionProfile.baseDistance));
  const goalTargetRef = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    camera.position.set(0, 0.05, motionProfile.baseDistance);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
    invalidate();
  }, [resetTrigger, motionProfile.baseDistance, camera, controlsRef, invalidate]);

  useFrame((state, delta) => {
    if (userInteracting || !animate || !controlsRef.current) return;

    const t = state.clock.elapsedTime;
    const {
      focusWorld,
      driftFreqX,
      driftFreqY,
      driftAmpX,
      driftAmpY,
      depthBreathAmp,
      baseDistance,
      pushInDistance,
      reliefAngleX,
    } = motionProfile;

    if (mode === 'pushIn') {
      const wave = (Math.sin(t * 0.42 - Math.PI / 2) + 1) * 0.5;
      const dist = THREE.MathUtils.lerp(baseDistance, pushInDistance, wave);
      goalTargetRef.current.set(focusWorld[0] * wave, focusWorld[1] * wave, focusWorld[2]);
      goalPosRef.current.set(
        focusWorld[0] * wave * 0.65 + Math.sin(t * 0.25) * 0.18,
        focusWorld[1] * wave * 0.65 + 0.06,
        dist
      );
    } else if (mode === 'relief') {
      const sweep = Math.sin(t * 0.38) * reliefAngleX;
      goalTargetRef.current.set(focusWorld[0] * 0.45, focusWorld[1] * 0.45, 0.08);
      goalPosRef.current.set(
        sweep * 1.15,
        Math.cos(t * 0.28) * 0.28,
        baseDistance * 0.88
      );
    } else {
      // Unique Lissajous depth parallax drift
      goalTargetRef.current.set(
        focusWorld[0] * 0.55 + Math.sin(t * driftFreqX) * 0.14,
        focusWorld[1] * 0.55 + Math.cos(t * driftFreqY) * 0.08,
        0.1
      );
      goalPosRef.current.set(
        Math.sin(t * driftFreqX) * driftAmpX,
        Math.cos(t * driftFreqY) * driftAmpY,
        baseDistance - (Math.sin(t * 0.35) * 0.5 + 0.5) * depthBreathAmp
      );
    }

    const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 2.6);
    camera.position.lerp(goalPosRef.current, alpha);
    controlsRef.current.target.lerp(goalTargetRef.current, alpha);
    controlsRef.current.update();
    invalidate();
  });

  return null;
}

export default function TempleStage3DCanvas({ temple, imageUrl }) {
  const { t, translateReligion } = useLanguage();
  const controlsRef = useRef(null);
  const [sceneState, setSceneState] = useState({ imageUrl: '', data: null });
  const [animateMotion, setAnimateMotion] = useState(true);
  const [userInteracting, setUserInteracting] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [motionMode, setMotionMode] = useState('drift');
  const [resetCount, setResetCount] = useState(0);

  useEffect(() => {
    const handleVisibility = () => setIsInView(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    let active = true;
    let builtResult = null;

    buildImageDepthSceneData(imageUrl).then((res) => {
      if (!active) {
        res?.colorTexture?.dispose();
        res?.displacementTexture?.dispose();
        if (res?.objectUrl) URL.revokeObjectURL(res.objectUrl);
        return;
      }
      builtResult = res;
      setSceneState({ imageUrl, data: res });
    });

    return () => {
      active = false;
      if (builtResult) {
        builtResult.colorTexture?.dispose();
        builtResult.displacementTexture?.dispose();
        if (builtResult.objectUrl) URL.revokeObjectURL(builtResult.objectUrl);
      }
    };
  }, [imageUrl]);

  const loadingDepth = sceneState.imageUrl !== imageUrl;
  const sceneData = sceneState.data;

  if (loadingDepth) {
    return (
      <div
        className="d-flex align-items-center justify-content-center bg-dark text-light"
        style={{ height: 'min(82vh, 720px)', minHeight: '480px' }}
      >
        <LoadingSpinner message={t('explore3d.loadingDepth')} />
      </div>
    );
  }

  // Requirement 8: Graceful fallback when photograph cannot produce reliable 3D depth
  if (!sceneData || !sceneData.valid) {
    return (
      <div className="container py-5">
        <div className="card de-card rounded-4 overflow-hidden">
          <img src={imageUrl} alt={temple.name} className="de-temple-detail-img" />
          <div className="p-4">
            <div className="alert alert-info small mb-3">
              {sceneData?.reason || t('explore3d.webglUnavailable')}
            </div>
            <h1 className="h4 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
              {temple.name}
            </h1>
            <Link to={`/temples/${temple._id}`} className="btn btn-de-primary">
              <i className="bi bi-arrow-left me-1" aria-hidden="true" />
              {t('explore3d.backToDestination')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const {
    planeWidth,
    planeHeight,
    colorTexture,
    displacementTexture,
    palette,
    motionProfile,
  } = sceneData;

  const frameloop = isInView && animateMotion && !userInteracting ? 'always' : 'demand';

  return (
    <div
      className="de-stage3d-wrapper position-relative overflow-hidden"
      data-source-image={imageUrl}
      data-motion-signature={`${motionProfile.focusWorld[0].toFixed(2)}:${motionProfile.driftAmpX.toFixed(2)}:${motionProfile.driftFreqX.toFixed(2)}`}
      style={{
        height: 'min(82vh, 720px)',
        minHeight: '500px',
        touchAction: 'none',
        background: `radial-gradient(circle at 50% 45%, ${palette.backdropHex} 0%, #09060b 85%)`,
      }}
      aria-label={`Image-based 3D spatial depth view of ${temple.name}`}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.05, motionProfile.baseDistance], fov: 40 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
        frameloop={frameloop}
      >
        <ambientLight intensity={1.18} />
        <directionalLight position={[3, 4, 5]} intensity={0.75} color="#fff7eb" />
        <directionalLight position={[-3, -2, 3]} intensity={0.3} color={palette.accentHex} />

        {/* Layer 1: Background recessed horizon backdrop prevents edge gaps under parallax */}
        <mesh position={[0, 0, -1.15]} scale={[1.22, 1.22, 1]}>
          <planeGeometry args={[planeWidth, planeHeight]} />
          <meshBasicMaterial
            map={colorTexture}
            color="#a3988e"
            transparent
            opacity={0.78}
            toneMapped={false}
          />
        </mesh>

        {/* Layer 2: Original Destination Photograph Displaced into Smooth 3D Relief */}
        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[planeWidth, planeHeight, 160, 106]} />
          <meshStandardMaterial
            map={colorTexture}
            displacementMap={displacementTexture}
            displacementScale={0.95}
            displacementBias={-0.38}
            roughness={0.82}
            metalness={0.04}
          />
        </mesh>

        {/* Layer 3: Subtle foreground depth motes tinted from photo's extracted colors */}
        <ForegroundDepthParticles
          accentHex={palette.accentHex}
          speed={motionProfile.particleSpeed}
          direction={motionProfile.particleDirection}
          animate={animateMotion}
        />

        <PhotoMotionCamera
          mode={motionMode}
          motionProfile={motionProfile}
          animate={animateMotion}
          userInteracting={userInteracting}
          controlsRef={controlsRef}
          resetTrigger={resetCount}
        />

        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          enableZoom
          enableDamping
          dampingFactor={0.07}
          minDistance={2.6}
          maxDistance={6.8}
          minAzimuthAngle={-0.34}
          maxAzimuthAngle={0.34}
          minPolarAngle={Math.PI / 2 - 0.22}
          maxPolarAngle={Math.PI / 2 + 0.22}
          onStart={() => setUserInteracting(true)}
          onEnd={() => setUserInteracting(false)}
        />
      </Canvas>

      {/* Top Navigation & Controls Bar (Zero Duplicate Thumbnail!) */}
      <div className="de-globe-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <Link
            to={`/temples/${temple._id}`}
            className="btn btn-light btn-sm fw-semibold rounded-pill px-3 shadow-sm"
            style={{ color: 'var(--de-maroon)' }}
          >
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            {t('explore3d.backToDestination')}
          </Link>
          <span className="badge rounded-pill de-hero-badge px-3 py-2">
            <i className="bi bi-layers me-1" aria-hidden="true" />
            {temple.name} &bull; {t('explore3d.depthTag')}
          </span>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-light rounded-pill px-3"
            onClick={() => setAnimateMotion((p) => !p)}
          >
            <i className={`bi ${animateMotion ? 'bi-pause-fill' : 'bi-play-fill'} me-1`} aria-hidden="true" />
            {animateMotion ? t('explore3d.pauseMotion') : t('explore3d.resumeMotion')}
          </button>
          {temple.darshanAvailability && (
            <Link
              to={`/temples/${temple._id}/book`}
              className="btn btn-sm btn-de-saffron rounded-pill px-3"
            >
              <i className="bi bi-ticket-perforated me-1" aria-hidden="true" />
              {t('explore3d.bookDarshan')}
            </Link>
          )}
        </div>
      </div>

      {/* Bottom Camera Mode Bar & Info */}
      <div className="de-globe-caption px-3 py-2">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex flex-wrap align-items-center gap-1">
            {[
              { id: 'drift', label: t('explore3d.modeDrift') },
              { id: 'pushIn', label: t('explore3d.modePushIn') },
              { id: 'relief', label: t('explore3d.modeRelief') },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn btn-sm rounded-pill py-1 px-3 ${
                  motionMode === item.id ? 'btn-de-saffron' : 'btn-outline-light'
                }`}
                onClick={() => {
                  setMotionMode(item.id);
                  setAnimateMotion(true);
                }}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-outline-warning rounded-pill py-1 px-2"
              onClick={() => {
                setMotionMode('drift');
                setUserInteracting(false);
                setAnimateMotion(true);
                setResetCount((c) => c + 1);
              }}
              aria-label={t('common.reset')}
            >
              <i className="bi bi-arrow-counterclockwise me-1" aria-hidden="true" />
              {t('common.reset')}
            </button>
          </div>

          <div className="small text-white-50 text-truncate" style={{ maxWidth: '420px' }}>
            {[translateReligion(temple.religion), temple.location?.city, temple.location?.country]
              .filter(Boolean)
              .join(' • ')}{' '}
            &middot; {t('explore3d.inspectHint')}
          </div>
        </div>
      </div>
    </div>
  );
}
