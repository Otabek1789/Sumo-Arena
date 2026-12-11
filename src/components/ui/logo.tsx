/** Logotip: yuqoridan ko'rinishdagi dohyo — qora doira, oq chegara, ikkita start chizig'i. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#ff2d46" />
      <circle cx="16" cy="16" r="12.5" fill="#f5f5f6" />
      <circle cx="16" cy="16" r="10.5" fill="#0b0b0e" />
      <rect x="12" y="11" width="2" height="10" rx="1" fill="#ff2d46" />
      <rect x="18" y="11" width="2" height="10" rx="1" fill="#f5f5f6" />
    </svg>
  );
}
