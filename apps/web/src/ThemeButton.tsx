import type { Theme } from "./theme";

interface ThemeButtonProps {
  theme: Theme;
  onChange(theme: Theme): void;
}

export function ThemeButton({ theme, onChange }: ThemeButtonProps) {
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="theme-button"
      aria-label={`Use ${next} colors`}
      title={`Use ${next} colors`}
      onClick={() => onChange(next)}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        {theme === "dark" ? (
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="10" cy="10" r="3.6" />
            <path d="M10 2v1.8M10 16.200V18M2 10h1.800M16.200 10H18M4.300 4.300l1.300 1.300M14.400 14.400l1.300 1.300M15.700 4.300l-1.300 1.300M5.600 14.400l-1.300 1.300" />
          </g>
        ) : (
          <path
            d="M16.500 12.300A7 7 0 0 1 7.700 3.500a7 7 0 1 0 8.800 8.800Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </button>
  );
}
