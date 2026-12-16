'use client';

import { useId, type ReactNode } from 'react';
import styles from './SectionTabs.module.css';

type Props<T extends string> = {
  label: string;
  options: readonly { id: T; label: ReactNode }[];
  active: T;
  onSelect: (id: T) => void;
};

export function SectionTabs<T extends string>({ label, options, active, onSelect }: Props<T>) {
  const id = useId();
  return (
    <div className={styles.frame}>
      <div className={styles.tabs} role="tablist" aria-label={label} data-size={options.length}>
        {options.map((option, index) => (
          <button key={option.id} id={`${id}-${option.id}`} type="button" role="tab"
            aria-selected={active === option.id} tabIndex={active === option.id ? 0 : -1}
            onClick={() => onSelect(option.id)}
            onKeyDown={event => {
              const last = options.length - 1;
              const targets: Record<string, number> = {
                Home: 0, End: last,
                ArrowRight: index === last ? 0 : index + 1,
                ArrowLeft: index === 0 ? last : index - 1,
              };
              const next = options[targets[event.key]];
              if (!next) return;
              event.preventDefault();
              document.getElementById(`${id}-${next.id}`)?.focus();
              onSelect(next.id);
            }}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
