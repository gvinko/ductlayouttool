// Ductplanner mark: a supply run with two takeoffs, in the app's cyan and blue.
export default function BrandMark({ className = 'size-7' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#0F2A42" />
      <path d="M6 22h10v-8h10" fill="none" stroke="#00CCFF" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M11 22v-4M21 14v-4" stroke="#0181FC" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
