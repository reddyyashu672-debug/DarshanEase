import aiSanctuaryBg from '../../assets/ai-sanctuary-bg.jpg';

/**
 * Purely decorative sanctuary courtyard artwork, soft golden lighting,
 * and subtle geometric mandala backdrop scoped exclusively to AiAssistantPage.
 */
export default function AiSpiritualBackdrop() {
  return (
    <div className="de-ai-backdrop" aria-hidden="true">
      <img
        src={aiSanctuaryBg}
        alt=""
        className="de-ai-sanctuary-photo"
        loading="eager"
      />
      <div className="de-ai-sanctuary-veil" />

      {/* Gentle ambient lighting orbs */}
      <div className="de-ai-ambient-orb de-ai-ambient-orb-top" />
      <div className="de-ai-ambient-orb de-ai-ambient-orb-bottom" />

      {/* Subtle sacred mandala / lotus geometry halo */}
      <svg
        className="de-ai-sacred-geometry"
        viewBox="0 0 600 600"
        fill="none"
        focusable="false"
      >
        <circle cx="300" cy="300" r="250" stroke="#c99a2e" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="300" cy="300" r="205" stroke="#b45309" strokeWidth="0.9" />
        <circle cx="300" cy="300" r="158" stroke="#c99a2e" strokeWidth="0.8" strokeDasharray="3 6" />
        <circle cx="300" cy="300" r="108" stroke="#8b5e34" strokeWidth="0.75" />
        <g stroke="#c99a2e" strokeWidth="0.9">
          <ellipse cx="300" cy="180" rx="28" ry="88" />
          <ellipse cx="300" cy="420" rx="28" ry="88" />
          <ellipse cx="180" cy="300" rx="88" ry="28" />
          <ellipse cx="420" cy="300" rx="88" ry="28" />
          <ellipse cx="215" cy="215" rx="28" ry="88" transform="rotate(-45 215 215)" />
          <ellipse cx="385" cy="385" rx="28" ry="88" transform="rotate(-45 385 385)" />
          <ellipse cx="385" cy="215" rx="28" ry="88" transform="rotate(45 385 215)" />
          <ellipse cx="215" cy="385" rx="28" ry="88" transform="rotate(45 215 385)" />
        </g>
        <polygon
          points="300,112 432,378 168,378"
          stroke="#b45309"
          strokeWidth="0.8"
          opacity="0.7"
        />
        <polygon
          points="300,488 168,222 432,222"
          stroke="#b45309"
          strokeWidth="0.8"
          opacity="0.7"
        />
      </svg>
    </div>
  );
}
