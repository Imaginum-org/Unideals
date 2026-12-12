import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaPlus } from "react-icons/fa6";
import { ArrowLeft, ArrowLeftRight, BadgeCheck, Building2, Hand, ImagePlus, Monitor, MoonStar, Package, Plus, ShieldCheck, Smartphone, TriangleAlert, X } from "lucide-react";
import Seo from "../../../components/Seo.jsx";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import Select from "../../../components/ui/Select.jsx";
import axios from "../../../services/axiosInstance.js";
import PickupSpotModal from "../../user/components/PickupSpotModal.jsx";
import { createPickupSpot } from "../../user/api/userApi.js";
import PhoneHandoffCard from "../../handoff/components/PhoneHandoffCard.jsx";
import { toast } from "../../../components/ui/toast.js";
import { useUser } from "../../../context/useUserContext.jsx";
import { cn } from "../../../utils/cn.js";
import { deleteImage, uploadImage } from "../../../utils/imageUpload.js";
import { createNightPost, nightErrorOf } from "../api/nightMartApi.js";
import { CASH_DIRECTIONS, MEET_POINTS, NIGHT_CATEGORIES, NIGHT_MODES, NIGHT_TYPES, POST_NIGHTS, formatWhen, nightStatusLabel, rupees } from "../copy/nightMart.copy.js";
import { useNight } from "../context/NightContext.js";
import NightGridCard from "../components/NightGridCard.jsx";
import NightCategoryIcon from "../components/NightCategoryIcon.jsx";
import NightMartIcon from "../components/NightMartIcon.jsx";
import NightSetupCard from "../components/NightSetupCard.jsx";
import { BTN_PRIMARY, BTN_SECONDARY, FIELD, GUTTER, LABEL, NIGHT_PANEL, chipCls, choiceCardCls, optionCls } from "../ui/nightUi.js";

const TITLE_MAX = 80;
const NOTE_MAX = 300;
const IDEAS = {
  offer: ["Maggi", "Kettle", "Bread & eggs", "Phone charger", "Iron box", "Chips"],
  request: ["Maggi", "Kettle for 30 min", "Type-C charger", "Coffee sachet", "Milk", "Stapler"],
};
const TYPE_ICON = { offer: Package, request: Hand, cash_swap: ArrowLeftRight };
const NOT_FOOD = new Set(["appliance", "stationery", "electronics_accessory"]);
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SPOTS = 3; // same cap as the Sell page's pickup spots
const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000];

const blank = (type = "offer") => ({
  type,
  mode: type === "request" ? "buy" : "sell",
  title: "",
  category: "instant_food",
  quantity: "1",
  price: "",
  mrp: "",
  note: "",
  meet_point: "block_lobby",
  meet_spot: null, // { id, name, detail } when meet_point is "spot"
  is_cooked: false,
  direction: "need_cash",
  amount: "",
});

const digits = (value, max) => value.replace(/[^0-9]/g, "").slice(0, max);

function Section({ title, hint, children }) {
  return (
    <section className={cn(NIGHT_PANEL, "p-5 sm:p-6")}>
      <h2 className="font-figtree text-[16px] font-semibold text-nd-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-[13px] text-nd-muted">{hint}</p>}
      <div className="mt-4 flex flex-col gap-5">{children}</div>
    </section>
  );
}

