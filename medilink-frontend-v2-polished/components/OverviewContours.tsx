import { useId } from 'react';

// Fine lines curve around the profile or practice photo, leaving the copy clear.
export function OverviewContours() {
  const id = useId();
  return (
    <svg className="overview-contours" viewBox="0 0 640 280" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".65" stopColor="currentColor" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeWidth=".85">
        {Array.from({ length: 26 }, (_, i) =>
          <path key={i} d={`M0 ${312 + i * 2} C235 ${305 - i * 12} 210 ${90 + i * 14} 670 ${-76 + i * 8}`} />
        )}
      </g>
    </svg>
  );
}
