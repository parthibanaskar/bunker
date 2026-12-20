import { useEffect } from "react";

const SPORTS_FONT_ID = "bunker-sports-rajdhani-inter";
const SPORTS_FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&family=Rajdhani:wght@600;700&display=swap";

/** Loads Rajdhani (titles & numerals) and Inter (UI copy) for Pool and Carrom on web. */
export function SportsFontLoader(): null {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    if (document.getElementById(SPORTS_FONT_ID)) {
      return;
    }
    const link = document.createElement("link");
    link.id = SPORTS_FONT_ID;
    link.rel = "stylesheet";
    link.href = SPORTS_FONT_HREF;
    document.head.appendChild(link);
  }, []);

  return null;
}
