// Logo LINTEL dari kit resmi (apps/lintel/design/logo/master). Hanya balok yang oranye.
export function Wordmark({ className, ink = '#f1efea' }: { className?: string; ink?: string }) {
  return (
    <svg className={className} viewBox="0 0 401 139" role="img" aria-label="LINTEL">
      <g transform="translate(0 39)">
        <path fill="#ff5b1f" d="M0 -39h362v19h-362ZM0 -39h19v39h-19ZM343 -39h19v39h-19Z" />
        <path
          fill={ink}
          d="M0 0h19v100h-19ZM0 81h58v19h-58ZM74 0h19v100h-19ZM109 0h19v100h-19ZM158 0h19v100h-19ZM109 0h21.28L177 100h-21.28ZM193 0h64v19h-64ZM215.5 0h19v100h-19ZM273 0h19v100h-19ZM273 0h54v19h-54ZM273 40.5h48.6v19h-48.6ZM273 81h54v19h-54ZM343 0h19v100h-19ZM343 81h58v19h-58Z"
        />
      </g>
    </svg>
  );
}

export function Symbol({ className, ink = '#f1efea' }: { className?: string; ink?: string }) {
  return (
    <svg className={className} viewBox="0 0 256 256" aria-hidden="true">
      <path fill={ink} d="M44 40h32v176h-32ZM44 184h56v32h-56ZM160 40h32v176h-32ZM160 184h56v32h-56Z" />
      <path fill="#ff5b1f" d="M44 40h148v32h-148Z" />
    </svg>
  );
}
