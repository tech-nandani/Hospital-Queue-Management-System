import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleButtonProps {
  compact?: boolean;
  className?: string;
}

/**
 * Light / Dark clinical mode toggle button that triggers the ink-spread wipe
 * transition centered directly from the button coordinates.
 */
export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isDark, isTransitioning, toggleTheme } = useTheme();
  const nextLabel = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
      className={`group relative inline-flex h-9 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full border border-[#C8D6E2] bg-white text-xs font-bold text-[#0F2438] shadow-xs transition-all duration-300 hover:border-[#0F766E]/55 hover:bg-[#EDF6F5] active:scale-95 dark:border-slate-700/85 dark:bg-[#13202F] dark:text-slate-100 dark:hover:border-teal-400/55 dark:hover:bg-[#18293C] ${
        isTransitioning ? 'ring-2 ring-[#0F766E]/35 dark:ring-teal-400/40' : ''
      } ${compact ? 'w-9 px-0' : 'px-3 sm:px-3.5'} ${className}`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        <Sun
          className={`h-4 w-4 text-amber-600 transition-all duration-500 ease-out ${
            isDark
              ? 'scale-0 -rotate-90 opacity-0'
              : 'scale-100 rotate-0 opacity-100'
          }`}
        />
        <Moon
          className={`absolute h-4 w-4 text-teal-300 transition-all duration-500 ease-out ${
            isDark
              ? 'scale-100 rotate-0 opacity-100'
              : 'scale-0 rotate-90 opacity-0'
          }`}
        />
      </span>
      {!compact && (
        <span className="hidden whitespace-nowrap transition-opacity duration-300 sm:inline">
          {isDark ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
};
