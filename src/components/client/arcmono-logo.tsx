export function ArcmonoLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      strokeWidth={72}
      strokeLinecap="round"
      className={className}
      aria-label="Arcmono"
    >
      <path d="M116 392V256a140 140 0 0 1 280 0v136" stroke="#0E0E10" />
      <path d="M256 272v120" stroke="#4B3BFF" />
    </svg>
  );
}
