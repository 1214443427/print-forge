import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", onChange);
  return () => {
    mediaQuery.removeEventListener("change", onChange);
  };
}

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribe, // Ask React to check for changes to the media query and re-render if it changes
    () => {
      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)"); // Check the current value of the media query on Client-side render
      return mediaQuery.matches; // Decides if React should render the component with reduced motion or not. The value of the media query is returned as a boolean.
    },
    () => false, // Assume false on the server-side render, as we cannot access the window object
  );
}
