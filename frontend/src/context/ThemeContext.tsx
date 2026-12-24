import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';

export type CareFlowTheme = 'light' | 'dark';

export interface InkOrigin {
  x: number;
  y: number;
}

interface InkFallbackState {
  active: boolean;
  target: CareFlowTheme;
  x: number;
  y: number;
  radius: number;
  key: number;
}

interface ThemeContextValue {
  theme: CareFlowTheme;
  isDark: boolean;
  isTransitioning: boolean;
  setTheme: (next: CareFlowTheme, origin?: InkOrigin) => void;
  toggleTheme: (
    event?:
      | React.MouseEvent<HTMLElement>
      | { currentTarget?: EventTarget | null; clientX?: number; clientY?: number },
  ) => void;
}

const THEME_STORAGE_KEY = 'careflow_theme';

function readInitialTheme(): CareFlowTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage restriction
  }
  return 'light';
}

function applyDomTheme(next: CareFlowTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = next;
  root.classList.toggle('dark', next === 'dark');
  root.style.colorScheme = next;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', next === 'dark' ? '#0B131C' : '#0F766E');
  }
}

/**
 * Generates an organic multi-lobe harmonic polygon representing wet ink
 * capillaries blooming across cotton paper from `(ox, oy)` out past `maxRadius`.
 * Every keyframe shares identical vertex count (`segments`) so WAAPI smoothly
 * interpolates `clip-path: polygon(...)` at 60fps on Chromium View Transitions.
 */
export function buildInkPolygonFrames(
  ox: number,
  oy: number,
  maxRadius: number,
  segments = 72,
): string[] {
  const milestones = [
    { frac: 0.0, wobble: 0.0 },
    { frac: 0.09, wobble: 0.16 },
    { frac: 0.22, wobble: 0.21 },
    { frac: 0.39, wobble: 0.22 },
    { frac: 0.58, wobble: 0.19 },
    { frac: 0.79, wobble: 0.14 },
    { frac: 1.04, wobble: 0.07 },
    { frac: 1.42, wobble: 0.01 },
  ];

  return milestones.map(({ frac, wobble }, stageIdx) => {
    const points: string[] = [];
    const baseR = maxRadius * frac;
    const phaseShift = stageIdx * 0.28;
    for (let i = 0; i < segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const harmonic =
        0.5 * Math.sin(4 * theta + phaseShift) +
        0.3 * Math.cos(7 * theta - phaseShift * 1.15) +
        0.2 * Math.sin(11 * theta + 0.65);
      const r = Math.max(0, baseR * (1 + wobble * harmonic));
      const px = Math.round((ox + Math.cos(theta) * r) * 10) / 10;
      const py = Math.round((oy + Math.sin(theta) * r) * 10) / 10;
      points.push(`${px}px ${py}px`);
    }
    return `polygon(${points.join(', ')})`;
  });
}

