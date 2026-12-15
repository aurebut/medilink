export function MelyMark() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M13 13V7a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v5c-10 1-8 15-19 15H7a6 6 0 0 1-6-6v-2a6 6 0 0 1 6-6z" fill="currentColor" />
      <path d="M27 27v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-5c10-1 8-15 19-15h1a6 6 0 0 1 6 6v2a6 6 0 0 1-6 6z" fill="#5996ed" />
    </svg>
  );
}

export function MelyBrand() {
  return <span className="mely-brand"><MelyMark />Mely</span>;
}
