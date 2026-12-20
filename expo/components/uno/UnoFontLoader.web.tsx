import { useEffect } from "react";

const GOOGLE_FONT_ID = "uno-fredoka-nunito-fonts";
const GOOGLE_FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Nunito:wght@600;700;800;900&display=swap";

/**
 * Injects Fredoka (display/card numbers) and Nunito (UI body) fonts on web.
 */
export function UnoFontLoader(): null {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    if (document.getElementById(GOOGLE_FONT_ID)) {
      return;
    }
    const link = document.createElement("link");
    link.id = GOOGLE_FONT_ID;
    link.rel = "stylesheet";
    link.href = GOOGLE_FONT_HREF;
    document.head.appendChild(link);
  }, []);

  return null;
}
