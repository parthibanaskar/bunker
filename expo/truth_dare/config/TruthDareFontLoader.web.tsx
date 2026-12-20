import { useEffect } from "react";

const TD_FONT_ID = "truth-dare-space-grotesk-inter";
const TD_FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap";

/** Injects Space Grotesk & Inter fonts on web for Truth & Dare. */
export function TruthDareFontLoader(): null {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    if (document.getElementById(TD_FONT_ID)) {
      return;
    }
    const link = document.createElement("link");
    link.id = TD_FONT_ID;
    link.rel = "stylesheet";
    link.href = TD_FONT_HREF;
    document.head.appendChild(link);
  }, []);

  return null;
}
