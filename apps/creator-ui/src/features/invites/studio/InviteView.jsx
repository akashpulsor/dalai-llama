// @ts-nocheck
// Copied from the landing repo (vite-react-template1/src/invites) so the studio preview renders
// exactly what guests get at dalaillama.in/w/<link>. Keep the two copies in step.
import { SECTIONS, HEADING_WORD, lookOf } from "./look.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ornament, fontsHref, layoutOf, paletteOf, particlesOf } from "./themes.jsx";
import { pinOf } from "./venueSearch.js";

// Renders one invitation in its template. Used for the live page at /w/<link> and, with
// preview=true, inside the studio while the couple edits (same component, so what they see
// is what guests get).

const WORDS = {
  en: { invite: "Together with their families", request: "request the pleasure of your company", weds: "weds", events: "Celebrations", venue: "Venue", map: "Open map", dress: "Dress code", rsvp: "We would be honoured by your presence", yes: "Joyfully yes", no: "Sadly no", maybe: "Maybe", gallery: "Moments", story: "Our story", family: "Families", days: "days to go", thanks: "Thank you! Your answer is saved.", open: "Tap to open" },
  hi: { invite: "सपरिवार", request: "आपको सादर आमंत्रित करते हैं", weds: "संग", events: "शुभ अवसर", venue: "स्थान", map: "नक्शा खोलें", dress: "पोशाक", rsvp: "आपकी उपस्थिति प्रार्थनीय है", yes: "ज़रूर आएँगे", no: "नहीं आ पाएँगे", maybe: "शायद", gallery: "यादें", story: "हमारी कहानी", family: "परिवार", days: "दिन शेष", thanks: "धन्यवाद! आपका उत्तर मिल गया।", open: "खोलने के लिए छुएँ" },
  gu: { invite: "સપરિવાર", request: "આપને સાદર આમંત્રણ પાઠવે છે", weds: "સંગ", events: "શુભ પ્રસંગો", venue: "સ્થળ", map: "નકશો ખોલો", dress: "પોશાક", rsvp: "આપની ઉપસ્થિતિ પ્રાર્થનીય છે", yes: "ચોક્કસ આવીશું", no: "નહીં આવી શકીએ", maybe: "કદાચ", gallery: "યાદો", story: "અમારી વાર્તા", family: "પરિવાર", days: "દિવસ બાકી", thanks: "આભાર! આપનો જવાબ મળી ગયો.", open: "ખોલવા માટે સ્પર્શ કરો" },
  mr: { invite: "सहकुटुंब", request: "आपणास सस्नेह निमंत्रण देत आहेत", weds: "आणि", events: "शुभ प्रसंग", venue: "स्थळ", map: "नकाशा उघडा", dress: "पोशाख", rsvp: "आपली उपस्थिती प्रार्थनीय आहे", yes: "नक्की येऊ", no: "येऊ शकत नाही", maybe: "कदाचित", gallery: "आठवणी", story: "आमची गोष्ट", family: "कुटुंब", days: "दिवस बाकी", thanks: "धन्यवाद! आपले उत्तर मिळाले.", open: "उघडण्यासाठी स्पर्श करा" },
  pa: { invite: "ਸਪਰਿਵਾਰ", request: "ਆਪ ਜੀ ਨੂੰ ਸਾਦਰ ਸੱਦਾ ਦਿੰਦੇ ਹਨ", weds: "ਸੰਗ", events: "ਸ਼ੁਭ ਮੌਕੇ", venue: "ਸਥਾਨ", map: "ਨਕਸ਼ਾ ਖੋਲ੍ਹੋ", dress: "ਪੁਸ਼ਾਕ", rsvp: "ਆਪ ਜੀ ਦੀ ਹਾਜ਼ਰੀ ਸਾਡੇ ਲਈ ਮਾਣ ਹੈ", yes: "ਜ਼ਰੂਰ ਆਵਾਂਗੇ", no: "ਨਹੀਂ ਆ ਸਕਾਂਗੇ", maybe: "ਸ਼ਾਇਦ", gallery: "ਯਾਦਾਂ", story: "ਸਾਡੀ ਕਹਾਣੀ", family: "ਪਰਿਵਾਰ", days: "ਦਿਨ ਬਾਕੀ", thanks: "ਧੰਨਵਾਦ! ਤੁਹਾਡਾ ਜਵਾਬ ਮਿਲ ਗਿਆ।", open: "ਖੋਲ੍ਹਣ ਲਈ ਛੂਹੋ" },
  bn: { invite: "সপরিবারে", request: "আপনাকে সাদর আমন্ত্রণ জানাচ্ছেন", weds: "ও", events: "শুভ অনুষ্ঠান", venue: "স্থান", map: "মানচিত্র খুলুন", dress: "পোশাক", rsvp: "আপনার উপস্থিতি একান্ত কাম্য", yes: "অবশ্যই আসব", no: "আসতে পারব না", maybe: "হয়তো", gallery: "স্মৃতি", story: "আমাদের গল্প", family: "পরিবার", days: "দিন বাকি", thanks: "ধন্যবাদ! আপনার উত্তর পেয়েছি।", open: "খুলতে ছুঁয়ে দেখুন" },
  ta: { invite: "குடும்பத்துடன்", request: "தங்களை அன்புடன் அழைக்கிறோம்", weds: "மற்றும்", events: "சுப நிகழ்வுகள்", venue: "இடம்", map: "வரைபடம்", dress: "உடை", rsvp: "தங்கள் வருகையை அன்புடன் எதிர்பார்க்கிறோம்", yes: "நிச்சயம் வருவோம்", no: "வர இயலாது", maybe: "ஒருவேளை", gallery: "நினைவுகள்", story: "எங்கள் கதை", family: "குடும்பம்", days: "நாட்கள் உள்ளன", thanks: "நன்றி! உங்கள் பதில் கிடைத்தது.", open: "திறக்க தொடவும்" },
  te: { invite: "సకుటుంబ సపరివార సమేతంగా", request: "మిమ్మల్ని సాదరంగా ఆహ్వానిస్తున్నాము", weds: "మరియు", events: "శుభ కార్యక్రమాలు", venue: "వేదిక", map: "మ్యాప్ తెరవండి", dress: "దుస్తులు", rsvp: "మీ రాక మాకు ఎంతో ఆనందం", yes: "తప్పకుండా వస్తాము", no: "రాలేము", maybe: "బహుశా", gallery: "జ్ఞాపకాలు", story: "మా కథ", family: "కుటుంబం", days: "రోజులు మిగిలాయి", thanks: "ధన్యవాదాలు! మీ సమాధానం అందింది.", open: "తెరవడానికి తాకండి" },
  ml: { invite: "കുടുംബസമേതം", request: "നിങ്ങളെ സ്നേഹപൂർവ്വം ക്ഷണിക്കുന്നു", weds: "ഒപ്പം", events: "ശുഭ ചടങ്ങുകൾ", venue: "വേദി", map: "മാപ്പ് തുറക്കുക", dress: "വേഷം", rsvp: "നിങ്ങളുടെ സാന്നിധ്യം ഞങ്ങൾക്ക് സന്തോഷം", yes: "തീർച്ചയായും വരും", no: "വരാൻ കഴിയില്ല", maybe: "ഒരുപക്ഷേ", gallery: "ഓർമ്മകൾ", story: "ഞങ്ങളുടെ കഥ", family: "കുടുംബം", days: "ദിവസം ബാക്കി", thanks: "നന്ദി! നിങ്ങളുടെ മറുപടി ലഭിച്ചു.", open: "തുറക്കാൻ തൊടുക" },
  kn: { invite: "ಸಕುಟುಂಬ ಸಮೇತ", request: "ತಮ್ಮನ್ನು ಆದರದಿಂದ ಆಹ್ವಾನಿಸುತ್ತೇವೆ", weds: "ಮತ್ತು", events: "ಶುಭ ಸಮಾರಂಭಗಳು", venue: "ಸ್ಥಳ", map: "ನಕ್ಷೆ ತೆರೆಯಿರಿ", dress: "ಉಡುಪು", rsvp: "ತಮ್ಮ ಉಪಸ್ಥಿತಿ ಪ್ರಾರ್ಥನೀಯ", yes: "ಖಂಡಿತ ಬರುತ್ತೇವೆ", no: "ಬರಲಾಗುವುದಿಲ್ಲ", maybe: "ಬಹುಶಃ", gallery: "ನೆನಪುಗಳು", story: "ನಮ್ಮ ಕಥೆ", family: "ಕುಟುಂಬ", days: "ದಿನಗಳು ಬಾಕಿ", thanks: "ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಉತ್ತರ ಸಿಕ್ಕಿದೆ.", open: "ತೆರೆಯಲು ಸ್ಪರ್ಶಿಸಿ" },
  ur: { invite: "مع اہل و عیال", request: "آپ کو بصد احترام مدعو کرتے ہیں", weds: "سنگ", events: "تقریبات", venue: "مقام", map: "نقشہ کھولیں", dress: "لباس", rsvp: "آپ کی تشریف آوری ہمارے لیے باعثِ مسرت ہوگی", yes: "ضرور آئیں گے", no: "نہیں آ سکیں گے", maybe: "شاید", gallery: "یادیں", story: "ہماری کہانی", family: "خاندان", days: "دن باقی", thanks: "شکریہ! آپ کا جواب مل گیا۔", open: "کھولنے کے لیے چھوئیں" },
};

