// @ts-nocheck
// The invitation studio, inside the creator app (Invitations, /wedding-cards). Ported from the
// landing site's dalaillama.in/invite-studio editor (vite-react-template1/src/invites/InviteStudio.jsx);
// the editor behaves the same. What changed: no iframe, no studio session and no postMessage. Every
// call goes through the typed client (../api.ts) with the creator app's own sign-in, and the AI song
// and the AI wedding video quote are done here directly.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import InviteView, { SECTIONS, lookOf, mapsFor } from "./InviteView.jsx";
import { Ornament, fontsHref, paletteOf } from "./themes.jsx";
import { newKey, rupees, StudioRole } from "../api.ts";
import { PaymentPurpose } from "../types.ts";
import { MAX_CAPTIONS, MAX_CAPTION_CHARS, captionIdeas, captionsAt, cleanCaptions, nextStart } from "./cardVideo.js";
import { payWith } from "../razorpay.ts";
import { FREE_GUEST_LIMIT, ON_SALE, PLAN_NAMES, PLAN_POINTS, WANT_VIDEO_KEY, cardName, planIncludes, plansAbove, stepUpPaise, unlockedTab } from "./plans.js";
import { EmptyState } from "../StudioStates.tsx";
import { useMakeCardMusicMutation } from "../../../api/invitationEndpoints.js";
import { placeSearchUrl, venuesFrom } from "./venueSearch.js";
import { canPickContacts, cleanPhone, fromContacts, parseList, roomFor } from "./guestPaste.js";
import "./invites.css";
import "./native.css";

/** The typed studio client (../api.ts) for whoever is signed in, as a creator or as a couple. */
const StudioClient = createContext(null);
const useClient = () => useContext(StudioClient);

/** dalaillama.in's design gallery, which a creator shares with a client (?via=<their studio account>). */
const designLinkFor = (accountId) => `https://dalaillama.in/invite-studio?via=${accountId}`;

const LANGUAGES = [["en", "English"], ["hi", "हिन्दी"], ["gu", "ગુજરાતી"], ["mr", "मराठी"], ["pa", "ਪੰਜਾਬੀ"], ["bn", "বাংলা"], ["ta", "தமிழ்"], ["te", "తెలుగు"], ["ml", "മലയാളം"], ["kn", "ಕನ್ನಡ"], ["ur", "اردو"]];
const EVENT_TYPES = [["HALDI", "Haldi"], ["MEHNDI", "Mehndi"], ["SANGEET", "Sangeet"], ["WEDDING", "Wedding"], ["RECEPTION", "Reception"], ["OTHER", "Other"]];
// Make the card, add its song, guests and video, then publish last; RSVPs come in after.
const RELATIONS = [["BRIDE", "Bride"], ["GROOM", "Groom"], ["FAMILY", "Family of the couple"], ["FRIEND", "Friend"], ["PLANNER", "Wedding planner"]];
const TABS = [["design", "Design"], ["couple", "Couple & family"], ["events", "Events"], ["photos", "Photos"], ["compose", "Compose look"], ["music", "Music"], ["guests", "Guests"], ["video", "Card as video"], ["publish", "Publish"], ["rsvps", "RSVPs"], ["team", "Need help?"]];
/** The steps that lead on to the next one with a "Next" button (the extras don't). */
const MAIN_STEPS = ["design", "couple", "events", "photos", "music", "guests", "video", "publish"];

/** Font pairs for the composed look: [display, body], all Google Fonts with Devanagari or a fallback. */
const FONT_PAIRS = [
  ["Design default", null],
  ["Classic serif", ["Playfair Display", "Lora"]],
  ["Royal", ["Cinzel Decorative", "Cormorant Garamond"]],
  ["Handwritten", ["Great Vibes", "Lora"]],
  ["Modern", ["Poppins", "Inter"]],
  ["Hindi elegant", ["Tiro Devanagari Hindi", "Noto Serif Devanagari"]],
  ["Hindi modern", ["Yatra One", "Hind"]],
  ["Playful", ["Pacifico", "Nunito"]],
];

function useAsync() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useCallback(async (fn) => {
    setBusy(true); setError("");
    try { return await fn(); } catch (err) { setError(err.message); return undefined; } finally { setBusy(false); }
  }, []);
  return { busy, error, setError, run };
}

const Err = ({ text }) => (text ? <p className="st-error" role="alert">{text}</p> : null);

/** Keycloak sign-up asks no phone; we ask once, so the maker and payments can reach them. */
function PhoneAsk({ account, onSaved }) {
  const client = useClient();
  const [phone, setPhone] = useState("");
  const [skipped, setSkipped] = useState(() => !!localStorage.getItem("inv_phone_skip"));
  const { busy, error, run } = useAsync();
  if (skipped) return null;
  const save = (e) => { e.preventDefault(); run(async () => onSaved(await client.updateAccount(account.name, phone))); };
  return (
    <form className="st-card st-phone-ask" onSubmit={save}>
      <span>Add your phone number, so we can reach you about your card.</span>
      <input inputMode="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} required maxLength={16} />
      <button className="st-primary" disabled={busy}>Save</button>
      <button type="button" className="st-link" onClick={() => { localStorage.setItem("inv_phone_skip", "1"); setSkipped(true); }}>Not now</button>
      <Err text={error} />
    </form>
  );
}

function DesignGallery({ templates, onPick, title, intro }) {
  return (
    <div>
      <div className="st-gallery-head">
        <h1>{title}</h1>
        <p className="st-muted">{intro}</p>
      </div>
      <div className="st-tpl-grid">{templates.map((t) => <TemplateCard key={t.code} t={t} onPick={() => onPick(t.code)} />)}</div>
    </div>
  );
}

// ---- template cards ---------------------------------------------------------------------------

function TemplateCard({ t, selected, onPick }) {
  const c = paletteOf(t.spec);
  return (
    <button type="button" className={`st-tpl${selected ? " on" : ""}`} onClick={() => onPick(t)} style={{ background: c.deep, color: c.paper }}>
      <span className="st-tpl-orn"><Ornament motif={t.spec?.motif} colour={c.accent} size={56} /></span>
      <strong style={{ fontFamily: `"${t.spec?.fonts?.[0]}", serif` }}>{t.name}</strong>
      <small>{t.mood}</small>
      <span className="st-swatches">{Object.values(t.spec?.palettes || {}).map((p, i) => <i key={i} style={{ background: p[1] }} />)}</span>
      {t.pricePaise > 0 && <span className="st-badge">+{rupees(t.pricePaise)}</span>}
      {t.byCreator && <span className="st-badge st-badge-left">by a creator</span>}
    </button>
  );
}

// ---- wallet -----------------------------------------------------------------------------------

