import { useRef } from 'react';
import { prefersReducedMotion } from '../utils/webgl';

/**
 * Reusable pointer-tracked 3D perspective tilt wrapper.
 * Automatically disables tilt for touch pointers and reduced-motion preferences.
 */
export default function TiltCard3D({
  children,
  as: Component = 'div',
  className = '',
  maxTiltX = 7,
  maxTiltY = 9,
}) {
  const cardRef = useRef(null);

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion() || !cardRef.current) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    const tiltX = (0.5 - yRatio) * maxTiltX;
    const tiltY = (xRatio - 0.5) * maxTiltY;

    cardRef.current.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    cardRef.current.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
    cardRef.current.style.setProperty('--glare-x', `${(xRatio * 100).toFixed(1)}%`);
    cardRef.current.style.setProperty('--glare-y', `${(yRatio * 100).toFixed(1)}%`);
  };

  const handlePointerLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty('--tilt-x', '0deg');
    cardRef.current.style.setProperty('--tilt-y', '0deg');
  };

  return (
    <div className={`de-card-3d-wrap ${className}`}>
      <Component
        ref={cardRef}
        className="card de-card de-temple-card h-100 rounded-4 overflow-hidden"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <div className="de-card-sheen" aria-hidden="true" />
        {children}
      </Component>
    </div>
  );
}
