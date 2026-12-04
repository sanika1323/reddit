/** "NO ONE GETS OUT" — weathered silver capitals with a bleeding red OUT. */
export const Title = () => (
  <div className="noge-title" aria-label="No One Gets Out">
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        {/* chipped, rain-worn letterforms */}
        <filter id="noge-distress" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.32" numOctaves="1" seed="4" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 10.6" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" result="chipped" />
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="9" result="warp" />
          <feDisplacementMap in="chipped" in2="warp" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
    <div className="noge-title-line noge-silver">NO ONE</div>
    <div className="noge-title-line">
      <span className="noge-silver">GETS </span>
      <span className="noge-out">
        OUT
        <svg className="noge-drips" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
          <path className="d1" d="M8 0 C8 10 6 14 7.5 20 C9 24 10 18 9.5 10 Z" />
          <path className="d2" d="M27 0 C27 14 25 22 27 30 C29 34 30 24 29.5 12 Z" />
          <path className="d3" d="M52 0 C52 8 51 10 52 14 C53 17 54 12 53.5 6 Z" />
          <path className="d4" d="M71 0 C71 16 69 26 71 36 C73 40 74 28 73.5 14 Z" />
          <path className="d5" d="M90 0 C90 9 89 13 90.5 17 C92 20 92.5 12 92 6 Z" />
        </svg>
      </span>
    </div>
    <div className="noge-rule" aria-hidden>
      <span />
    </div>
    <p className="noge-tagline">Some doors should never be opened…</p>
  </div>
);
