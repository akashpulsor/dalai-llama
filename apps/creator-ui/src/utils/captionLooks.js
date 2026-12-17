// The caption looks and lettering post-production can burn in -- the browser twin of its
// CaptionStyle and CaptionFont enums. The font files in public/fonts/captions are the very files
// the server's image carries, so a preview here is set in exactly what the film will show.

export const CAPTION_STYLES = [
  { value: "REEL", label: "Reel pop", hint: "Bold capitals, three words at a time, the spoken word in yellow" },
  { value: "KARAOKE", label: "Karaoke", hint: "The whole line, each word filling with colour as it is said" },
  { value: "BOXED", label: "Boxed", hint: "White words on a dark box — readable over any picture" },
  { value: "CLASSIC", label: "Subtitle", hint: "Small, plain film subtitles at the foot of the frame" },
  { value: "ELEGANT", label: "Elegant", hint: "Soft gold calligraphy that fades in — for weddings and invites" },
  { value: "TYPEWRITER", label: "Typewriter", hint: "Words appear one after another, as if typed" },
  { value: "NEON", label: "Neon", hint: "White capitals in a glowing pink outline, four words at a time" },
  { value: "HIGHLIGHT", label: "Highlight", hint: "Bold words, the spoken one on a violet marker" },
];

/** How each run of caption words enters -- post-production's CaptionMotion. LOOK keeps the look's own. */
export const CAPTION_MOTIONS = [
  { value: "LOOK", label: "Look's own" },
  { value: "NONE", label: "None" },
  { value: "FADE", label: "Fade" },
  { value: "POP", label: "Pop" },
  { value: "SLIDE_UP", label: "Slide up" },
  { value: "SLIDE_LEFT", label: "Slide in" },
  { value: "DROP", label: "Drop" },
  { value: "ZOOM_IN", label: "Zoom in" },
  { value: "BOUNCE", label: "Bounce" },
  { value: "SHAKE", label: "Shake" },
];

/** {@code script}: handwriting, never set in capitals. {@code devanagari}: can write Hindi. */
export const CAPTION_FONTS = [
  { value: "POPPINS", label: "Poppins", family: "Poppins", file: "Poppins-Bold.ttf", weight: 700, group: "Clean" },
  { value: "ANTON", label: "Anton", family: "Anton", file: "Anton-Regular.ttf", group: "Clean" },
  { value: "BEBAS_NEUE", label: "Bebas Neue", family: "Bebas Neue", file: "BebasNeue-Regular.ttf", group: "Clean" },
  { value: "CINZEL_DECORATIVE", label: "Cinzel Decorative", family: "Cinzel Decorative", file: "CinzelDecorative-Bold.ttf", weight: 700, group: "Classic" },
  { value: "GREAT_VIBES", label: "Great Vibes", family: "Great Vibes", file: "GreatVibes-Regular.ttf", script: true, group: "Calligraphy" },
  { value: "PARISIENNE", label: "Parisienne", family: "Parisienne", file: "Parisienne-Regular.ttf", script: true, group: "Calligraphy" },
  { value: "PACIFICO", label: "Pacifico", family: "Pacifico", file: "Pacifico-Regular.ttf", script: true, group: "Calligraphy" },
  { value: "HIND", label: "Hind", family: "Hind", file: "Hind-Bold.ttf", weight: 700, devanagari: true, group: "Hindi" },
  { value: "KALAM", label: "Kalam (handwritten)", family: "Kalam", file: "Kalam-Bold.ttf", weight: 700, script: true, devanagari: true, group: "Hindi" },
  { value: "TIRO_DEVANAGARI", label: "Tiro Devanagari", family: "Tiro Devanagari Hindi", file: "TiroDevanagariHindi-Regular.ttf", devanagari: true, group: "Hindi" },
  { value: "ROZHA_ONE", label: "Rozha One", family: "Rozha One", file: "RozhaOne-Regular.ttf", devanagari: true, group: "Hindi" },
  { value: "YATRA_ONE", label: "Yatra One", family: "Yatra One", file: "YatraOne-Regular.ttf", devanagari: true, group: "Hindi" },
];

/** The face each look uses when none is chosen -- CaptionLook.defaultFont() on the server. */
export const LOOK_DEFAULT_FONT = {
  REEL: "POPPINS", KARAOKE: "POPPINS", BOXED: "POPPINS", CLASSIC: "HIND", ELEGANT: "GREAT_VIBES", TYPEWRITER: "BEBAS_NEUE",
  NEON: "BEBAS_NEUE", HIGHLIGHT: "POPPINS",
};

/** How a typed line is delivered; the server reads these words, so any is fine to send. */
export const EMOTIONS = ["natural", "joyful", "excited", "playful", "tender", "emotional", "calm", "serious", "sad"];

const fontByValue = new Map(CAPTION_FONTS.map((font) => [font.value, font]));

export const captionFont = (value) => fontByValue.get(value) || null;

const DEVANAGARI = /[ऀ-ॿ]/;

/** The face a line is actually set in: its own, the film's, or the look's -- moved to a Hindi face
 * when the words are in Devanagari and the face cannot draw them (CaptionFont.forText). */
export function resolveCaptionFont(style, lineFont, filmFont, text = "") {
  const chosen = captionFont(lineFont) || captionFont(filmFont) || captionFont(LOOK_DEFAULT_FONT[style]) || CAPTION_FONTS[0];
  if (chosen.devanagari || !DEVANAGARI.test(text)) return chosen;
  return captionFont(chosen.script ? "KALAM" : "HIND");
}

let fontsLoaded = false;

/** Declares the caption faces once, so previews can use them. Browsers fetch a face only when
 * text is actually drawn in it. */
export function loadCaptionFonts() {
  if (fontsLoaded || typeof document === "undefined") return;
  fontsLoaded = true;
  const css = CAPTION_FONTS.map((font) =>
    `@font-face{font-family:"${font.family}";src:url("/fonts/captions/${font.file}") format("truetype");`
    + `font-weight:${font.weight || 400};font-display:swap;}`).join("\n");
  const style = document.createElement("style");
  style.dataset.captionFonts = "true";
  style.textContent = css;
  document.head.appendChild(style);
}