/** Square, blue-outlined options in a grid, like the Sell form's choices. */
function ChoiceGroup({ label, options, value, onChange, columns = "grid-cols-2 sm:grid-cols-4" }) {
  return (
    <div>
      <p className={LABEL}>{label}</p>
      <div role="radiogroup" aria-label={label} className={cn("grid gap-2", columns)}>
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onChange(o.key)} className={optionCls(value === o.key)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function MoneyInput({ id, value, onChange, placeholder, max = 5 }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-figtree font-semibold text-nd-faint">₹</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(digits(e.target.value, max))}
        placeholder={placeholder}
        className={cn(FIELD, "pl-8")}
      />
    </div>
  );
}

function Notice({ title, text, action }) {
  return (
    <section className={cn(NIGHT_PANEL, "flex flex-col items-center gap-2 px-6 py-12 text-center")}>
      <NightMartIcon color className="h-12 w-12" />
      <p className="mt-1 font-figtree text-[16px] font-semibold text-nd-ink">{title}</p>
      {text && <p className="max-w-sm text-[13.5px] text-nd-muted">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </section>
  );
}

/** The form itself; only mounted once I'm set up and Night Mart is open. */
function Composer() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { status, now, refresh, bumpFeed } = useNight();
  const { userDetails } = useUser();
  const cash = status?.cashSwap || {};
  const limits = status?.limits || {};
  const block = status?.hostel?.short_name || status?.hostel?.code || "your block";
  const types = NIGHT_TYPES.filter((t) => t.key !== "cash_swap" || cash.enabled);

  const [f, setF] = useState(() => blank(types.some((t) => t.key === params.get("type")) ? params.get("type") : "offer"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Optional photo: uploaded as soon as it's picked, deleted again if the
  // post is never made (removed, switched to a cash swap, or I leave).
  const [photo, setPhoto] = useState(null); // { url, fileId, preview }
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const photoRef = useRef(null);
  const postedRef = useRef(false);
  const aliveRef = useRef(true);
  const uploadSeq = useRef(0);
  const fileInput = useRef(null);
  // "Upload a file" or "Use your phone" (QR handoff, like the Sell page).
  const [photoSource, setPhotoSource] = useState("pc");

  // Meet spot, like the Sell page's pickup: block presets plus my own
  // saved pickup spots, and "Add pickup spot" with the same pop-up.
  const [spots, setSpots] = useState([]);
  const [spotModal, setSpotModal] = useState(false);
  const [savingSpot, setSavingSpot] = useState(false);
  const loadSpots = async () => {
    try {
      const res = await axios.get("/api/pickup-spots");
      const list = res.data?.pickupSpots || [];
      if (aliveRef.current) setSpots(list);
      return list;
    } catch {
      return null; // the block presets still work
    }
  };
  useEffect(() => {
    loadSpots();
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      const current = photoRef.current;
      photoRef.current = null;
      if (current?.preview) URL.revokeObjectURL(current.preview);
      if (current?.fileId && !postedRef.current) deleteImage(current.fileId);
    };
  }, []);

  const dropPhoto = () => {
    uploadSeq.current += 1; // an upload still in flight is thrown away when it lands
    const current = photoRef.current;
    photoRef.current = null;
    setPhoto(null);
    if (current?.preview) URL.revokeObjectURL(current.preview);
    if (current?.fileId && !postedRef.current) deleteImage(current.fileId);
  };

  const pickPhoto = async (file) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setError("Use a JPG, PNG or WEBP photo.");
      return;
    }
    dropPhoto();
    const seq = uploadSeq.current;
    const preview = URL.createObjectURL(file);
    setPhoto({ preview, url: null, fileId: null });
    setUploading(true);
    try {
      const { url, fileId } = await uploadImage(file, "NightMart");
      if (!aliveRef.current || seq !== uploadSeq.current) {
        deleteImage(fileId);
        URL.revokeObjectURL(preview);
        return;
      }
      const next = { preview, url, fileId };
      photoRef.current = next;
      setPhoto(next);
    } catch (err) {
      URL.revokeObjectURL(preview);
      if (aliveRef.current && seq === uploadSeq.current) {
        setPhoto(null);
        setError(err?.message || "Couldn't upload the photo. Post without one, or try again.");
      }
    } finally {
      if (aliveRef.current && seq === uploadSeq.current) setUploading(false);
    }
  };

  const set = (patch) => {
    setF((prev) => ({ ...prev, ...patch }));
    if (error) setError("");
  };

  // A photo sent from the phone (already uploaded to my folder) replaces any other.
  const phonePhoto = (images) => {
    const img = images?.[0];
    if (!img?.url) return;
    dropPhoto();
    const next = { preview: img.url, url: img.url, fileId: img.fileId || null };
    photoRef.current = next;
    setPhoto(next);
    setUploading(false);
    setPhotoSource("pc");
    toast.success("Photo added from your phone.");
  };

  const meetValue = f.meet_point === "spot" && f.meet_spot ? `spot:${f.meet_spot.id}` : f.meet_point;
  const meetOptions = [
    ...MEET_POINTS.map((m) => ({ value: m.key, label: m.label })),
    ...spots.map((s) => ({ value: `spot:${s._id}`, label: `${s.name}${s.isPrimary ? " (Primary)" : ""}`, description: s.detail || undefined })),
  ];
  const pickMeet = (value) => {
    if (!String(value).startsWith("spot:")) {
      set({ meet_point: value, meet_spot: null });
      return;
    }
    const spot = spots.find((s) => `spot:${s._id}` === value);
    if (spot) set({ meet_point: "spot", meet_spot: { id: spot._id, name: spot.name, detail: spot.detail || "" } });
  };
  const addSpot = async (data) => {
    if (spots.length >= MAX_SPOTS) {
      toast.error(`Maximum ${MAX_SPOTS} pickup spots allowed`);
      return;
    }
    setSavingSpot(true);
    try {
      const res = await createPickupSpot(data);
      const created = res.data?.pickupSpot || res.data?.data || null;
      const list = (await loadSpots()) || [];
      const spot = (created?._id && list.find((s) => String(s._id) === String(created._id))) || list.find((s) => s.name === data.name) || created;
      if (spot?._id) set({ meet_point: "spot", meet_spot: { id: spot._id, name: spot.name, detail: spot.detail || "" } });
      toast.success("Pickup spot added");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add pickup spot");
      throw err; // keeps the pop-up open to retry
    } finally {
      setSavingSpot(false);
    }
  };
  const meetBody = () =>
    f.meet_point === "spot" && f.meet_spot
      ? { meet_point: "spot", meet_spot: { name: f.meet_spot.name, detail: f.meet_spot.detail || undefined } }
      : { meet_point: f.meet_point === "spot" ? "block_lobby" : f.meet_point };

  const chooseType = (type) => {
    if (type === f.type) return;
    if (type === "cash_swap") dropPhoto();
    set({ ...blank(type), title: f.title, category: f.category, note: f.note, meet_point: f.meet_point, meet_spot: f.meet_spot });
    setParams({ type }, { replace: true });
  };

  const isCash = f.type === "cash_swap";
  const cashBlocked = isCash && (!cash.enabled || (cash.require_college_verified && !status?.isCollegeVerified));
  // Every post stays up for two nights (the server decides the exact end).
  const endsAt = status?.postEndsAt || new Date(now + 36 * 3600 * 1000).toISOString();
  const endsText = formatWhen(endsAt);
  const priced = !isCash && f.mode !== "free";
  const price = Number(f.price) || 0;
  // MRP only applies to things for sale (the field only shows for those).
  const mrp = f.type === "offer" && f.mode === "sell" ? Number(f.mrp) || 0 : 0;
  const overMrp = Boolean(priced && price && mrp && price > mrp * 2);
  const overMax = Boolean(priced && limits.max_unit_price && price > limits.max_unit_price);
  const amount = Number(f.amount) || 0;
  const quantity = f.type === "offer" ? Number(f.quantity) || 1 : 1;
  const amounts = QUICK_AMOUNTS.filter((a) => a >= (cash.min_amount || 0) && a <= (cash.max_amount || Infinity));

  // What my block will see, built from the form as I type.
  const draft = {
    _id: "preview",
    type: f.type,
    mode: isCash ? undefined : f.mode,
    title: isCash
      ? f.direction === "need_cash"
        ? `Need ₹${amount || "…"} cash · will pay by UPI`
        : `Have ₹${amount || "…"} cash · want UPI`
      : f.title.trim() || (f.type === "offer" ? "What you have" : "What you need"),
    category: f.category,
    price: priced ? price : 0,
    mrp: priced && mrp ? mrp : null,
    quantity,
    remaining: quantity,
    is_cooked: f.type === "offer" && f.is_cooked,
    image: isCash ? null : photo?.preview || null,
    cash_swap: isCash ? { direction: f.direction, amount } : null,
    expires_at: endsAt,
    author: {
      name: (userDetails?.name || "").trim().split(/\s+/)[0] || "You",
      avatar: userDetails?.avatar?.url || null,
      is_college_verified: Boolean(status?.isCollegeVerified),
    },
    responders_count: 0,
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (saving || uploading) return;
    let body;
    if (isCash) {
      if (!amount || amount % 10 !== 0 || amount < cash.min_amount || amount > cash.max_amount) {
        setError(`Enter an amount from ${rupees(cash.min_amount)} to ${rupees(cash.max_amount)}, in ₹10 steps.`);
        return;
      }
      body = { type: "cash_swap", cash_swap: { direction: f.direction, amount }, note: f.note.trim() || undefined, ...meetBody() };
    } else {
      if (f.title.trim().length < 2) {
        setError('Say what it is, e.g. "Maggi" or "Kettle for 30 min".');
        return;
      }
      if (f.mode === "sell" && !price) {
        setError("Add a price, or choose Free.");
        return;
      }
      body = {
        type: f.type,
        mode: f.mode,
        title: f.title.trim(),
        category: f.category,
        quantity,
        price: priced ? price : 0,
        mrp: priced && mrp ? mrp : null,
        note: f.note.trim() || undefined,
        ...meetBody(),
        is_cooked: f.type === "offer" && f.is_cooked,
        ...(photo?.url ? { image: { url: photo.url, file_id: photo.fileId || undefined } } : {}),
      };
    }
    setSaving(true);
    try {
      const res = await createNightPost(body);
      postedRef.current = true;
      if (res?.warnings?.includes("above_2x_mrp")) toast("Posted. Heads up: that's more than twice the MRP.");
      else toast.success(`Posted to ${block} 🌙`);
      refresh();
      bumpFeed();
      navigate(res?.post?._id ? `/night/post/${res.post._id}` : "/night", { replace: true });
    } catch (err) {
      if (aliveRef.current) setError(nightErrorOf(err).message);
    } finally {
      if (aliveRef.current) setSaving(false);
    }
  };

  const submitButton = (extra) => (
    <button type="submit" disabled={saving || uploading || cashBlocked} className={cn(BTN_PRIMARY, "w-full md:text-[15px]", extra)}>
      <ButtonLoader loading={saving} loadingText="Posting…">
        <span>Post to {block}</span>
        <FaPlus className="size-3" aria-hidden="true" />
      </ButtonLoader>
    </button>
  );
  const errorLine = error ? (
    <p role="alert" className="text-[13px] font-medium text-red-600 dark:text-red-400">
      {error}
    </p>
  ) : null;

  return (
    <>
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <Section title="What are you posting?">
          <div role="radiogroup" aria-label="Kind of post" className={cn("grid gap-2.5", types.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {types.map((t) => {
              const on = f.type === t.key;
              const Icon = TYPE_ICON[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => chooseType(t.key)}
                  className={cn("flex items-center gap-3 p-3.5 text-left", choiceCardCls(on))}
                >
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg transition-colors", on ? "bg-[#3838EC] text-white" : "bg-nd-raised text-nd-ink3")}>
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-figtree text-[14.5px] font-semibold text-nd-ink">{t.label}</span>
                    <span className="block text-[12.5px] leading-snug text-nd-muted">{t.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Section>

        {isCash ? (
          <Section title="The swap" hint="Exact amount both ways, no fee.">
            {cashBlocked && (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 p-3.5 text-[13px] text-amber-800 ring-1 ring-inset ring-amber-500/20 dark:text-amber-200">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  {cash.enabled ? (
                    <>
                      Cash swaps need the college-verified tick.{" "}
                      <Link to="/settings" className="font-semibold underline">
                        Verify in Settings
                      </Link>
                    </>
                  ) : (
                    "Cash swaps are turned off on your campus."
                  )}
                </p>
              </div>
            )}
            <div>
              <p className={LABEL}>Which way?</p>
              <div role="radiogroup" aria-label="Which way" className="grid gap-2.5 sm:grid-cols-2">
                {CASH_DIRECTIONS.map((d) => {
                  const on = f.direction === d.key;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set({ direction: d.key })}
                      className={cn("px-4 py-3 text-left", choiceCardCls(on))}
                    >
                      <span className="block font-figtree text-[14.5px] font-semibold text-nd-ink">{d.label}</span>
                      <span className="mt-0.5 block text-[12.5px] text-nd-muted">{d.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="night-amount" className={LABEL}>
                Amount
              </label>
              <MoneyInput id="night-amount" value={f.amount} onChange={(v) => set({ amount: v })} placeholder={`${cash.min_amount || 50} to ${cash.max_amount || 2000}`} max={6} />
              {amounts.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {amounts.map((a) => (
                    <button key={a} type="button" onClick={() => set({ amount: String(a) })} className={chipCls(amount === a)}>
                      {rupees(a)}
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-2 text-[12.5px] text-nd-faint">
                Up to {rupees(cash.max_per_night)} a night.
                {status?.myCounts?.cashTotal ? ` ${rupees(status.myCounts.cashTotal)} used today.` : ""}
              </p>
            </div>
            <p className="flex items-start gap-2.5 rounded-xl bg-nd-field p-3.5 text-[13px] leading-relaxed text-nd-ink3 ring-1 ring-inset ring-nd-line">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" aria-hidden="true" />
              Swap in person. Count the notes together, and check the money arrived in your bank app before you hand over cash. Screenshots can be faked.
            </p>
          </Section>
        ) : (
          <>
            <Section title="Details">
              <ChoiceGroup
                label={f.type === "offer" ? "Selling, lending or free?" : "Buy or borrow?"}
                options={NIGHT_MODES[f.type]}
                value={f.mode}
                onChange={(mode) => set({ mode })}
                columns={NIGHT_MODES[f.type].length === 3 ? "grid-cols-3" : "grid-cols-2"}
              />
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="night-title" className={LABEL}>
                    {f.type === "offer" ? "What do you have?" : "What do you need?"}
                  </label>
                  <span className="text-[12px] tabular-nums text-nd-faint">
                    {f.title.length}/{TITLE_MAX}
                  </span>
                </div>
                <input
                  id="night-title"
                  value={f.title}
                  onChange={(e) => set({ title: e.target.value.slice(0, TITLE_MAX) })}
                  placeholder={f.type === "offer" ? "e.g. Maggi masala, 4 packs" : "e.g. Kettle for 30 minutes"}
                  className={FIELD}
                  autoComplete="off"
                />
                {!f.title && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {IDEAS[f.type].map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => set({ title: idea })}
                        className="rounded-lg border border-nd-line2 bg-nd-field px-3 py-1.5 font-figtree text-[12.5px] font-medium text-nd-ink3 transition-colors hover:border-[var(--accent-ring)] hover:text-nd-ink"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className={LABEL}>Category</p>
                <div role="radiogroup" aria-label="Category" className="grid grid-cols-4 gap-2 md:grid-cols-8">
                  {NIGHT_CATEGORIES.map((c) => {
                    const on = f.category === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => set({ category: c.key, ...(NOT_FOOD.has(c.key) ? { is_cooked: false } : {}) })}
                        className={cn("group flex flex-col items-center gap-1.5 px-1 py-2.5", choiceCardCls(on))}
                      >
                        <NightCategoryIcon value={c.key} className="h-8 w-8 transition-transform duration-200 group-hover:scale-110" />
                        <span className="line-clamp-2 text-center font-figtree text-[11.5px] font-medium leading-tight text-nd-ink2">{c.short || c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {f.type === "offer" && (
                  <div>
                    <label htmlFor="night-qty" className={LABEL}>
                      How many?
                    </label>
                    <input id="night-qty" inputMode="numeric" autoComplete="off" value={f.quantity} onChange={(e) => set({ quantity: digits(e.target.value, 2) })} className={FIELD} />
                  </div>
                )}
                {priced && (
                  <div>
                    <label htmlFor="night-price" className={LABEL}>
                      {f.type === "request" ? "Will pay up to" : f.mode === "lend" ? "Rent (optional)" : "Price each"}
                    </label>
                    <MoneyInput id="night-price" value={f.price} onChange={(v) => set({ price: v })} placeholder="0" />
                  </div>
                )}
                {f.type === "offer" && f.mode === "sell" && (
                  <div>
                    <label htmlFor="night-mrp" className={LABEL}>
                      MRP <span className="font-normal text-nd-faint">(optional)</span>
                    </label>
                    <MoneyInput id="night-mrp" value={f.mrp} onChange={(v) => set({ mrp: v })} placeholder="Printed price" />
                  </div>
                )}
              </div>
              {overMrp && <p className="-mt-2 text-[12.5px] font-medium text-amber-600 dark:text-amber-400">That&apos;s more than twice the MRP. Your block can report overpriced posts.</p>}
              {overMax && <p className="-mt-2 text-[12.5px] font-medium text-red-600 dark:text-red-400">The most you can ask is {rupees(limits.max_unit_price)}.</p>}
              {f.type === "offer" && !NOT_FOOD.has(f.category) && (
                <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[13.5px] text-nd-ink2">
                  <input type="checkbox" checked={f.is_cooked} onChange={(e) => set({ is_cooked: e.target.checked })} className="h-4 w-4 accent-[#3838EC]" />
                  Home-cooked or made in the room
                </label>
              )}
            </Section>

            <Section title="Photo" hint="Optional. A clear photo gets more replies.">
              <div
                role="tablist"
                aria-label="Choose how to add the photo"
                className="inline-flex w-full rounded-lg bg-neutral-100 p-1 dark:bg-nd-raised sm:w-auto sm:self-start"
              >
                {[
                  { id: "pc", label: "Upload a file", icon: Monitor },
                  { id: "mobile", label: "Use your phone", icon: Smartphone },
                ].map(({ id, label, icon: Icon }) => {
                  const on = photoSource === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setPhotoSource(id)}
                      className={cn(
                        "inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md px-4 font-figtree text-[13.5px] font-semibold transition-colors sm:flex-none",
                        on
                          ? "bg-white text-slate-900 shadow-sm dark:bg-nd-surface dark:text-nd-ink"
                          : "text-slate-500 hover:text-slate-800 dark:text-nd-muted dark:hover:text-nd-ink",
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </button>
                  );
                })}
              </div>
              <input
                ref={fileInput}
                type="file"
                accept={PHOTO_TYPES.join(",")}
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {photo ? (
                <div className="flex items-end gap-4">
                  <div className="relative h-36 w-36 overflow-hidden rounded-xl border border-nd-line2">
                    <img src={photo.preview} alt="Your photo" className="h-full w-full object-cover" />
                    {uploading && <span className="absolute inset-0 grid place-items-center bg-black/55 text-[12.5px] font-medium text-white">Uploading…</span>}
                    <button
                      type="button"
                      onClick={dropPhoto}
                      disabled={uploading}
                      aria-label="Remove photo"
                      className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/65 text-white hover:bg-black/85 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className={BTN_SECONDARY}>
                    Change photo
                  </button>
                </div>
              ) : photoSource !== "pc" ? null : (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    pickPhoto(e.dataTransfer.files?.[0]);
                  }}
                  className={cn(
                    "flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed font-figtree transition-colors duration-200",
                    dragging ? "border-[#3838EC] bg-nd-selected" : "border-nd-line2 bg-nd-field hover:border-[#3838EC]",
                  )}
                >
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-nd-raised text-[var(--accent-text)]">
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-[14px] font-semibold text-nd-ink">Add a photo</span>
                  <span className="text-[12.5px] text-nd-faint">JPG, PNG or WEBP · tap or drop it here</span>
                </button>
              )}
              {/* Use your phone: QR handoff. Always mounted so the session and
                  polling survive switching tabs; hidden otherwise. */}
              <div className={photoSource === "mobile" ? "block" : "hidden"}>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-nd-line2 dark:bg-nd-field sm:p-6">
                  <PhoneHandoffCard bare onPhotos={phonePhoto} attachedCount={0} remainingSlots={1} disabled={uploading} />
                </div>
                {photo && <p className="mt-2 text-[12.5px] text-nd-muted">A photo sent from your phone replaces the one above.</p>}
              </div>
            </Section>
          </>
        )}

        <Section title="Meeting up" hint="Where you'll meet someone from your block.">
          <div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-nd-line dark:bg-nd-raised/60">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-400 dark:text-nd-faint">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Block
                </p>
                <p className="mt-1.5 text-[14.5px] font-semibold text-slate-900 dark:text-nd-ink">{status?.hostel?.name || block}</p>
                <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-nd-muted">Only people in your block see this post.</p>
              </div>

              <div>
                <p className={LABEL}>Meet spot</p>
                <Select value={meetValue} onChange={pickMeet} placeholder="Choose a meet spot" ariaLabel="Choose where to meet" options={meetOptions} />
                {f.meet_point === "spot" && f.meet_spot?.detail && <p className="mt-1.5 text-[12.5px] text-nd-muted">{f.meet_spot.detail}</p>}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button
                    type="button"
                    onClick={() => setSpotModal(true)}
                    disabled={savingSpot || spots.length >= MAX_SPOTS}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent-text)] hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {spots.length === 0 ? "Add pickup spot" : "Add another"}
                  </button>
                  <Link to="/settings" className="text-[13px] font-medium text-slate-400 hover:text-slate-600 dark:text-nd-faint dark:hover:text-nd-ink3">
                    Manage spots
                  </Link>
                </div>
              </div>
            </div>
            <p className="mt-4 flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-nd-muted">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              Meet inside your block, somewhere you both feel safe. Room numbers are hidden on posts.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] p-3.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#3838EC] text-white">
              <MoonStar className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-figtree text-[14px] font-semibold text-nd-ink">Stays up for {POST_NIGHTS} nights</p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-nd-muted">
                Your block sees it tonight and tomorrow night, till {endsText}. Close it earlier any time from Your posts.
              </p>
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="night-note" className={LABEL}>
                Note <span className="font-normal text-nd-faint">(optional)</span>
              </label>
              <span className="text-[12px] tabular-nums text-nd-faint">
                {f.note.length}/{NOTE_MAX}
              </span>
            </div>
            <textarea
              id="night-note"
              rows={3}
              value={f.note}
              onChange={(e) => set({ note: e.target.value.slice(0, NOTE_MAX) })}
              placeholder="e.g. Ping me before you come down"
              className={cn(FIELD, "h-auto resize-none py-3")}
            />
            <p className="mt-1.5 text-[12.5px] text-nd-faint">Room and phone numbers are hidden automatically.</p>
          </div>
        </Section>
      </div>

      {/* Desktop: what the block will see, and the button. */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 flex flex-col gap-4">
          <p className="font-figtree text-[13px] font-semibold uppercase tracking-[0.08em] text-nd-faint">Preview</p>
          <div aria-hidden="true">
            <NightGridCard post={draft} now={now} preview />
          </div>
          {errorLine}
          {submitButton()}
          <p className="text-center text-[12.5px] leading-relaxed text-nd-faint">
            Only {block} sees it. It stays up for {POST_NIGHTS} nights (till {endsText}), or until you close it.
          </p>
        </div>
      </aside>

      {/* Phones and tablets: the button stays in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-nd-line bg-nd-deep/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          {errorLine}
          {submitButton()}
        </div>
      </div>
    </form>

    {/* Outside the post form: the pop-up's own form must not submit the post. */}
    <PickupSpotModal isOpen={spotModal} onClose={() => setSpotModal(false)} onSave={addSpot} mode="create" />
    </>
  );
}

/** Post to my block: a full page (it used to be a pop-up). */
export default function NightNewPost() {
  const { status, loading, error, refresh, ready, now } = useNight();
  const label = nightStatusLabel(status, now);
  const block = status?.hostel?.short_name || status?.hostel?.code;

  let body;
  if (loading && !status) {
    body = <div className="browse-shimmer h-[420px] rounded-2xl border border-nd-line bg-nd-surface" />;
  } else if (error && !status) {
    body = (
      <div className={cn(NIGHT_PANEL, "p-6 text-center text-[14px] text-nd-ink3")}>
        {error}{" "}
        <button type="button" onClick={refresh} className="font-semibold text-[var(--accent-text)]">
          Try again
        </button>
      </div>
    );
  } else if (!status?.enabled) {
    body = (
      <Notice
        title="Night Deals isn't on for your campus yet"
        text="We'll let you know when it opens on your campus."
        action={
          <Link to="/" className={BTN_SECONDARY}>
            Back to Unideals
          </Link>
        }
      />
    );
  } else if (!ready) {
    body = <NightSetupCard />;
  } else if (!status.isOpen) {
    body = (
      <Notice
        title="Night Deals is closed right now"
        text={label.long ? `${label.long}. You can post once it's open.` : "You can post once it's open."}
        action={
          <Link to="/night" className={BTN_SECONDARY}>
            Back to Night Deals
          </Link>
        }
      />
    );
  } else {
    body = <Composer />;
  }

  return (
    <div className={GUTTER}>
      <div className="mx-auto w-full max-w-[1080px] pt-5 sm:pb-12 sm:pt-7 lg:pb-0">
        <Seo title="Post to your block | Night Deals" robots="noindex,nofollow" />
        <Link to="/night" className="inline-flex items-center gap-1.5 font-figtree text-[13px] font-medium text-nd-muted transition-colors hover:text-nd-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Night Deals
        </Link>
        <h1 className="mt-2 font-figtree text-[26px] font-bold tracking-[-0.02em] text-nd-ink sm:text-[30px]">Post to your block</h1>
        <p className="mt-1 font-figtree text-[14px] text-nd-muted">
          Only {block || "your block"} can see it. It stays up for {POST_NIGHTS} nights, then comes down on its own.
        </p>
        <div className="mt-6">{body}</div>
      </div>
    </div>
  );
}
