/** BookMyTurf mark: a location pin holding a football, on the forest tile. Same artwork as public/icon.svg. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0f3624" />
      <g transform="translate(-3.84 -3.84) scale(1.12)">
        <path d="M32 9C23.2 9 16.5 15.4 16.5 23.8C16.5 34.2 27.4 44.6 32 53C36.6 44.6 47.5 34.2 47.5 23.8C47.5 15.4 40.8 9 32 9Z" fill="#cdf450" />
        <circle cx="32" cy="23.5" r="9.6" fill="#fff" />
        <clipPath id="bmt-ball">
          <circle cx="32" cy="23.5" r="9.6" />
        </clipPath>
        <g clipPath="url(#bmt-ball)" fill="#0f3624">
          <polygon points="32.00,19.20 36.09,22.17 34.53,26.98 29.47,26.98 27.91,22.17" />
          <polygon points="35.17,19.13 33.65,14.44 37.64,11.53 41.64,14.44 40.11,19.13" />
          <polygon points="37.14,25.17 41.13,22.27 45.12,25.17 43.60,29.86 38.66,29.86" />
          <polygon points="32.00,28.90 35.99,31.80 34.47,36.50 29.53,36.50 28.01,31.80" />
          <polygon points="26.86,25.17 25.34,29.86 20.40,29.86 18.88,25.17 22.87,22.27" />
          <polygon points="28.83,19.13 23.89,19.13 22.36,14.44 26.36,11.53 30.35,14.44" />
        </g>
      </g>
    </svg>
  );
}