const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const fmtTime = (iso) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
// A new card has no names yet (null): the card shows "Bride" and "Groom" until they type theirs.
const firstName = (n) => (n || "").trim().split(/\s+/)[0] || "";

function useFonts(fonts) {
  useEffect(() => {
    const href = fontsHref(fonts);
    if (!href || document.querySelector(`link[href="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }, [fonts?.join("|")]);
}

function Particles({ motion, colour }) {
  const p = particlesOf(motion);
  const items = useMemo(() => (p ? Array.from({ length: p.count }, (_, i) => ({
    left: (i * 37) % 100, delay: (i * 0.7) % 9, duration: 7 + ((i * 13) % 7), size: 10 + ((i * 7) % 12),
  })) : []), [motion]);
  if (!p) return null;
  return (
    <div className="inv-particles" aria-hidden="true">
      {items.map((it, i) => (
        <span key={i} style={{ left: `${it.left}%`, animationDelay: `${it.delay}s`, animationDuration: `${it.duration}s`, fontSize: it.size, color: colour }}>{p.glyph}</span>
      ))}
    </div>
  );
}

function Countdown({ events, w }) {
  const next = events.map((e) => new Date(e.startsAt)).filter((d) => d > new Date()).sort((a, b) => a - b)[0];
  if (!next) return null;
  const days = Math.ceil((next - new Date()) / 86400000);
  return <div className="inv-countdown"><strong>{days}</strong> {w.days}</div>;
}

function Families({ invite, w }) {
  const rows = [[invite.brideName, invite.brideFamily], [invite.groomName, invite.groomFamily]].filter(([, f]) => f?.length);
  if (!rows.length) return null;
  return (
    <section className="inv-section inv-families">
      <h3>{w.family}</h3>
      <div className="inv-family-grid">
        {rows.map(([name, fam], i) => (
          <div key={i}>
            <div className="inv-family-of">{firstName(name)}</div>
            {fam.map((m, j) => <p key={j}><span>{m.relation}</span> {m.name}</p>)}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Google Maps for a venue: the couple's own link if they pasted one, else a search for the venue
 * name and address (no API key needed for either the link or the embed). */
export function mapsFor(e) {
  const query = [e.venueName, e.venueAddress].filter(Boolean).join(", ");
  if (!query && !e.mapUrl) return null;
  // A place picked from the venue search carries its exact spot: the map shows that pin, not a guess from the name.
  const where = pinOf(e.mapUrl) || query;
  return {
    open: e.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    embed: where ? `https://maps.google.com/maps?q=${encodeURIComponent(where)}&z=16&output=embed` : null,
  };
}

function VenueMap({ e, w }) {
  const maps = mapsFor(e);
  if (!maps) return null;
  return (
    <div className="inv-venue-map">
      {maps.embed && <iframe title={`Map: ${e.venueName || e.title}`} src={maps.embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
      <a className="inv-map" href={maps.open} target="_blank" rel="noopener noreferrer">{w.map} →</a>
    </div>
  );
}

function EventCard({ e, w, layout }) {
  const maps = mapsFor(e);
  if (layout === "ticket") {
    return (
      <article className="inv-event inv-ticket">
        <div className="inv-ticket-main">
          <small>FLIGHT</small><h4>{e.title}</h4>
          <div className="inv-ticket-row"><span><small>DATE</small>{fmtDate(e.startsAt)}</span><span><small>BOARDING</small>{fmtTime(e.startsAt)}</span></div>
          {e.venueName && <span><small>GATE</small>{e.venueName}</span>}
        </div>
        <div className="inv-ticket-stub"><small>{e.type}</small>{maps && <a href={maps.open} target="_blank" rel="noopener noreferrer">{w.map}</a>}</div>
      </article>
    );
  }
  return (
    <article className="inv-event">
      <div className="inv-event-type">{e.type}</div>
      <h4>{e.title}</h4>
      <p className="inv-event-when">{fmtDate(e.startsAt)} · {fmtTime(e.startsAt)}</p>
      {e.venueName && <p><strong>{e.venueName}</strong>{e.venueAddress ? <><br />{e.venueAddress}</> : null}</p>}
      {e.dressCode && <p className="inv-muted">{w.dress}: {e.dressCode}</p>}
      {e.note && <p className="inv-muted">{e.note}</p>}
      <VenueMap e={e} w={w} />
    </article>
  );
}

function Rsvp({ invite, w, onRsvp, preview }) {
  const known = invite.guest;
  const answered = Object.fromEntries((known?.rsvps || []).map((r) => [r.eventId, r.answer]));
  const [answers, setAnswers] = useState(answered);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  // Never asked: a guest on the list comes with the party the couple set; anyone else counts as one.
  const headcount = known?.partySize || 1;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!invite.events.length) return null;

  async function answer(eventId, value) {
    if (preview) { setAnswers({ ...answers, [eventId]: value }); return; }
    if (!known && (!name.trim() || !phone.trim())) { setMsg("Please add your name and phone first."); return; }
    setBusy(true); setMsg("");
    try {
      await onRsvp({ eventId, answer: value, headcount: value === "YES" ? headcount : 0, name, phone });
      setAnswers({ ...answers, [eventId]: value });
      setMsg(w.thanks);
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }

  return (
    <section className="inv-section inv-rsvp" id="rsvp">
      {known && <p className="inv-rsvp-name">{known.name}</p>}
      <h3>{w.rsvp}</h3>
      {!known && (
        <div className="inv-rsvp-who">
          <input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      )}
      {invite.events.map((e) => (
        <div key={e.id} className="inv-rsvp-row">
          <span>{e.title}</span>
          <div>
            {[["YES", w.yes], ["MAYBE", w.maybe], ["NO", w.no]].map(([v, label]) => (
              <button key={v} type="button" disabled={busy} className={answers[e.id] === v ? "on" : ""} onClick={() => answer(e.id, v)}>{label}</button>
            ))}
          </div>
        </div>
      ))}
      {msg && <p className="inv-rsvp-msg">{msg}</p>}
    </section>
  );
}

function Hero({ invite, layout, motif, colours, w, cover }) {
  const bride = firstName(invite.brideName) || "Bride";
  const groom = firstName(invite.groomName) || "Groom";
  const firstEvent = [...invite.events].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0];

  if (layout === "poster") {
    return (
      <header className="inv-hero inv-poster" style={cover ? { backgroundImage: `linear-gradient(to bottom, transparent 30%, ${colours.deep} 92%), url("${cover.replace(/"/g, "%22")}")` } : undefined}>
        <div className="inv-poster-tag">A DALAILLAMA WEDDING PRODUCTION</div>
        <h1>{bride} <em>&</em> {groom}</h1>
        {firstEvent && <div className="inv-poster-date">IN CINEMAS {fmtDate(firstEvent.startsAt).toUpperCase()}</div>}
        <div className="inv-credits">
          {[...(invite.brideFamily || []), ...(invite.groomFamily || [])].map((m, i) => <span key={i}>{m.relation.toUpperCase()} <b>{m.name.toUpperCase()}</b></span>)}
        </div>
      </header>
    );
  }
  if (layout === "comic") {
    return (
      <header className="inv-hero inv-comic">
        <div className="inv-panel inv-pop">{cover ? <img src={cover} alt="" /> : <span className="inv-bubble">Once upon a time…</span>}</div>
        <div className="inv-panel inv-pop" style={{ animationDelay: ".2s" }}><span className="inv-bubble">{bride} met {groom}!</span></div>
        <div className="inv-panel inv-pop inv-panel-wide" style={{ animationDelay: ".4s" }}><h1>KA-BOOM! WE'RE GETTING MARRIED!</h1></div>
      </header>
    );
  }
  if (layout === "tv") {
    return (
      <header className="inv-hero inv-tv">
        <div className="inv-bars">{["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"].map((c) => <i key={c} style={{ background: c }} />)}</div>
        <div className="inv-tv-screen">
          <small>विशेष प्रसारण · SPECIAL BROADCAST</small>
          <h1>{bride} ♥ {groom}</h1>
          {firstEvent && <p>{fmtDate(firstEvent.startsAt)}</p>}
        </div>
      </header>
    );
  }
  return (
    <header className={`inv-hero inv-hero-${layout}`}>
      <Ornament motif={motif} colour={colours.accent} size={layout === "starry" ? 160 : 120} className="inv-hero-ornament" />
      {cover && <div className="inv-cover" style={{ borderColor: colours.accent }}><img src={cover} alt={`${bride} and ${groom}`} /></div>}
      <p className="inv-kicker">{w.invite}</p>
      <h1 className="inv-names">
        <span>{bride}</span>
        <span className="inv-weds">{w.weds}</span>
        <span>{groom}</span>
      </h1>
      <p className="inv-kicker">{w.request}</p>
      {firstEvent && <p className="inv-hero-date">{fmtDate(firstEvent.startsAt)}{invite.weddingCity ? ` · ${invite.weddingCity}` : ""}</p>}
    </header>
  );
}

export { SECTIONS, lookOf };

/** The card's song. Browsers only allow sound after the guest touches the page, so it starts on
 * their first tap (opening the card, a button, anything) and loops while they move through it.
 * The note button mutes and resumes. Never autostarts in the studio preview. */
function CardMusic({ src, preview }) {
  const [playing, setPlaying] = useState(false);
  const audio = useMemo(() => {
    const a = new Audio(src);
    a.loop = true; a.preload = "auto";
    return a;
  }, [src]);
  useEffect(() => {
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    audio.addEventListener("play", onPlay); audio.addEventListener("pause", onPause);
    const start = () => audio.play().catch(() => {});
    if (!preview) {
      audio.play().catch(() => {}); // works when the browser already allows sound
      window.addEventListener("pointerdown", start, { once: true });
      window.addEventListener("keydown", start, { once: true });
    }
    return () => {
      audio.pause();
      audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause);
      window.removeEventListener("pointerdown", start); window.removeEventListener("keydown", start);
    };
  }, [audio, preview]);
  const toggle = (e) => { e.stopPropagation(); if (audio.paused) audio.play().catch(() => {}); else audio.pause(); };
  return (
    <button type="button" className={`inv-music${playing ? " on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={toggle} aria-label={playing ? "Mute music" : "Play music"}>
      {playing ? "♫" : "🔇"}
    </button>
  );
}

/** The card arrives in an envelope: the guest taps the seal, the flap opens, the card rises out
 * and the envelope falls away. That first tap also starts the card's music. Skipped in the
 * studio preview; with reduced motion the envelope simply fades. */
function Envelope({ invite, w, onOpen }) {
  const [state, setState] = useState("closed");
  const initials = `${(firstName(invite.brideName) || "B")[0]}${(firstName(invite.groomName) || "G")[0]}`;
  const dear = invite.guest?.name;
  function open() {
    if (state !== "closed") return;
    setState("opening");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { setState("gone"); onOpen(); }, reduced ? 300 : 2300);
  }
  if (state === "gone") return null;
  return (
    <div className={`inv-envelope ${state}`} onClick={open} role="button" tabIndex={0} aria-label={w.open}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}>
      <div className="inv-env-stage">
        {dear && <p className="inv-env-dear">{dear}</p>}
        <div className="inv-env">
          <div className="inv-env-back" />
          <div className="inv-env-letter"><span>{firstName(invite.brideName)} <em>&</em> {firstName(invite.groomName)}</span></div>
          <div className="inv-env-front" />
          <div className="inv-env-flap" />
          <div className="inv-env-seal">{initials}</div>
        </div>
        <p className="inv-env-tap">{w.open}</p>
      </div>
    </div>
  );
}

/** The memories on a slowly turning 3D ring, like frames on a film roll. Guests can drag or swipe
 * to spin it; the frame facing them shows its caption. Reduced motion gets a still grid. */
function MemoryRoll({ photos }) {
  const n = photos.length;
  const step = 360 / n;
  const width = 150;
  const radius = Math.round(width / 2 / Math.tan(Math.PI / n)) + 18;
  const [angle, setAngle] = useState(0);
  const drag = useRef(null);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (still) return undefined;
    let raf; let last = performance.now();
    const tick = (t) => { if (!drag.current) setAngle((a) => a - (t - last) * 0.012); last = t; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [still]);
  if (still) return <div className="inv-gallery">{photos.map((p) => <figure key={p.id}><img src={p.url} alt={p.caption || ""} loading="lazy" />{p.caption && <figcaption>{p.caption}</figcaption>}</figure>)}</div>;
  const front = ((Math.round(-angle / step) % n) + n) % n;
  const down = (e) => { drag.current = { x: e.clientX, a: angle }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (drag.current) setAngle(drag.current.a + (e.clientX - drag.current.x) * 0.45); };
  const up = () => { drag.current = null; };
  return (
    <div className="inv-roll" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="inv-roll-ring" style={{ transform: `translateZ(${-radius}px) rotateY(${angle}deg)` }}>
        {photos.map((p, i) => (
          <figure key={p.id} className={i === front ? "front" : ""} style={{ width, marginLeft: -width / 2, transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}>
            <img src={p.url} alt={p.caption || ""} draggable="false" />
          </figure>
        ))}
      </div>
      <p className="inv-roll-caption">{photos[front]?.caption || " "}</p>
    </div>
  );
}

/** As the card comes out of the envelope, marigold and rose petals shower down over it. */
function PetalShower({ colours }) {
  const [on, setOn] = useState(true);
  useEffect(() => { const t = setTimeout(() => setOn(false), 7000); return () => clearTimeout(t); }, []);
  const petals = useMemo(() => Array.from({ length: 46 }, (_, i) => ({
    left: (i * 37) % 100 + Math.random() * 3,
    delay: Math.random() * 1.8,
    dur: 3.2 + Math.random() * 2.4,
    size: 10 + Math.random() * 12,
    drift: (Math.random() - .5) * 120,
    spin: (Math.random() > .5 ? 1 : -1) * (300 + Math.random() * 400),
    hue: ["#ff9933", "#f6b81a", "#ffb703", "#e4405f", "#f7a1b5", colours.accent][i % 6],
  })), [colours.accent]);
  if (!on || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
  return (
    <div className="inv-shower" aria-hidden="true">
      {petals.map((p, i) => (
        <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.size * 1.3, background: p.hue,
          animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, "--drift": `${p.drift}px`, "--spin": `${p.spin}deg` }} />
      ))}
    </div>
  );
}

export default function InviteView({ invite, onRsvp, preview = false }) {
  const [opened, setOpened] = useState(preview);
  const [shower, setShower] = useState(false);
  const spec = invite.template?.spec || {};
  const look = lookOf(invite.design);
  const layout = layoutOf(spec.motif);
  const colours = { ...paletteOf(spec, invite.palette), ...(look.colours || {}) };
  const lang = (invite.languages || []).find((l) => WORDS[l]) || "en";
  const w = { ...WORDS[lang] };
  Object.entries(look.headings).forEach(([k, v]) => { if (v && HEADING_WORD[k]) w[HEADING_WORD[k]] = v; });
  const fonts = look.fonts || spec.fonts;
  useFonts(fonts);

  // In the couple's running order, as the server sends it (by date until they reorder).
  const events = invite.events || [];
  const photos = invite.photos || [];
  const cover = invite.cover?.url || photos[0]?.url || null;
  const style = {
    "--inv-deep": colours.deep, "--inv-accent": colours.accent, "--inv-paper": colours.paper,
    "--inv-display": `"${fonts?.[0] || "Playfair Display"}", serif`, "--inv-body": `"${fonts?.[1] || "Lora"}", serif`,
  };

  return (
    <div className={`inv-page inv-layout-${layout} inv-motion-${spec.motion || "fade-rise"}${preview ? " inv-preview" : ""}${shower ? " inv-revealed" : ""}`} style={style} lang={lang} dir={lang === "ur" ? "rtl" : undefined}>
      {!opened && <Envelope invite={invite} w={w} onOpen={() => { setOpened(true); setShower(true); }} />}
      {shower && <PetalShower colours={colours} />}
      <Particles motion={spec.motion} colour={colours.accent} />
      {invite.music?.url && <CardMusic src={invite.music.url} preview={preview} />}
      {/* A guest's own link greets them by name. */}
      {invite.guest?.name && <p className="inv-dear">🙏 {invite.guest.name}{invite.guest.partySize > 1 ? ` +${invite.guest.partySize - 1}` : ""}</p>}
      <Hero invite={{ ...invite, events }} layout={layout} motif={spec.motif} colours={colours} w={w} cover={cover} />
      <Countdown events={events} w={w} />
      {look.order.filter((k) => !look.hidden.includes(k)).map((k) => {
        if (k === "story") return invite.story ? <section key={k} className="inv-section inv-story"><h3>{w.story}</h3><p>{invite.story}</p></section> : null;
        if (k === "families") return layout !== "poster" ? <Families key={k} invite={invite} w={w} /> : null;
        if (k === "events") return events.length > 0 ? (
          <section key={k} className="inv-section">
            <h3>{w.events}</h3>
            <div className="inv-events">{events.map((e) => <EventCard key={e.id} e={e} w={w} layout={layout} />)}</div>
          </section>
        ) : null;
        if (k === "gallery") return photos.length > 1 ? (
          <section key={k} className="inv-section">
            <h3>{w.gallery}</h3>
            {photos.length >= 3
              ? <MemoryRoll photos={photos} />
              : <div className="inv-gallery">{photos.map((p) => <figure key={p.id}><img src={p.url} alt={p.caption || ""} loading="lazy" />{p.caption && <figcaption>{p.caption}</figcaption>}</figure>)}</div>}
          </section>
        ) : null;
        return <Rsvp key={k} invite={{ ...invite, events }} w={w} onRsvp={onRsvp} preview={preview} />;
      })}
      <footer className="inv-footer">
        {invite.hashtag && <div className="inv-hashtag">#{invite.hashtag.replace(/^#/, "")}</div>}
        <a href="https://dalaillama.in/invite-studio" target="_blank" rel="noopener noreferrer">Made with Dalaillama Invitations</a>
      </footer>
    </div>
  );
}
