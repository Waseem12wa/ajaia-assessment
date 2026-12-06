export default function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <defs>
        <linearGradient id="alg" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0" stopColor="#5b50f0" />
          <stop offset="1" stopColor="#9333ea" />
        </linearGradient>
        <linearGradient id="afold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dcd6ff" />
          <stop offset="1" stopColor="#c7c0ff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#alg)" />
      {/* layered pages */}
      <path d="M11.5 6.5h5.8l3.7 3.7v10.3a1.6 1.6 0 0 1-1.6 1.6h-7.9a1.6 1.6 0 0 1-1.6-1.6V8.1a1.6 1.6 0 0 1 1.6-1.6Z" fill="#fff" opacity="0.32" transform="translate(2.4 -1.2)" />
      {/* front document */}
      <path d="M10.5 8.5h5.8l3.7 3.7v10.3a1.6 1.6 0 0 1-1.6 1.6h-7.9a1.6 1.6 0 0 1-1.6-1.6V10.1a1.6 1.6 0 0 1 1.6-1.6Z" fill="#fff" />
      <path d="M16.3 8.5v3.7H20l-3.7-3.7Z" fill="url(#afold)" />
      {/* text lines */}
      <rect x="11.6" y="15.2" width="6.8" height="1.55" rx="0.78" fill="#5b50f0" />
      <rect x="11.6" y="18.4" width="4.9" height="1.55" rx="0.78" fill="#b6aef4" />
      {/* sparkle */}
      <path d="M23.4 5.2l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z" fill="#fff" opacity="0.9" />
    </svg>
  );
}