function WalletPanel({ wallet, onClose, onChanged }) {
  const client = useClient();
  const [amount, setAmount] = useState(599);
  const [done, setDone] = useState("");
  const { busy, error, run } = useAsync();
  const pay = () => run(async () => {
    const result = await payWith(client, await client.walletCheckout(Math.round(amount * 100)));
    if (result) { setDone(`${rupees(result.payment.amountPaise)} added to your wallet.`); onChanged(); }
  });
  return (
    <div className="st-modal" role="dialog" aria-label="Wallet" onClick={onClose}>
      <div className="st-modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="st-close" onClick={onClose} aria-label="Close">×</button>
        <h2>Wallet: {rupees(wallet.balancePaise)}</h2>
        <p className="st-muted">The wallet is only for AI: stylised portraits of the two of you from your own photos, and AI videos. Your card is paid separately when you publish.</p>
        <div className="st-prices">
          {wallet.pricesPaise?.PORTRAIT_PACK != null && <span>4 AI portraits <b>{rupees(wallet.pricesPaise.PORTRAIT_PACK)}</b></span>}
          {wallet.pricesPaise?.VIDEO != null && <span>AI video <b>{rupees(wallet.pricesPaise.VIDEO)}</b></span>}
        </div>
        <div className="st-chips">{[149, 299, 599, 999].map((v) => <button key={v} type="button" className={amount === v ? "on" : ""} onClick={() => setAmount(v)}>₹{v}</button>)}</div>
        <label>Or any amount (₹)<input type="number" min="149" max="10000" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></label>
        <button className="st-primary" disabled={busy || amount < 149} onClick={pay}>Add ₹{amount} · UPI, card or netbanking</button>
        {done && <p className="st-ok">{done}</p>}
        <Err text={error} />
        <h3>History</h3>
        <ul className="st-history">
          {wallet.entries.map((e) => (
            <li key={e.id}><span>{e.type.toLowerCase()} {e.action ? `· ${e.action.replace(/_/g, " ").toLowerCase()}` : ""} {e.status !== "POSTED" ? `(${e.status.toLowerCase()})` : ""}</span><b className={e.amountPaise < 0 ? "neg" : ""}>{rupees(e.amountPaise)}</b></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---- editor tabs ------------------------------------------------------------------------------

function DesignTab({ inv, templates, save, onPicked }) {
  const current = templates.find((t) => t.code === inv.templateCode);
  const palettes = Object.entries(current?.spec?.palettes || {});
  const toggleLang = (code) => {
    const has = inv.languages.includes(code);
    const next = has ? inv.languages.filter((l) => l !== code) : [...inv.languages, code].slice(0, 5);
    if (next.length) save({ languages: next });
  };
  return (
    <div>
      <h3>Colours</h3>
      <div className="st-chips">
        {palettes.map(([name, cols]) => (
          <button key={name} type="button" className={inv.palette === name ? "on" : ""} onClick={() => save({ palette: name })}>
            <span className="st-swatches">{cols.map((c) => <i key={c} style={{ background: c }} />)}</span> {name}
          </button>
        ))}
      </div>
      <h3>Languages <small className="st-muted">(up to 5; the page uses the first one you pick)</small></h3>
      <div className="st-chips">{LANGUAGES.map(([code, label]) => <button key={code} type="button" className={inv.languages.includes(code) ? "on" : ""} onClick={() => toggleLang(code)}>{label}</button>)}</div>
      <h3>Design</h3>
      <div className="st-tpl-grid">{templates.map((t) => <TemplateCard key={t.code} t={t} selected={t.code === inv.templateCode} onPick={() => { save({ templateCode: t.code, palette: Object.keys(t.spec?.palettes || {})[0] }); onPicked?.(); }} />)}</div>
    </div>
  );
}

function ComposeTab({ inv, templates, save, busy }) {
  const look = lookOf(inv.design);
  const base = paletteOf(templates.find((t) => t.code === inv.templateCode)?.spec, inv.palette);
  const colours = { ...base, ...(look.colours || {}) };
  const [headings, setHeadings] = useState(look.headings);
  const put = (patch) => save({ design: { ...(inv.design || {}), ...patch } });
  const move = (i, by) => {
    const order = [...look.order];
    [order[i], order[i + by]] = [order[i + by], order[i]];
    put({ order });
  };
  const toggle = (k) => put({ hidden: look.hidden.includes(k) ? look.hidden.filter((x) => x !== k) : [...look.hidden, k] });
  const label = Object.fromEntries(SECTIONS);
  useEffect(() => { // load every pair once so each chip shows its own font
    const href = fontsHref(FONT_PAIRS.flatMap(([, p]) => p || []));
    if (href && !document.querySelector(`link[href="${href}"]`)) document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href }));
  }, []);
  return (
    <div>
      <p className="st-muted">Compose the card on top of the design: what shows, in which order, with your own headings, fonts and colours. The preview updates as you go.</p>
      <div className="st-card">
        <h3>Sections</h3>
        <ul className="st-list st-sections">
          {look.order.map((k, i) => (
            <li key={k} className={look.hidden.includes(k) ? "off" : ""}>
              <div><b>{label[k]}</b>
                <input placeholder={`Heading (default: ${label[k]})`} value={headings[k] || ""} maxLength={60}
                  onChange={(e) => setHeadings({ ...headings, [k]: e.target.value })}
                  onBlur={() => (headings[k] || "") !== (look.headings[k] || "") && put({ headings })} /></div>
              <div className="st-actions">
                <button className="st-icon" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button className="st-icon" disabled={busy || i === look.order.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                <button className="st-secondary" disabled={busy} onClick={() => toggle(k)}>{look.hidden.includes(k) ? "Show" : "Hide"}</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="st-card">
        <h3>Fonts</h3>
        <div className="st-chips">
          {FONT_PAIRS.map(([name, pair]) => (
            <button key={name} type="button" className={JSON.stringify(look.fonts) === JSON.stringify(pair) ? "on" : ""}
              style={pair ? { fontFamily: `"${pair[0]}", serif` } : undefined} onClick={() => put({ fonts: pair })}>{name}</button>
          ))}
        </div>
      </div>
      <div className="st-card">
        <h3>Colours</h3>
        <div className="st-row st-colours">
          {[["deep", "Main"], ["accent", "Accent"], ["paper", "Background"]].map(([k, l]) => (
            <label key={k}>{l}<input type="color" value={colours[k]} onChange={(e) => put({ colours: { ...colours, [k]: e.target.value } })} /></label>
          ))}
          {look.colours && <button className="st-link" onClick={() => put({ colours: null })}>Use the design's colours</button>}
        </div>
      </div>
    </div>
  );
}

function AskCreator({ inv, run, busy }) {
  const client = useClient();
  const [request, setRequest] = useState(undefined);
  const [note, setNote] = useState("");
  useEffect(() => { client.creatorRequest(inv.id).then(setRequest).catch(() => setRequest(null)); }, [inv.id]);
  if (request === undefined) return null;
  if (request?.status === "OPEN") {
    return (
      <div className="st-card"><h3>Asked for a creator ✓</h3>
        <p className="st-muted">A creator will pick it up and start building; we'll mail you who. You can keep editing meanwhile.</p>
        <button className="st-link" disabled={busy} onClick={() => run(async () => { await client.cancelCreatorRequest(inv.id); setRequest(null); })}>Cancel the request</button></div>
    );
  }
  if (request?.status === "TAKEN") return <div className="st-card"><h3>{request.takenByName || "A creator"} is making your card</h3><p className="st-muted">You'll see their changes here. You pay and publish when you're happy.</p></div>;
  return (
    <div className="st-card">
      <h3>Stuck? Ask a creator to make it</h3>
      <p className="st-muted">Most couples finish in a few minutes. If you'd rather someone does it, tell us what you'd like and a creator will build it for you. You still pay only when you publish.</p>
      <textarea rows={3} maxLength={1000} placeholder="Wedding date and city, the style you like, anything else" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="st-secondary" disabled={busy} onClick={() => run(async () => setRequest(await client.askCreator(inv.id, note)))}>Ask a creator</button>
    </div>
  );
}

/** Creators (opened from the creator app) see couples who asked for help and take one. */
function CreatorRequests({ onTaken }) {
  const client = useClient();
  const [rows, setRows] = useState(null);
  const { busy, error, run } = useAsync();
  const load = useCallback(() => client.openRequests().then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  if (!rows) return null;
  return (
    <div className="st-card">
      <h3>Couples asking for a creator</h3>
      <Err text={error} />
      {!rows.length && <p className="st-muted">No open requests right now.</p>}
      <ul className="st-list">
        {rows.map((r) => (
          <li key={r.id}>
            <div><b>{r.brideName || "Bride"} & {r.groomName || "Groom"}</b>{r.weddingCity ? ` · ${r.weddingCity}` : ""}
              {r.firstEventAt && <> · {new Date(r.firstEventAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</>}
              {r.note && <><br /><small>{r.note}</small></>}</div>
            <button className="st-primary" disabled={busy} onClick={() => run(async () => { await client.takeRequest(r.id); onTaken(r.invitationId); }).then(load)}>Take this</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TeamTab({ inv, account, run, busy, reload }) {
  const client = useClient();
  const owner = inv.ownerAccountId === account.id;
  const [helper, setHelper] = useState({ email: "", name: "" });
  const [couple, setCouple] = useState({ email: "", name: "", phone: "" });
  const ownerOf = inv.members.find((m) => m.role === "OWNER");
  return (
    <div>
      <div className="st-card">
        <h3>Who works on this card</h3>
        <ul className="st-list">
          {inv.members.map((m) => (
            <li key={m.accountId}>
              <div><b>{m.name || m.email}</b>{m.accountId === account.id ? " (you)" : ""}<br />
                <small className="st-muted">{m.email} · {m.role === "OWNER" ? "the couple: publishes and pays" : "creator: can edit"}</small></div>
              {m.role !== "OWNER" && (owner || m.accountId === account.id) && (
                <button className="st-secondary" disabled={busy} onClick={() => run(async () => { await client.removeMember(inv.id, m.accountId); reload(); })}>
                  {m.accountId === account.id ? "Leave" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
      {owner && !account.creatorUserId && <AskCreator inv={inv} run={run} busy={busy} />}
      {owner && (
        <div className="st-card">
          <h3>Know a creator? Add them</h3>
          <p className="st-muted">Add your creator's email: they sign in with it and can edit this card. Only you pay and publish.</p>
          <form className="st-row" onSubmit={(e) => { e.preventDefault(); run(async () => { await client.addMember(inv.id, helper.email, helper.name); setHelper({ email: "", name: "" }); reload(); }); }}>
            <input type="email" placeholder="Creator's email" value={helper.email} onChange={(e) => setHelper({ ...helper, email: e.target.value })} required />
            <input placeholder="Name (optional)" value={helper.name} onChange={(e) => setHelper({ ...helper, name: e.target.value })} maxLength={120} />
            <button className="st-secondary" disabled={busy}>Add creator</button>
          </form>
        </div>
      )}
      {owner && !inv.publishedAt && (
        <div className="st-card">
          <h3>Made this for a couple? Hand it over</h3>
          <p className="st-muted">The couple becomes the owner: they get a mail, sign in with their email, check the card, pay and publish. You stay on as their creator and can keep editing.</p>
          <form className="st-row" onSubmit={(e) => { e.preventDefault(); run(async () => { await client.handover(inv.id, couple.email, couple.name, couple.phone); reload(); }); }}>
            <input type="email" placeholder="Couple's email" value={couple.email} onChange={(e) => setCouple({ ...couple, email: e.target.value })} required />
            <input placeholder="Name" value={couple.name} onChange={(e) => setCouple({ ...couple, name: e.target.value })} maxLength={120} />
            <input placeholder="Phone" inputMode="tel" value={couple.phone} onChange={(e) => setCouple({ ...couple, phone: e.target.value })} maxLength={16} />
            <button className="st-primary" disabled={busy}>Hand over</button>
          </form>
        </div>
      )}
      {!owner && <p className="st-muted">You're helping {ownerOf?.name || ownerOf?.email || "the couple"}. They publish and pay.</p>}
    </div>
  );
}

function FamilyRows({ label, rows, onChange }) {
  const set = (i, key, value) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  return (
    <fieldset className="st-family">
      <legend>{label}</legend>
      {rows.map((r, i) => (
        <div key={i} className="st-row">
          <input placeholder="Daughter of / Grandson of" value={r.relation} onChange={(e) => set(i, "relation", e.target.value)} />
          <input placeholder="Smt. Anita & Shri Rajesh Sharma" value={r.name} onChange={(e) => set(i, "name", e.target.value)} />
          <button type="button" className="st-icon" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Remove">×</button>
        </div>
      ))}
      <button type="button" className="st-link" onClick={() => onChange([...rows, { relation: "", name: "" }])}>+ Add a family line</button>
    </fieldset>
  );
}

function CoupleTab({ inv, save, busy }) {
  const [f, setF] = useState({ brideName: inv.brideName || "", groomName: inv.groomName || "", brideFamily: inv.brideFamily || [], groomFamily: inv.groomFamily || [], story: inv.story || "", hashtag: inv.hashtag || "", weddingCity: inv.weddingCity || "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const clean = (rows) => rows.filter((r) => r.relation.trim() && r.name.trim());
  // Saved whenever they leave a field (and on Save), so "Next" or another tab never loses what they typed.
  const payload = () => ({ ...f, brideFamily: clean(f.brideFamily), groomFamily: clean(f.groomFamily) });
  const saved = useRef(JSON.stringify(payload()));
  const saveIfChanged = () => {
    const next = JSON.stringify(payload());
    if (next === saved.current) return;
    saved.current = next;
    save(payload());
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); saved.current = JSON.stringify(payload()); save(payload()); }} onBlur={saveIfChanged}>
      <div className="st-row">
        <label>Bride's name<input value={f.brideName} onChange={set("brideName")} maxLength={80} /></label>
        <label>Groom's name<input value={f.groomName} onChange={set("groomName")} maxLength={80} /></label>
      </div>
      <FamilyRows label="Bride's family" rows={f.brideFamily} onChange={(v) => setF({ ...f, brideFamily: v })} />
      <FamilyRows label="Groom's family" rows={f.groomFamily} onChange={(v) => setF({ ...f, groomFamily: v })} />
      <label>Your story <small className="st-muted">(optional)</small><textarea rows={4} value={f.story} onChange={set("story")} maxLength={2000} /></label>
      <div className="st-row">
        <label>Hashtag<input value={f.hashtag} onChange={set("hashtag")} maxLength={60} placeholder="#PriyaKiRahul" /></label>
        <label>City<input value={f.weddingCity} onChange={set("weddingCity")} maxLength={60} /></label>
      </div>
      <button className="st-primary" disabled={busy}>Save</button>
    </form>
  );
}

/** Venue on Google Maps: a live map from the name and address as they type, a button to find the
 * exact place, and an optional pasted link (a shared pin) that wins over the search. */
/** Search the venue as they type and pick it: its name, address and exact pin fill in (venueSearch.js). */
function VenueSearch({ onPick }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState(null);
  useEffect(() => {
    const url = placeSearchUrl(text);
    if (!url) { setFound(null); return undefined; }
    const ctl = new AbortController();
    const t = setTimeout(() => fetch(url, { signal: ctl.signal }).then((r) => r.json()).then((a) => setFound(venuesFrom(a))).catch(() => {}), 350);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [text]);
  return (
    <div className="st-venue-search">
      <label>Find the venue <small className="st-muted">(type its name and city, then pick it)</small>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Taj Palace, New Delhi" autoComplete="off" /></label>
      {found && (
        <ul className="st-venue-results" role="listbox" aria-label="Venues found">
          {found.map((v) => (
            <li key={v.mapUrl + v.venueName}><button type="button" role="option" aria-selected="false"
              onClick={() => { onPick(v); setText(""); setFound(null); }}>
              <b>{v.venueName}</b><small>{v.venueAddress}</small></button></li>
          ))}
          {!found.length && <li className="st-muted st-small">Nothing found. Try the venue's name with its city, or type it below.</li>}
        </ul>
      )}
    </div>
  );
}

function VenuePicker({ f, set }) {
  const maps = mapsFor(f);
  return (
    <div className="st-venue">
      {maps?.embed && <iframe title="Venue map" src={maps.embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
      <div className="st-row">
        <label>Google Maps link <small className="st-muted">(optional: paste the pin you share on WhatsApp)</small>
          <input type="url" value={f.mapUrl} onChange={set("mapUrl")} placeholder="https://maps.app.goo.gl/…" /></label>
      </div>
      {maps && <a className="st-link" href={maps.open} target="_blank" rel="noopener noreferrer">Find on Google Maps ↗</a>}
      <p className="st-muted st-small">Guests see this map and a directions button on the invitation.</p>
    </div>
  );
}

const emptyEvent = { type: "WEDDING", title: "", date: "", time: "19:00", venueName: "", venueAddress: "", mapUrl: "", dressCode: "", note: "" };
/** Ready-made tag lines per function; the couple can also write their own. Saved as the event's note. */
const TAGLINES = {
  HALDI: ["Let the colours of love begin", "A splash of haldi, a lot of love"],
  MEHNDI: ["Henna, laughter and love", "Every pattern tells our story"],
  SANGEET: ["An evening of music and dance", "Let's dance into forever"],
  WEDDING: ["Two hearts, one soul", "Together with our families", "Shubh Vivah"],
  RECEPTION: ["Celebrate with us", "An evening of love, food and dance"],
  OTHER: ["Join us to celebrate"],
};
const OWN = "__own__";
const MAX_PHOTOS = 10;

function TaglinePicker({ type, value, onChange }) {
  const options = TAGLINES[type] || TAGLINES.OTHER;
  const [own, setOwn] = useState(Boolean(value) && !options.includes(value));
  return (
    <label>Tag line <small className="st-muted">(optional)</small>
      <select value={own ? OWN : value} onChange={(e) => {
        const v = e.target.value;
        setOwn(v === OWN);
        onChange(v === OWN ? "" : v);
      }}>
        <option value="">No tag line</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        <option value={OWN}>Write my own…</option>
      </select>
      {own && <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={120} placeholder="Your own line" autoFocus />}
    </label>
  );
}
const fmtWhen = (iso) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function EventsTab({ inv, reload, run, busy }) {
  const client = useClient();
  const [f, setF] = useState(emptyEvent);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const move = (i, by) => {
    const ids = inv.events.map((x) => x.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    run(async () => { await client.reorderEvents(inv.id, ids); reload(); });
  };
  const add = (e) => {
    e.preventDefault();
    const label = EVENT_TYPES.find(([v]) => v === f.type)?.[1];
    run(async () => {
      await client.addEvent(inv.id, {
        type: f.type, title: f.title || label, startsAt: `${f.date}T${f.time}:00+05:30`,
        venueName: f.venueName || null, venueAddress: f.venueAddress || null, mapUrl: f.mapUrl || null, dressCode: f.dressCode || null, note: f.note || null,
      });
      setF(emptyEvent); reload();
    });
  };
  return (
    <div>
      <ul className="st-list">
        {inv.events.map((e, i) => (
          <li key={e.id}>
            <div><span className="st-tag">{e.type.toLowerCase()}</span> <b>{e.title}</b>{e.note && <> · <i>{e.note}</i></>}<br /><small>{fmtWhen(e.startsAt)}{e.venueName ? ` · ${e.venueName}` : ""}</small></div>
            <span className="st-row-actions">
              <button className="st-icon" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button className="st-icon" disabled={busy || i === inv.events.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
              <button className="st-icon" onClick={() => run(async () => { await client.deleteEvent(inv.id, e.id); reload(); })} aria-label="Delete">×</button>
            </span>
          </li>
        ))}
        {inv.events.length > 1 && <li className="st-muted st-small">Guests see the functions in this order. Use ↑ ↓ to change it.</li>}
        {!inv.events.length && <li className="st-muted">No functions yet. Add Haldi, Mehndi, Sangeet, the wedding and the reception, each with its own date.</li>}
      </ul>
      <form onSubmit={add} className="st-card">
        <h3>Add a function</h3>
        <div className="st-row">
          <label>Type<select value={f.type} onChange={set("type")}>{EVENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Event name<input value={f.title} onChange={set("title")} placeholder={EVENT_TYPES.find(([v]) => v === f.type)?.[1]} maxLength={80} /></label>
        </div>
        <div className="st-row">
          <label>Date<input type="date" value={f.date} onChange={set("date")} required /></label>
          <label>Time (IST)<input type="time" value={f.time} onChange={set("time")} required /></label>
        </div>
        <TaglinePicker key={f.type} type={f.type} value={f.note} onChange={(note) => setF({ ...f, note })} />
        <VenueSearch onPick={(v) => setF({ ...f, ...v })} />
        <label>Venue<input value={f.venueName} onChange={set("venueName")} maxLength={120} /></label>
        <label>Address<input value={f.venueAddress} onChange={set("venueAddress")} maxLength={300} /></label>
        <VenuePicker f={f} set={set} />
        <div className="st-row">
          <label>Dress code<input value={f.dressCode} onChange={set("dressCode")} maxLength={120} placeholder="Shades of yellow" /></label>
        </div>
        <button className="st-primary" disabled={busy}>Add function</button>
      </form>
    </div>
  );
}

function PhotosTab({ inv, reload, run, busy, save }) {
  const client = useClient();
  const [kind, setKind] = useState("COUPLE");
  const photos = inv.media.filter((m) => m.kind !== "VIDEO" && m.kind !== "MUSIC");
  const uploaded = inv.media.filter((m) => m.kind === "COUPLE" || m.kind === "MEMORY").length;
  const room = Math.max(0, MAX_PHOTOS - uploaded);
  const upload = (files) => run(async () => {
    for (const file of files.slice(0, room)) await client.upload(inv.id, kind, file, false);
    reload();
  });
  return (
    <div>
      <div className="st-card">
        <div className="st-chips">
          {[["COUPLE", "Couple photos"], ["MEMORY", "Memories"]].map(([v, l]) => <button key={v} type="button" className={kind === v ? "on" : ""} onClick={() => setKind(v)}>{l}</button>)}
        </div>
        <p className="st-muted st-small">Your journey together: up to {MAX_PHOTOS} of your own photos. {uploaded} of {MAX_PHOTOS} added.</p>
        <p className="st-muted st-small">Tap "Make hero picture" on the photo that should sit at the centre of your card (otherwise the first photo is used).</p>
        <label className="st-drop">
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { upload([...e.target.files]); e.target.value = ""; }} disabled={busy || !room} />
          {busy ? "Uploading…" : room ? `Choose photos (up to ${room} more; JPG, PNG or WebP, 10 MB each)` : `All ${MAX_PHOTOS} photos added. Delete one to add another.`}
        </label>
      </div>
      <div className="st-photos">
        {photos.map((m) => (
          <figure key={m.id} className={inv.coverMediaId === m.id ? "cover" : ""}>
            <img src={m.url} alt="" loading="lazy" />
            <figcaption>
              <span className="st-tag">{m.kind.toLowerCase()}</span>
              <button className="st-link" onClick={() => save({ coverMediaId: m.id })}>{inv.coverMediaId === m.id ? "★ Hero picture" : "Make hero picture"}</button>
              <button className="st-icon" onClick={() => run(async () => { await client.deleteMedia(inv.id, m.id); reload(); })} aria-label="Delete">×</button>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

/** Adding guests the quick way: from the phone's contacts, one by one with Enter (it stays on the
 * name box for the next), or a pasted list in any shape. Never more than the plan takes. */
function GuestAdder({ inv, guests, personal, run, busy, after }) {
  const client = useClient();
  const [g, setG] = useState({ name: "", phone: "" });
  const [groupId, setGroupId] = useState("");
  const [partySize, setPartySize] = useState(1);
  const [pasted, setPasted] = useState("");
  const [note, setNote] = useState("");
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const room = roomFor(guests.length, personal ? Infinity : FREE_GUEST_LIMIT);
  const batch = parseList(pasted, guests);
  const add = (list) => {
    const take = list.slice(0, room === Infinity ? list.length : room);
    if (!take.length) return;
    run(async () => {
      await client.addGuests(inv.id, take.map((x) => ({ ...x, groupId: groupId || null, partySize: Number(partySize) || 1 })));
      setNote(take.length < list.length ? `Added ${take.length} ✓ The free card holds ${FREE_GUEST_LIMIT} guests.` : `Added ${take.length} ✓`);
      after();
    });
  };
  const pickContacts = async () => {
    try { add(fromContacts(await navigator.contacts.select(["name", "tel"], { multiple: true }), guests)); } catch { /* closed the picker */ }
  };
  const quickAdd = (e) => {
    e.preventDefault();
    const one = { name: g.name.trim(), phone: cleanPhone(g.phone) || g.phone.trim() };
    if (!one.name) return;
    add([one]);
    setG({ name: "", phone: "" });
    nameRef.current?.focus();
  };
  return (
    <div className="st-card st-adder">
      <div className="st-adder-head">
        <h3>Add your guests</h3>
        <span className="st-room">{room === Infinity ? `${guests.length} added · no limit` : `${guests.length} of ${FREE_GUEST_LIMIT} · ${room} more`}</span>
      </div>
      {room === 0 ? (
        <p className="st-error">The free card holds {FREE_GUEST_LIMIT} guests. {PLAN_NAMES.GUESTS} takes any number.</p>
      ) : (
        <>
          {canPickContacts() && <button type="button" className="st-primary st-wide-btn" disabled={busy} onClick={pickContacts}>📇 Add from my phone's contacts</button>}
          <form className="st-quick" onSubmit={quickAdd}>
            <input ref={nameRef} placeholder="Guest's name" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} required maxLength={120} autoComplete="off" enterKeyHint="next"
              onKeyDown={(e) => { if (e.key === "Enter" && g.name.trim()) { e.preventDefault(); phoneRef.current?.focus(); } }} />
            <input ref={phoneRef} placeholder="WhatsApp number" inputMode="tel" value={g.phone} onChange={(e) => setG({ ...g, phone: e.target.value })} maxLength={20} autoComplete="off" enterKeyHint="done" />
            <button className="st-secondary" disabled={busy || !g.name.trim()}>+ Add</button>
          </form>
          <p className="st-muted st-small">Type a name and number, press Enter, and type the next.</p>
          {note && <p className="st-ok" role="status">{note}</p>}
          <details className="st-more">
            <summary>Paste a list (from WhatsApp, Excel or your notes)</summary>
            <textarea rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={"One guest per line, name and number in any order:\nNeha Sharma 98333 33333\nMama ji, +91 98765 43210\nDadi"} />
            <button type="button" className="st-primary" disabled={busy || !batch.length} onClick={() => { add(batch); setPasted(""); }}>
              {batch.length ? `Add ${batch.length} ${batch.length === 1 ? "guest" : "guests"}` : "Add guests"}
            </button>
            {batch.length > room && <p className="st-muted st-small">Only the first {room} fit on the free card.</p>}
          </details>
          <div className="st-adder-opts">
            <label>Group<select value={groupId} onChange={(e) => setGroupId(e.target.value)}><option value="">No group</option>{inv.groups.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>People each<input type="number" min="1" max="20" value={partySize} onChange={(e) => setPartySize(e.target.value)} /></label>
          </div>
        </>
      )}
    </div>
  );
}

function GuestsTab({ inv, reload, run, busy, seeAs, pricing }) {
  const client = useClient();
  const [guests, setGuests] = useState([]);
  const [group, setGroup] = useState({ name: "", eventIds: [] });
  const load = useCallback(() => client.guests(inv.id).then(setGuests).catch(() => {}), [inv.id]);
  useEffect(() => { load(); }, [load]);
  const groupName = (id) => inv.groups.find((x) => x.id === id)?.name || "—";
  const toggle = (id) => setGroup({ ...group, eventIds: group.eventIds.includes(id) ? group.eventIds.filter((x) => x !== id) : [...group.eventIds, id] });
  // Each guest's own card on a paid plan; on the free card everyone gets the shared card at its link.
  const live = inv.status === "PUBLISHED";
  const cardFor = (guest) => guest.personalUrl || (live ? inv.url : null);
  const shareText = (guest) => encodeURIComponent(`Namaste ${guest.name}! ${inv.brideName?.split(" ")[0]} & ${inv.groomName?.split(" ")[0]} invite you to their wedding: ${cardFor(guest)}`);
  const waLink = (guest) => {
    const digits = (guest.phone || "").replace(/\D/g, "");
    const to = digits.length === 10 ? "91" + digits : digits; // Indian numbers saved without the country code
    return `https://wa.me/${to}?text=${shareText(guest)}`;
  };
  // Opens their own mail app with the guest's personal link written in (nothing is sent from our servers).
  const mailLink = (guest) => `mailto:${encodeURIComponent(guest.email)}?subject=${encodeURIComponent(`Invitation: ${inv.brideName || ""} & ${inv.groomName || ""}`)}&body=${shareText(guest)}`;
  const sent = (guest) => { if (!guest.sentAt) client.markSent(inv.id, guest.id).then(load).catch(() => {}); };
  const next = guests.find((x) => cardFor(x) && !x.sentAt);
  const download = () => run(async () => {
    const text = await client.exportCsv(inv.id);
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "guests.csv" }).click();
    URL.revokeObjectURL(url);
  });
  return (
    <div>
      <GuestAdder inv={inv} guests={guests} personal={planIncludes(inv.plan, "GUESTS")} run={run} busy={busy} after={() => { load(); reload(); }} />
      <details className="st-card st-more st-groups">
        <summary>Groups: who's invited to which function <small className="st-muted">(optional; no groups = everyone to all)</small></summary>
        <ul className="st-list">
          {inv.groups.map((x) => (
            <li key={x.id}><div><b>{x.name}</b> · {x.guestCount} guests<br /><small>{x.eventIds.length ? inv.events.filter((e) => x.eventIds.includes(e.id)).map((e) => e.title).join(", ") : "All functions"}</small></div>
              <button className="st-icon" onClick={() => run(async () => { await client.deleteGroup(inv.id, x.id); reload(); })} aria-label="Delete">×</button></li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await client.createGroup(inv.id, group); setGroup({ name: "", eventIds: [] }); reload(); }); }}>
          <input placeholder="Office friends, Mama ji's family…" value={group.name} onChange={(e) => setGroup({ ...group, name: e.target.value })} required maxLength={60} />
          <div className="st-chips">{inv.events.map((e) => <button key={e.id} type="button" className={group.eventIds.includes(e.id) ? "on" : ""} onClick={() => toggle(e.id)}>{e.title}</button>)}</div>
          <button className="st-secondary" disabled={busy}>Add group</button>
        </form>
      </details>
      <div className="st-toolbar"><b>{guests.length} {guests.length === 1 ? "guest" : "guests"}{planIncludes(inv.plan, "GUESTS") ? "" : ` of ${FREE_GUEST_LIMIT}`}</b><button className="st-link" onClick={download}>Download CSV</button></div>
      {inv.status !== "PUBLISHED" && guests.length > 0 && <p className="st-muted">Each guest gets a personal link once you publish.</p>}
      {!planIncludes(inv.plan, "GUESTS") && (
        <div className="st-card st-upsell"><b>Personal cards come with the guest tool{pricing?.plansPaise?.GUESTS ? ` (${rupees(pricing.plansPaise.GUESTS)} plan)` : ""}</b>
          <p className="st-muted">Each guest gets their own card with their name and only their functions, sent from here on WhatsApp, and you see who opened and replied. {inv.plan ? "Add it from the Publish tab." : "Choose it when you publish."} You can build the list now, and tap "See their card" to see what each guest will get.</p></div>
      )}
      {live && guests.length > 0 && (
        <div className="st-card st-send">
          <div className="st-stats">
            <span><b>{guests.filter((x) => x.sentAt).length}</b> sent</span>
            <span><b>{guests.filter((x) => x.openedAt).length}</b> opened</span>
            <span><b>{guests.filter((x) => x.rsvps.length).length}</b> replied</span>
          </div>
          {next ? (
            <>
              <p>Next: <b>{next.name}</b>{next.phone ? ` · ${next.phone}` : " (no phone: you'll pick the chat in WhatsApp)"}</p>
              <a className="st-wa" href={waLink(next)} target="_blank" rel="noopener noreferrer" onClick={() => sent(next)}>Send on WhatsApp</a>
              <p className="st-muted">{planIncludes(inv.plan, "GUESTS") ? "Each guest gets their own card with their name and only the functions they're invited to." : "Each guest gets your card at its link."} Tap, send in WhatsApp, come back and tap again for the next one.</p>
            </>
          ) : <p className="st-ok">✓ Everyone has their card.</p>}
        </div>
      )}
      <ul className="st-list">
        {guests.map((x) => (
          <li key={x.id}>
            <div><b>{x.name}</b> {x.partySize > 1 ? `+${x.partySize - 1}` : ""} <small className="st-muted">{groupName(x.groupId)}</small>
              <br /><small>{x.rsvps.map((r) => `${inv.events.find((e) => e.id === r.eventId)?.title || ""}: ${r.answer.toLowerCase()}`).join(" · ") || "No reply yet"}</small></div>
            <div className="st-actions">
              {cardFor(x) && <small className="st-muted">{x.openedAt ? "opened" : x.sentAt ? "sent" : ""}</small>}
              {cardFor(x) && <a className="st-wa" href={waLink(x)} target="_blank" rel="noopener noreferrer" onClick={() => sent(x)}>WhatsApp</a>}
              {cardFor(x) && x.email && <a className="st-link" href={mailLink(x)} onClick={() => sent(x)}>Email</a>}
              {cardFor(x) && <button className="st-link" onClick={() => navigator.clipboard?.writeText(cardFor(x))}>Copy link</button>}
              <button className="st-link" onClick={() => seeAs({ name: x.name, partySize: x.partySize, eventIds: inv.groups.find((g) => g.id === x.groupId)?.eventIds || [] })}>See their card</button>
              <button className="st-icon" onClick={() => run(async () => { await client.deleteGuest(inv.id, x.id); load(); reload(); })} aria-label="Delete">×</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const MUSIC_IDEAS = [
  "Soft shehnai and sitar, joyful and warm, Indian wedding celebration",
  "Romantic Bollywood-style instrumental with gentle strings and tabla",
  "Festive dhol and nadaswaram, bright and celebratory",
  "Calm flute and santoor, elegant and graceful",
];

/** The card's song: plays while guests open the card and move through it. Anyone can upload their
 * own; a creator can have one made with AI, charged to their creator account like any AI music, and
 * the track is copied onto the card. */
/** A song that came back as a data: URL, as a file to upload; null for a hosted link. */
export async function songFile(audioUrl) {
  const match = /^data:(audio\/[a-z0-9.+-]+);base64,/i.exec(audioUrl || "");
  if (!match) return null;
  const blob = await (await fetch(audioUrl)).blob();
  const ext = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/wav": "wav", "audio/ogg": "ogg", "audio/aac": "aac" }[match[1].toLowerCase()] || "mp3";
  return new File([blob], `ai-song.${ext}`, { type: match[1].toLowerCase() });
}

function MusicTab({ inv, run, busy, reload }) {
  const client = useClient();
  const music = inv.media.find((m) => m.kind === "MUSIC");
  const canMake = client.role === StudioRole.CREATOR;
  const [makeMusic] = useMakeCardMusicMutation();
  const [prompt, setPrompt] = useState(MUSIC_IDEAS[0]);
  const [making, setMaking] = useState(false);
  const [note, setNote] = useState("");
  const fileRef = useRef(null);

  const upload = (file) => file && run(async () => { await client.uploadMusic(inv.id, file); await reload(); });
  const make = async () => {
    setMaking(true); setNote("");
    try {
      const made = await makeMusic({ prompt: prompt.trim().slice(0, 400), durationSeconds: 60 }).unwrap();
      if (!made?.audioUrl) { setNote("The music came back empty. Try again."); return; }
      // The music model answers either with a hosted link (fal.media, copied by the server) or with
      // the song itself as a data: URL (ElevenLabs), which goes up like any song they upload.
      const song = await songFile(made.audioUrl);
      await run(async () => { await (song ? client.uploadMusic(inv.id, song) : client.importMusic(inv.id, made.audioUrl)); await reload(); });
    } catch (err) {
      setNote(err?.message || "Couldn't make the song. Check your wallet and try again.");
    } finally {
      setMaking(false);
    }
  };

  return (
    <div>
      <p className="st-muted">A song that starts when guests open the card and keeps playing as they move through it. They can mute it any time.</p>
      {music ? (
        <div className="st-card">
          <h3>Your card's song</h3>
          <audio controls src={music.url} style={{ width: "100%" }} />
          <button type="button" className="st-link" disabled={busy} onClick={() => run(async () => { await client.removeMusic(inv.id); await reload(); })}>Remove song</button>
        </div>
      ) : <p className="st-muted st-small">No song yet.</p>}
      {!canMake && <CardSong inv={inv} reload={reload} />}
      {canMake && (
        <div className="st-card">
          <h3>Make a song with AI</h3>
          <div className="st-chips">{MUSIC_IDEAS.map((m) => <button key={m} type="button" className={prompt === m ? "on" : ""} onClick={() => setPrompt(m)}>{m.split(",")[0]}</button>)}</div>
          <textarea rows={2} value={prompt} maxLength={400} onChange={(e) => setPrompt(e.target.value)} />
          <button type="button" className="st-primary" disabled={making || busy || !prompt.trim()} onClick={make}>{making ? "Making the song… (about a minute)" : music ? "Make a new song" : "Make the song"}</button>
          <p className="st-muted st-small">One minute of music, instrumental. Charged to your creator account like any AI music.</p>
        </div>
      )}
      <div className="st-card">
        <h3>{canMake ? "Or use your own song" : "Use your own song"}</h3>
        <input ref={fileRef} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/aac,audio/ogg,.mp3,.m4a,.wav,.aac,.ogg" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="st-secondary" disabled={busy} onClick={() => fileRef.current?.click()}>Upload a song (MP3, M4A or WAV, up to 15 MB)</button>
        <p className="st-muted st-small">Use music you have the right to share.</p>
      </div>
      {note && <p className="st-error" role="alert">{note}</p>}
    </div>
  );
}

/** A couple's AI song: it comes with the card video + AI song plan (no wallet). The server makes it in
 * the background, puts it on the card, and we look every few seconds until it is there. */
function CardSong({ inv, reload }) {
  const client = useClient();
  const [song, setSong] = useState(null);
  const [prompt, setPrompt] = useState(MUSIC_IDEAS[0]);
  const [note, setNote] = useState("");
  const included = planIncludes(inv.plan, "VIDEO_MUSIC");
  useEffect(() => { if (included) client.song(inv.id).then(setSong).catch(() => {}); }, [inv.id, included]);
  useEffect(() => {
    if (song?.status !== "MAKING") return undefined;
    const t = setInterval(() => client.song(inv.id).then((s) => { setSong(s); if (s.status !== "MAKING") reload(); }).catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [song?.status, inv.id]);
  if (!included) {
    return <div className="st-card st-upsell"><b>Have a song made for you with AI</b><p className="st-muted">It comes with {PLAN_NAMES.VIDEO_MUSIC}: your card as a video, guest management and up to 5 AI songs. Choose it on the Publish tab.</p></div>;
  }
  const make = async () => {
    setNote("");
    try { setSong(await client.makeSong(inv.id, prompt.trim().slice(0, 400))); } catch (err) { setNote(err?.message || "Couldn't start the song. Try again."); }
  };
  const making = song?.status === "MAKING";
  return (
    <div className="st-card">
      <h3>Make a song with AI</h3>
      <div className="st-chips">{MUSIC_IDEAS.map((m) => <button key={m} type="button" className={prompt === m ? "on" : ""} onClick={() => setPrompt(m)}>{m.split(",")[0]}</button>)}</div>
      <textarea rows={2} value={prompt} maxLength={400} onChange={(e) => setPrompt(e.target.value)} />
      <button type="button" className="st-primary" disabled={making || !song || song.songsLeft < 1 || !prompt.trim()} onClick={make}>{making ? "Making your song… (about a minute)" : `Make my song · ${song?.songsLeft ?? 0} left`}</button>
      {song?.status === "FAILED" && song.error && <p className="st-error" role="alert">{song.error}</p>}
      {note && <p className="st-error" role="alert">{note}</p>}
      <p className="st-muted st-small">One minute of instrumental music; it becomes your card's song.</p>
    </div>
  );
}

/** The card's details for the creator app's AI wedding video quote form (WeddingVideoQuote). */
export function quoteCardOf(inv) {
  const first = inv.events.find((e) => e.type === "WEDDING") || inv.events[0];
  return {
    bride: inv.brideName || "", groom: inv.groomName || "", city: inv.weddingCity || "",
    date: first ? new Date(first.startsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : "",
    functions: inv.events.map((e) => e.title).join(", "),
  };
}

/** Opens the AI wedding video quote with a card's details (set by the page). */
const QuoteVideo = createContext(null);

/**
 * The card as a video: the couple's own card playing itself (envelope, then a slow scroll to the
 * RSVP) with their words on top and the card's song under it. Editing is free; it is paid once
 * through Razorpay (no AI, so never the wallet), then made in a few minutes and downloaded.
 */
/** The video's song, right here: the card's saved song plays; with none (or to change it), upload one
 * without leaving the tab. Making one with AI stays in the Music tab. */
function VideoSong({ inv, song, run, busy, reload, goTo }) {
  const client = useClient();
  const fileRef = useRef(null);
  const upload = (file) => file && run(async () => { await client.uploadMusic(inv.id, file); await reload(); });
  return (
    <div className="st-card st-cv-song">
      <h3>Song</h3>
      {song
        ? <><p className="st-muted st-small">Your card's song plays under the video:</p><audio key={song.id} controls src={song.url} preload="metadata" style={{ width: "100%" }} /></>
        : <p className="st-muted st-small">No song yet, so the video would be silent. Upload one here.</p>}
      <input ref={fileRef} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/aac,audio/ogg,.mp3,.m4a,.wav,.aac,.ogg" hidden
        onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="st-actions">
        <button type="button" className={song ? "st-secondary" : "st-primary"} disabled={busy} onClick={() => fileRef.current?.click()}>{song ? "Change song" : "Upload a song (MP3 / M4A)"}</button>
        <button type="button" className="st-link" onClick={() => goTo("music")}>Make one with AI →</button>
      </div>
      <p className="st-muted st-small">Up to 15 MB. Use music you have the right to share.</p>
    </div>
  );
}

function VideoTab({ inv, run, busy, reload, goTo }) {
  const client = useClient();
  const quoteVideo = useContext(QuoteVideo);
  const [video, setVideo] = useState(null);
  const [captions, setCaptions] = useState([]);
  const [saved, setSaved] = useState(true);
  const [note, setNote] = useState("");
  const [jobs, setJobs] = useState([]);
  const keepPreview = (v) => setVideo((old) => ({ ...v, previewUrl: v.previewUrl || old?.previewUrl || null }));
  const load = useCallback(() => client.cardVideo(inv.id).then((v) => { keepPreview(v); setCaptions(v.captions || []); setSaved(true); }), [inv.id]);
  useEffect(() => {
    load().catch((e) => setNote(e.message || "Couldn't open the video editor."));
    client.videos(inv.id).then(setJobs).catch(() => {}); // videos ordered before, still shown
  }, [load]);
  // While it is being made, look again every few seconds.
  useEffect(() => {
    if (video?.status !== "QUEUED") return undefined;
    const t = setInterval(() => client.cardVideo(inv.id).then(keepPreview).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [video?.status, inv.id]);

  const quote = client.role === StudioRole.CREATOR && quoteVideo && (
    <div className="st-card st-share">
      <h3>Complete AI wedding film for this couple</h3>
      <p className="st-muted st-small">Quote one full video made from their photos: their names, date and functions are filled in for you. You get a pay link to send them.</p>
      <button type="button" className="st-primary" onClick={() => quoteVideo(quoteCardOf(inv))}>Quote &amp; send pay link</button>
    </div>
  );
  if (!video) return <div>{note ? <p className="st-error" role="alert">{note}</p> : <p className="st-muted">Opening the video editor…</p>}{quote}</div>;

  const song = inv.media.find((m) => m.kind === "MUSIC");
  const clean = cleanCaptions(captions);
  const edit = (list) => { setCaptions(list); setSaved(false); };
  const setAt = (i, key, value) => edit(captions.map((x, j) => (j === i ? { ...x, [key]: value } : x)));
  const saveIfChanged = async () => { if (!saved) { keepPreview(await client.saveCardVideo(inv.id, clean)); setSaved(true); } };
  const make = async () => { await saveIfChanged(); keepPreview(await client.makeCardVideo(inv.id)); };
  // The video comes with the video plans: a card with no plan chooses one when it publishes; a card
  // on a plan moves up to card video for the difference.
  const pay = () => {
    if (!inv.plan) { sessionStorage.setItem(WANT_VIDEO_KEY, "1"); goTo("publish"); return; }
    run(async () => {
      await saveIfChanged();
      const result = await payWith(client, await client.checkout(inv.id, PaymentPurpose.UPGRADE, "VIDEO"));
      if (result) { await reload(); await load(); } // the video already made becomes downloadable
    });
  };

  return (
    <div className="st-cv">
      <p className="st-muted">The card as a video for WhatsApp status and family groups: it opens from its envelope and moves through the photos, functions and RSVP, with your words on screen and the card's song. Edit it free; pay only to make and download it.</p>
      <div className="st-cv-grid">
        <CardVideoPhone previewUrl={video.previewUrl} captions={clean} songUrl={song?.url} mark={video.paid ? null : "Preview"} />
        <div>
          <div className="st-card">
            <h3>Words on the video</h3>
            <p className="st-muted st-small">Each line shows from the second you choose, for as long as you choose. Press Replay under the phone to see them.</p>
            {captions.map((c, i) => (
              <div key={i} className="st-cv-row">
                <input value={c.text} maxLength={MAX_CAPTION_CHARS} placeholder="Your words" aria-label={`Line ${i + 1}`} onChange={(e) => setAt(i, "text", e.target.value)} />
                <label>from <input type="number" min="0" max="60" step="0.5" value={c.at} onChange={(e) => setAt(i, "at", Number(e.target.value))} /> s</label>
                <label>for <input type="number" min="1" max="10" step="0.5" value={c.for} onChange={(e) => setAt(i, "for", Number(e.target.value))} /> s</label>
                <button type="button" className="st-link" onClick={() => edit(captions.filter((_, j) => j !== i))} aria-label={`Remove line ${i + 1}`}>Remove</button>
              </div>
            ))}
            {captions.length < MAX_CAPTIONS && (
              <div className="st-chips">
                {captionIdeas(inv, captions).map((idea) => <button key={idea.text} type="button" onClick={() => edit([...captions, idea])}>+ {idea.text}</button>)}
                <button type="button" onClick={() => edit([...captions, { text: "", at: nextStart(captions), for: 3 }])}>+ Your own words</button>
              </div>
            )}
            <button type="button" className="st-secondary" disabled={busy || saved} onClick={() => run(saveIfChanged)}>{saved ? "Saved" : "Save words"}</button>
          </div>

          <VideoSong inv={inv} song={song} run={run} busy={busy} reload={reload} goTo={goTo} />

          <div className="st-card">
            {video.status === "QUEUED" && (
              <p role="status"><span className="st-tag st-queued">making</span> Making your video: about {video.waitSeconds > 75 ? `${Math.round(video.waitSeconds / 60)} minutes` : "a minute"}. {video.notifyEmail ? `We'll email ${video.notifyEmail} when it's ready. ` : ""}You can leave this page.</p>
            )}
            {video.status === "FAILED" && <p className="st-error" role="alert">{video.error}</p>}
            {video.status === "DONE" && video.videoUrl && (
              <>
                <h3>The video is ready</h3>
                <video src={video.videoUrl} controls playsInline className="st-video" controlsList={video.paid ? undefined : "nodownload"} />
                {video.paid
                  ? <a className="st-primary st-cv-download" href={video.downloadUrl} download="wedding-invitation-video.mp4">Download for WhatsApp</a>
                  : <button type="button" className="st-primary" disabled={busy} onClick={pay}>{inv.plan ? `Pay ${rupees(video.pricePaise)} & download` : "Choose the video plan to download"}</button>}
              </>
            )}
            {video.status !== "QUEUED" && (
              <>
                {video.status !== "DONE" && <h3>Make the video</h3>}
                {video.status !== "DONE" && <p className="st-muted st-small">720p vertical MP4, about 30 seconds, made in about a minute. Make it and watch it free; pay only to download it.</p>}
                {!song && <p className="st-muted st-small">No song yet, so it would be silent. <button type="button" className="st-link" onClick={() => goTo("music")}>Add a song first</button></p>}
                {video.rendersLeft > 0
                  ? <button type="button" className={video.status === "DONE" ? "st-secondary" : "st-primary"} disabled={busy} onClick={() => run(make)}>
                      {video.status === "DONE" ? "Make it again with my changes" : video.status === "FAILED" ? "Try again" : "Make the video · free"} · {video.rendersLeft} left
                    </button>
                  : !video.paid && <p className="st-muted st-small">The free makes are used. Pay to download it and make it again.</p>}
              </>
            )}
          </div>
          {note && <p className="st-error" role="alert">{note}</p>}
          {jobs.length > 0 && (
            <div className="st-card">
              <h3>Videos ordered before</h3>
              <ul className="st-jobs">
                {jobs.map((j) => (
                  <li key={j.id}>
                    <b>{j.templateCode}</b> <span className={`st-tag st-${j.status.toLowerCase()}`}>{j.status.toLowerCase()}</span>
                    {j.error && <small className="st-muted"> {j.error} (refunded)</small>}
                    {j.output && <video src={j.output.url} controls playsInline className="st-video" />}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {quote}
        </div>
      </div>
    </div>
  );
}

/** The card playing itself in a phone, the words over it and the song under it, in step. */
function CardVideoPhone({ previewUrl, captions, songUrl, mark }) {
  const [round, setRound] = useState(0);
  const [second, setSecond] = useState(-1);
  const audio = useRef(null);
  const frame = useRef(null);
  useEffect(() => {
    let started = 0;
    let timer = 0;
    const onMessage = (e) => {
      if (e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "card-video-start") {
        started = performance.now();
        clearInterval(timer);
        timer = setInterval(() => setSecond((performance.now() - started) / 1000), 100);
        if (audio.current) { audio.current.currentTime = 0; audio.current.play().catch(() => { /* needs a tap first */ }); }
      }
      if (e.data?.type === "card-video-done") { clearInterval(timer); audio.current?.pause(); }
    };
    window.addEventListener("message", onMessage);
    return () => { window.removeEventListener("message", onMessage); clearInterval(timer); audio.current?.pause(); };
  }, [round]);
  const showing = second >= 0 ? captionsAt(captions, second) : [];
  return (
    <div className="st-cv-phone-wrap">
      <div className="st-cv-phone">
        {previewUrl ? <iframe ref={frame} key={round} src={previewUrl} title="The card playing as a video" /> : <p className="st-muted">Preview unavailable</p>}
        <div className="st-cv-captions" aria-live="polite">{showing.map((c) => <span key={c.text + c.at}>{c.text}</span>)}</div>
        {mark && <div className="st-watermark" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <span key={i}>{mark}</span>)}</div>}
      </div>
      {songUrl && <audio ref={audio} src={songUrl} preload="auto" />}
      <p className="st-muted st-small">
        <button type="button" className="st-link" onClick={() => { setSecond(-1); setRound(round + 1); }}>Replay</button>
        {second >= 0 && ` · ${Math.floor(second)} s`}
      </p>
    </div>
  );
}

function PublishTab({ inv, account, template, run, busy, reload, pricing, goTo }) {
  const client = useClient();
  const owner = inv.ownerAccountId === account.id;
  const suggestion = `${(inv.brideName || "").split(" ")[0]}-weds-${(inv.groomName || "").split(" ")[0]}`.toLowerCase();
  const [handle, setHandle] = useState(inv.handle || suggestion);
  const [phone, setPhone] = useState(account.phone || "");
  const [check, setCheck] = useState(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (inv.status === "PUBLISHED" || !handle) return undefined;
    const t = setTimeout(() => client.checkHandle(inv.id, handle).then(setCheck).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [handle, inv.id, inv.status]);
  const extra = template?.pricePaise || 0;
  // A paid design has no free plan; coming from the video tab chooses the video plan.
  const [plan, setPlan] = useState(() => (sessionStorage.getItem(WANT_VIDEO_KEY) ? "VIDEO" : extra > 0 ? "GUESTS" : "FREE"));
  const planPrice = (p) => (pricing?.plansPaise?.[p] || 0) + extra;
  // Free: the server wants a name, a WhatsApp number and who they are to the couple before a free card goes live.
  const [relation, setRelation] = useState(account.relation || "");
  const [name, setName] = useState(account.name || "");
  const needsAbout = !account.phone || !account.relation || !account.name?.trim();
  const publishFree = () => run(async () => {
    if (needsAbout) await client.updateAccount(name.trim(), (account.phone || phone).trim(), relation);
    await client.publish(inv.id, check?.handle || handle, newKey());
    reload();
  });
  const share = encodeURIComponent(`${(inv.brideName || "").split(" ")[0]} & ${(inv.groomName || "").split(" ")[0]} are getting married! Our invitation: ${inv.url}`);
  const pay = (purpose, chosenPlan, chosenHandle) => run(async () => {
    const result = await payWith(client, await client.checkout(inv.id, purpose, chosenPlan, chosenHandle));
    if (result) sessionStorage.removeItem(WANT_VIDEO_KEY);
    if (result?.publishProblem) setNote(`Paid ✓. ${result.publishProblem}`);
    await reload();
    // A move up opens what it just unlocked: the AI song, the card video, or the guest list.
    if (result && purpose === PaymentPurpose.UPGRADE) goTo(unlockedTab(chosenPlan));
  });

  if (!owner) {
    const o = inv.members.find((m) => m.role === "OWNER");
    return <div className="st-card"><h3>Ready for the couple</h3><p>Only {o?.name || o?.email || "the couple"} can pay and publish. Tell them the card is ready; they sign in at dalaillama.in/invite-studio with {o?.email || "their email"}.</p></div>;
  }
  if (inv.status === "PUBLISHED") {
    return (
      <div className="st-card st-live">
        <h3>Your invitation is live 🎉</h3>
        <a className="st-url" href={inv.url} target="_blank" rel="noopener noreferrer">{inv.url}</a>
        <div className="st-actions">
          <button className="st-secondary" onClick={() => navigator.clipboard?.writeText(inv.url)}>Copy link</button>
          <a className="st-wa" href={`https://wa.me/?text=${share}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
        </div>
        {planIncludes(inv.plan, "GUESTS") && <p className="st-muted">Send each guest their own card (their name, only their functions) from the Guests tab.</p>}
        {planIncludes(inv.plan, "VIDEO_MUSIC") && <button className="st-secondary" onClick={() => goTo("music")}>Make your AI song</button>}
        {planIncludes(inv.plan, "VIDEO") && <button className="st-secondary" onClick={() => goTo("video")}>Make your card video</button>}
        <UpgradePlans inv={inv} pricing={pricing} busy={busy} pay={pay} />
        <p className="st-muted">Live until {new Date(inv.expiresAt).toLocaleDateString("en-IN", { dateStyle: "long" })}.</p>
        <button className="st-link" disabled={busy} onClick={() => pay("EXTEND")}>Keep it live 6 more months · {rupees(pricing?.pricesPaise?.EXTEND)}</button>
      </div>
    );
  }
  const handleOk = !check || check.available;
  return (
    <div className="st-card">
      <h3>Choose your link</h3>
      <div className="st-handle"><span>dalaillama.in/w/</span><input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} maxLength={48} /></div>
      {check && (check.available ? <p className="st-ok">✓ {check.handle} is yours if you publish now</p> : (
        <div><p className="st-error">{check.problem === "TAKEN" ? "Taken." : check.problem === "RESERVED" ? "That word is reserved." : "Use letters, numbers and single hyphens (3 to 48)."} Try:</p>
          <div className="st-chips">{check.suggestions.map((x) => <button key={x} type="button" onClick={() => setHandle(x)}>{x}</button>)}</div></div>
      ))}
      {note && <p className="st-ok">{note}</p>}
      {inv.plan ? (
        <>
          <p className="st-ok">Paid ✓ Pick a free link and publish.</p>
          <button className="st-primary" disabled={busy || !handleOk} onClick={() => run(async () => { await client.publish(inv.id, check?.handle || handle, newKey()); reload(); })}>Publish</button>
          <UpgradePlans inv={inv} pricing={pricing} busy={busy} pay={pay} />
        </>
      ) : (
        <>
          <h3>Choose your plan</h3>
          <div className="st-plans">
            {extra === 0 && (
              <button type="button" className={plan === "FREE" ? "on" : ""} onClick={() => setPlan("FREE")}>
                <b>{PLAN_NAMES.FREE}</b><span className="st-price">₹0</span>
                <small>{PLAN_POINTS.FREE}</small>
              </button>
            )}
            {ON_SALE.filter((p) => pricing?.plansPaise?.[p] != null).map((p) => (
              <button key={p} type="button" className={plan === p ? "on" : ""} onClick={() => setPlan(p)}>
                <b>{PLAN_NAMES[p]}</b><span className="st-price">{rupees(planPrice(p))}</span>
                {pricing?.regularPlansPaise?.[p] > pricing.plansPaise[p] && <small className="st-muted">{rupees(pricing.regularPlansPaise[p])} from 15 Jan</small>}
                <small>{PLAN_POINTS[p]}</small>
              </button>
            ))}
          </div>
          {extra > 0 && <p className="st-muted">Includes {rupees(extra)} for the {template.name} design.</p>}
          {plan === "FREE" ? (
            <>
              <p className="st-muted st-small">The free e-card shows a small "Free card by Dalaillama" logo and our ads after your card. Any paid plan takes both off, and you can move up later for the difference.</p>
              {!account.relation && (
                <fieldset className="st-relation"><legend>You are the</legend>
                  <div className="st-chips">{RELATIONS.map(([code, label]) => <button key={code} type="button" className={relation === code ? "on" : ""} aria-pressed={relation === code} onClick={() => setRelation(code)}>{label}</button>)}</div>
                </fieldset>
              )}
              {!account.name?.trim() && <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></label>}
              {!account.phone && <label>Your WhatsApp number<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" maxLength={20} /></label>}
              <button className="st-primary" disabled={busy || !handleOk || !relation || !name.trim() || (!account.phone && phone.replace(/\D/g, "").length < 10)} onClick={publishFree}>Publish free & get my link</button>
            </>
          ) : (
            <>
              <button className="st-primary" disabled={busy || !handleOk} onClick={() => pay("CARD", plan, check?.handle || handle)}>Pay {rupees(planPrice(plan))} & get my link</button>
              <p className="st-muted">UPI, card or netbanking through Razorpay. The link goes live the moment you pay and stays live until 60 days after your last function.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** The plans a paid card can still move up to, each for the difference. */
function UpgradePlans({ inv, pricing, busy, pay }) {
  const above = plansAbove(inv.plan).filter((p) => pricing?.plansPaise?.[p] != null);
  if (!above.length) return null;
  return (
    <div className="st-card st-upsell">
      <b>Move up a plan</b>
      {above.map((p) => (
        <div key={p}>
          <p className="st-muted">{PLAN_NAMES[p]}: {PLAN_POINTS[p]}</p>
          <button className="st-primary" disabled={busy} onClick={() => pay(PaymentPurpose.UPGRADE, p)}>{PLAN_NAMES[p]} · {rupees(stepUpPaise(pricing.plansPaise, inv.plan, p))}</button>
        </div>
      ))}
    </div>
  );
}

function RsvpTab({ inv }) {
  const client = useClient();
  const [rows, setRows] = useState([]);
  useEffect(() => { client.rsvps(inv.id).then(setRows).catch(() => {}); }, [inv.id]);
  return (
    <table className="st-table">
      <thead><tr><th>Function</th><th>Yes</th><th>Maybe</th><th>No</th><th>Waiting</th><th>Heads</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.eventId}><td>{r.title}</td><td>{r.yes}</td><td>{r.maybe}</td><td>{r.no}</td><td>{r.pending}</td><td><b>{r.headcountYes}</b></td></tr>)}</tbody>
    </table>
  );
}

// ---- editor -----------------------------------------------------------------------------------

function Editor({ id, fresh = false, account, templates, pricing, wallet, refreshWallet, openWallet, back }) {
  const client = useClient();
  const [inv, setInv] = useState(null);
  const [tab, setTab] = useState(fresh ? "couple" : "design");
  const [showPreview, setShowPreview] = useState(false);
  const [asGuest, setAsGuest] = useState(null);
  const step = MAIN_STEPS.indexOf(tab);
  const next = step >= 0 && step < MAIN_STEPS.length - 1 ? TABS.find(([k]) => k === MAIN_STEPS[step + 1]) : null;
  const goTo = (k) => {
    setTab(k);
    setShowPreview(false);
    // Phones: keep the chosen tab in view in the swipeable row, and start the step from its top.
    requestAnimationFrame(() => {
      document.querySelector(`.st-tabs [data-tab="${k}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      document.querySelector(".st-tabs")?.scrollIntoView({ block: "nearest" });
    });
  };
  const { busy, error, run } = useAsync();
  const reload = useCallback(() => client.get(id).then(setInv), [client, id]);
  // The first load can fail (offline, timed out, card gone): say so, with Retry, never spin forever.
  const [loadError, setLoadError] = useState("");
  const load = useCallback(() => {
    setLoadError("");
    client.get(id).then(setInv, (e) => setLoadError(e?.message || "Couldn't open this invitation."));
  }, [client, id]);
  useEffect(() => { load(); }, [load]);
  const save = (patch) => run(async () => setInv(await client.update(id, patch)));
  const template = templates.find((t) => t.code === inv?.templateCode);

  const preview = useMemo(() => inv && ({
    ...inv,
    template,
    cover: inv.media.find((m) => m.id === inv.coverMediaId) || null,
    photos: inv.media.filter((m) => m.kind !== "VIDEO" && m.kind !== "MUSIC"),
    music: inv.media.find((m) => m.kind === "MUSIC") || null,
    // "See their card": the guest's name and only the functions their group is invited to.
    events: asGuest?.eventIds?.length ? inv.events.filter((e) => asGuest.eventIds.includes(e.id)) : inv.events,
    guest: asGuest ? { name: asGuest.name, partySize: asGuest.partySize, rsvps: [] } : null,
  }), [inv, template, asGuest]);

  if (!inv && loadError) {
    return (
      <div className="st-card" role="alert">
        <p className="st-error">{loadError}</p>
        <div className="st-actions">
          <button className="st-primary" onClick={load}>Retry</button>
          <button className="st-link" onClick={back}>← All invitations</button>
        </div>
      </div>
    );
  }
  if (!inv) return <div className="inv-spinner" role="status" aria-label="Loading" />;
  const seeAs = (guest) => { setAsGuest(guest); setShowPreview(true); };
  const props = { inv, account, run, busy, reload, save, wallet, pricing, openWallet, seeAs };
  return (
    <div className={`st-editor${tab === "video" ? " st-wide" : ""}`}>
      <div className="st-pane">
        <div className="st-toolbar">
          <button className="st-link" onClick={back}>← All invitations</button>
          <span className={`st-tag st-${inv.status.toLowerCase()}`}>{inv.status.toLowerCase()}</span>
          <button className="st-primary st-preview-toggle" onClick={() => setShowPreview(!showPreview)}>{showPreview ? "✎ Edit" : "👁 Preview"}</button>
        </div>
        <nav className="st-tabs">{TABS.map(([k, l]) => <button key={k} data-tab={k} className={tab === k ? "on" : ""} onClick={() => goTo(k)}>{l}</button>)}</nav>
        <Err text={error} />
        {inv.status === "PUBLISHED" && tab !== "publish" && tab !== "guests" && tab !== "rsvps" && <p className="st-muted">This invitation is live. Changes show on your link straight away.</p>}
        <div className="st-tab-body">
          {tab === "design" && <DesignTab {...props} templates={templates} onPicked={() => goTo("couple")} />}
          {tab === "compose" && <ComposeTab {...props} templates={templates} />}
          {tab === "couple" && <CoupleTab key={inv.id} {...props} />}
          {tab === "events" && <EventsTab {...props} />}
          {tab === "photos" && <PhotosTab {...props} />}
          {tab === "guests" && <GuestsTab {...props} />}
          {tab === "video" && <VideoTab {...props} goTo={goTo} />}
          {tab === "music" && <MusicTab {...props} />}
          {tab === "publish" && <PublishTab {...props} template={template} goTo={goTo} />}
          {tab === "rsvps" && <RsvpTab inv={inv} />}
          {tab === "team" && <TeamTab {...props} />}
        </div>
        {next && <button className="st-secondary st-next" onClick={() => goTo(next[0])}>Next: {next[1]} →</button>}
      </div>
      <div className={`st-preview${showPreview ? " show" : ""}`}>
        {asGuest && <p className="st-as-guest">Seeing {asGuest.name}'s card <button className="st-link" onClick={() => setAsGuest(null)}>Back to everyone</button></p>}
        <div className="st-phone"><InviteView key={asGuest?.name || ""} invite={preview} preview /></div>
      </div>
    </div>
  );
}

// ---- home -------------------------------------------------------------------------------------

/** A creator sends this link to a client: they browse every design, pick one and sign in; the card is
 * theirs (they pay and publish) and the creator helps build it, like a review link. */
function ShareDesigns({ accountId }) {
  const link = designLinkFor(accountId);
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});
  const wa = `https://wa.me/?text=${encodeURIComponent(`Pick the design you like for your wedding invitation: ${link}`)}`;
  return (
    <div className="st-card st-share">
      <h3>Share designs with your client</h3>
      <p className="st-muted st-small">They pick a design and sign in; the card is theirs and shows up here for you to build. They pay and publish.</p>
      <div className="st-share-row">
        <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Design link" />
        <button type="button" className="st-primary" onClick={copy}>{copied ? "Copied ✓" : "Copy link"}</button>
        <a className="st-secondary" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      </div>
    </div>
  );
}

/** Delete a draft from the list: tap Delete, then confirm in place (no pop-up). */
function DeleteDraft({ id, onDeleted }) {
  const client = useClient();
  const [asking, setAsking] = useState(false);
  const { busy, run } = useAsync();
  const stop = (e) => e.stopPropagation();
  return (
    <span className="st-del" onClick={stop}>
      {asking ? (
        <>
          <button type="button" className="st-del-yes" disabled={busy} onClick={() => run(async () => { await client.remove(id); onDeleted(); })}>Yes, delete</button>
          <button type="button" className="st-del-no" onClick={() => setAsking(false)}>Keep</button>
        </>
      ) : (
        <button type="button" className="st-del-ask" onClick={() => setAsking(true)} aria-label="Delete draft">Delete</button>
      )}
    </span>
  );
}

function NewInvitation({ templates, onCreated, cancel, via }) {
  const client = useClient();
  const { busy, error, run } = useAsync();
  const create = (t, palette) => run(async () => {
    const inv = await client.create({ templateCode: t.code, palette: palette || Object.keys(t.spec?.palettes || {})[0], languages: ["hi", "en"], via });
    onCreated(inv.id);
  });
  return (
    <div>
      <div className="st-toolbar"><button className="st-link" onClick={cancel}>← Back</button></div>
      <Err text={error} />
      {busy ? <div className="inv-spinner" aria-label="Opening your card" /> : (
        <DesignGallery templates={templates} onPick={(code) => create(templates.find((t) => t.code === code))} title="Pick a design"
          intro="Tap a design to start: you'll fill in your names and functions next. You can switch designs and colours any time, even after publishing." />
      )}
    </div>
  );
}

/** The studio home and editor. The page (WeddingCardsPage) has already loaded the account, the
 * cards, the designs and the prices (`data`), and shows its own loading and error states; this
 * keeps `data` in step through `update`.
 * - `pendingDesign`: a design a couple picked on dalaillama.in before signing in ({ code, palette,
 *   via }); it becomes their first card, then `onPendingDone` clears it.
 * - `onQuoteVideo(card)`: opens the AI wedding video quote with a card's details (creators). */
export default function StudioApp({ client, data, update, pendingDesign, onPendingDone, onQuoteVideo }) {
  const { account, invitations: list, templates, pricing } = data;
  const [view, setView] = useState({ name: "home" });
  const [wallet, setWallet] = useState(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const creator = client.role === StudioRole.CREATOR;

  const refreshWallet = useCallback(() => client.wallet().then(setWallet).catch(() => {}), [client]);
  const refreshList = useCallback(
    () => client.list().then((invitations) => update((d) => ({ ...d, invitations }))).catch(() => {}),
    [client, update],
  );
  const setAccount = useCallback((next) => update((d) => ({ ...d, account: next })), [update]);
  useEffect(() => { refreshWallet(); }, [refreshWallet]);

  // A design picked on dalaillama.in before signing in becomes their first invitation straight after.
  const pendingStarted = useRef(false);
  useEffect(() => {
    if (!pendingDesign || pendingStarted.current) return;
    pendingStarted.current = true;
    client.create({ templateCode: pendingDesign.code, palette: pendingDesign.palette || undefined, languages: ["hi", "en"], via: pendingDesign.via || undefined })
      .then((inv) => { refreshList(); setView({ name: "edit", id: inv.id, fresh: true }); })
      .catch(() => {})
      .finally(() => onPendingDone?.());
  }, [client, pendingDesign, onPendingDone, refreshList]);

  // The card needs no wallet: it shows once there is money in it (AI portraits top up from their tab).
  // A creator never pays: the couple's card and AI are charged to the couple.
  const showWallet = wallet && !account.creatorUserId && wallet.balancePaise > 0;
  return (
    <StudioClient.Provider value={client}>
      <QuoteVideo.Provider value={creator ? onQuoteVideo : null}>
        <div className={`st-app st-embedded st-native${creator ? "" : " st-wedding"}`}>
          {showWallet && <header className="st-header">
            <div className="st-actions">
              <button className="st-wallet" onClick={() => setWalletOpen(true)}>Wallet {rupees(wallet.balancePaise)} · Add money</button>
            </div>
          </header>}
          <main className="st-main">
            {/* Asked on the home screen only: in the editor it would push the form down on phones. */}
            {view.name === "home" && !account.phone && !creator && <PhoneAsk account={account} onSaved={setAccount} />}
            {view.name === "home" && account.creatorUserId && <CreatorRequests onTaken={(id) => { refreshList(); setView({ name: "edit", id }); }} />}
            {view.name === "home" && (
              <div>
                <div className="st-toolbar"><h2>Namaste {account.name?.split(" ")[0] || ""} 🙏</h2><button className="st-primary" onClick={() => setView({ name: "new" })}>+ New invitation</button></div>
                {account.creatorUserId && <ShareDesigns accountId={account.id} />}
                {!list.length && <EmptyState creator={creator} onCreate={() => setView({ name: "new" })} />}
                <ul className="st-inv-list">
                  {list.map((i) => {
                    const t = templates.find((x) => x.code === i.templateCode);
                    const c = paletteOf(t?.spec);
                    return (
                      <li key={i.id} onClick={() => setView({ name: "edit", id: i.id })} style={{ background: c.deep, color: c.paper }}>
                        <Ornament motif={t?.spec?.motif} colour={c.accent} size={48} />
                        <div><b>{cardName(i)}</b><br /><small>{[t?.name, i.status.toLowerCase(), i.status === "DRAFT" && i.updatedAt && `edited ${new Date(i.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`, i.handle && `/w/${i.handle}`, i.ownerAccountId !== account.id && "you're their creator"].filter(Boolean).join(" · ")}</small></div>
                        {i.status === "DRAFT" && i.ownerAccountId === account.id && <DeleteDraft id={i.id} onDeleted={refreshList} />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {view.name === "new" && <NewInvitation templates={templates} cancel={() => setView({ name: "home" })} onCreated={(id) => { refreshList(); setView({ name: "edit", id, fresh: true }); }} />}
            {view.name === "edit" && <Editor key={view.id} id={view.id} fresh={view.fresh} account={account} templates={templates} pricing={pricing} wallet={wallet} refreshWallet={refreshWallet} openWallet={() => setWalletOpen(true)} back={() => { refreshList(); setView({ name: "home" }); }} />}
          </main>
          {walletOpen && wallet && <WalletPanel wallet={wallet} onClose={() => setWalletOpen(false)} onChanged={refreshWallet} />}
        </div>
      </QuoteVideo.Provider>
    </StudioClient.Provider>
  );
}
