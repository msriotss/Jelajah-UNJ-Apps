export function HandDrawnFilter() {
  return (
    <svg className="sr-only" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="hand-drawn-wobble" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="6"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