function resolveOrigin(
  event?:
    | React.MouseEvent<HTMLElement>
    | { currentTarget?: EventTarget | null; clientX?: number; clientY?: number },
  explicitOrigin?: InkOrigin,
): InkOrigin {
  if (explicitOrigin) return explicitOrigin;
  if (typeof window === 'undefined') return { x: 0, y: 0 };

  const target = event?.currentTarget as HTMLElement | null | undefined;
  if (target && typeof target.getBoundingClientRect === 'function') {
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
      };
    }
  }

  if (typeof event?.clientX === 'number' && typeof event?.clientY === 'number' && (event.clientX > 0 || event.clientY > 0)) {
    return { x: event.clientX, y: event.clientY };
  }

  return {
    x: Math.max(24, window.innerWidth - 52),
    y: 34,
  };
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  isDark: false,
  isTransitioning: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<CareFlowTheme>(() => {
    const initial = readInitialTheme();
    applyDomTheme(initial);
    return initial;
  });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [inkFallback, setInkFallback] = useState<InkFallbackState>({
    active: false,
    target: 'dark',
    x: 0,
    y: 0,
    radius: 0,
    key: 0,
  });

  useEffect(() => {
    applyDomTheme(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  const setTheme = useCallback(
    (next: CareFlowTheme, origin?: InkOrigin) => {
      if (next === theme) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (typeof window === 'undefined' || typeof document === 'undefined' || prefersReducedMotion) {
        applyDomTheme(next);
        setThemeState(next);
        return;
      }

      const { x, y } = resolveOrigin(undefined, origin);
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      const direction = next === 'dark' ? 'to-dark' : 'to-light';
      const root = document.documentElement;
      root.style.setProperty('--cf-ink-x', `${x}px`);
      root.style.setProperty('--cf-ink-y', `${y}px`);
      root.style.setProperty('--cf-ink-r', `${Math.ceil(endRadius * 1.15)}px`);
      root.dataset.themeTransition = direction;

      const docWithVt = document as Document & {
        startViewTransition?: (cb: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      if (typeof docWithVt.startViewTransition === 'function') {
        let transition: { ready: Promise<void>; finished: Promise<void> } | null = null;
        try {
          transition = docWithVt.startViewTransition(() => {
            flushSync(() => {
              applyDomTheme(next);
              setThemeState(next);
              setIsTransitioning(true);
            });
          });
        } catch {
          applyDomTheme(next);
          setThemeState(next);
          setIsTransitioning(false);
          delete root.dataset.themeTransition;
          return;
        }

        const inkFrames = buildInkPolygonFrames(x, y, endRadius);
        const transitionDuration = 1150;
        const inkEasing = 'cubic-bezier(0.32, 0.08, 0.24, 1)';
        const rimKeyframes = [
          {
            clipPath: `circle(0px at ${x}px ${y}px)`,
            opacity: next === 'dark' ? 0.95 : 0.78,
            offset: 0,
          },
          {
            clipPath: inkFrames[2],
            opacity: next === 'dark' ? 0.78 : 0.6,
            offset: 0.3,
          },
          {
            clipPath: inkFrames[4],
            opacity: next === 'dark' ? 0.52 : 0.38,
            offset: 0.64,
          },
          {
            clipPath: inkFrames[7],
            opacity: 0,
            offset: 1,
          },
        ];

        transition.ready
          .then(() => {
            if (typeof root.animate === 'function') {
              try {
                root.animate(
                  { clipPath: inkFrames },
                  {
                    duration: transitionDuration,
                    easing: inkEasing,
                    pseudoElement: '::view-transition-new(root)',
                    fill: 'forwards',
                  },
                );
                root.animate(rimKeyframes, {
                  duration: transitionDuration,
                  easing: inkEasing,
                  pseudoElement: '::view-transition-new(cf-ink-rim)',
                  fill: 'forwards',
                });
              } catch {
                // Browser may disallow pseudoElement animation on older engines; clean fallback still applies
              }
            }
          })
          .catch(() => undefined);

        transition.finished
          .finally(() => {
            delete root.dataset.themeTransition;
            setIsTransitioning(false);
          })
          .catch(() => undefined);
        return;
      }

      // Fallback SVG ink-blot wave for browsers / tests without startViewTransition
      setIsTransitioning(true);
      const nextKey = Date.now();
      setInkFallback({
        active: true,
        target: next,
        x,
        y,
        radius: endRadius,
        key: nextKey,
      });

      window.setTimeout(() => {
        applyDomTheme(next);
        setThemeState(next);
      }, 420);

      window.setTimeout(() => {
        setInkFallback((prev) => (prev.key === nextKey ? { ...prev, active: false } : prev));
        delete root.dataset.themeTransition;
        setIsTransitioning(false);
      }, 1160);
    },
    [theme],
  );

  const toggleTheme = useCallback(
    (
      event?:
        | React.MouseEvent<HTMLElement>
        | { currentTarget?: EventTarget | null; clientX?: number; clientY?: number },
    ) => {
      const origin = resolveOrigin(event);
      setTheme(theme === 'light' ? 'dark' : 'light', origin);
    },
    [theme, setTheme],
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        isTransitioning,
        setTheme,
        toggleTheme,
      }}
    >
      {children}

      {/* Named top-layer ink-meniscus halo participating in View Transitions */}
      <div
        aria-hidden="true"
        className={`cf-ink-rim-layer pointer-events-none fixed inset-0 z-[9998] ${
          isTransitioning ? 'is-transitioning' : 'opacity-0'
        }`}
        style={{ viewTransitionName: 'cf-ink-rim' }}
      />

      {/* Graceful non-VT SVG Ink-Bleed Wipe Curtain */}
      {inkFallback.active &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
          >
            <svg className="h-full w-full" preserveAspectRatio="none">
              <defs>
                <filter id={`cfInkFilter_${inkFallback.key}`} x="-20%" y="-20%" width="140%" height="140%">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.014"
                    numOctaves="3"
                    seed="11"
                    result="noise"
                  />
                  <feDisplacementMap in="SourceGraphic" in2="noise" scale="44" />
                </filter>
                <radialGradient id={`cfInkWash_${inkFallback.key}`} cx="50%" cy="50%" r="50%">
                  {inkFallback.target === 'dark' ? (
                    <>
                      <stop offset="0%" stopColor="#09131c" stopOpacity="0.98" />
                      <stop offset="72%" stopColor="#0b1824" stopOpacity="0.96" />
                      <stop offset="92%" stopColor="#0f766e" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
                    </>
                  ) : (
                    <>
                      <stop offset="0%" stopColor="#f3f6f8" stopOpacity="0.98" />
                      <stop offset="76%" stopColor="#f3f6f8" stopOpacity="0.94" />
                      <stop offset="94%" stopColor="#14b8a6" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
                    </>
                  )}
                </radialGradient>
              </defs>
              <circle
                cx={inkFallback.x}
                cy={inkFallback.y}
                r={Math.ceil(inkFallback.radius * 1.25)}
                fill={`url(#cfInkWash_${inkFallback.key})`}
                filter={`url(#cfInkFilter_${inkFallback.key})`}
                className="cf-ink-fallback-circle"
                style={{
                  transformOrigin: `${inkFallback.x}px ${inkFallback.y}px`,
                }}
              />
            </svg>
          </div>,
          document.body,
        )}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
