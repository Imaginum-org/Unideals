import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Building2, Clock, ImagePlus, Moon } from "lucide-react";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import Select from "../../../components/ui/Select.jsx";
import { toast } from "../../../components/ui/toast.js";
import { compressImage } from "../../product/utils/imageCompression.js";
import { cn } from "../../../utils/cn.js";
import { cancelHostelChange, listNightHostels, nightErrorOf, requestHostelChange, updateNightPreferences } from "../api/nightMartApi.js";
import { formatDay } from "../copy/nightMart.copy.js";
import { useNightStatus } from "../hooks/useNightMart.js";
import BlockPicker from "./BlockPicker.jsx";
import { btnPrimary, btnSecondary } from "../../user/components/account/AccountKit.jsx";

const ACCEPT = "image/jpeg,image/png,image/webp";

/** On/off row, built like the switches in Settings → Chat (the whole row toggles). */
function Toggle({ checked, onChange, label, hint, disabled }) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={hint ? `${id}-hint` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] focus-visible:ring-offset-4 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-neutral-900"
    >
      <span className="min-w-0">
        <span id={`${id}-label`} className="block text-[14px] font-medium text-slate-900 dark:text-white">
          {label}
        </span>
        {hint && (
          <span id={`${id}-hint`} className="mt-0.5 block text-[12.5px] text-slate-500 dark:text-zinc-400">
            {hint}
          </span>
        )}
      </span>
      {/* The knob needs left-0.5: without it, it starts at the centre of the track and slides out. */}
      <span aria-hidden="true" className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-[var(--accent)]" : "bg-zinc-300 dark:bg-zinc-700")}>
        <span className={cn("absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200", checked ? "translate-x-5" : "translate-x-0")} />
      </span>
    </button>
  );
}

/** Change request for a locked block: pick the new block, add a photo. */
function ChangeRequest({ status, onDone }) {
  const fileRef = useRef(null);
  const [hostels, setHostels] = useState([]);
  const [target, setTarget] = useState("");
  const [photo, setPhoto] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    listNightHostels()
      .then((r) => setHostels((r?.hostels || []).filter((h) => h._id !== status.hostel?._id)))
      .catch(() => {});
  }, [status.hostel?._id]);
  useEffect(() => () => photo?.url && URL.revokeObjectURL(photo.url), [photo]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WEBP photo.");
      return;
    }
    try {
      const compressed = await compressImage(file, { maxSizeMB: 1, maxWidthOrHeight: 2000, initialQuality: 0.85 });
      const ready = new File([compressed], "hostel-id.jpg", { type: compressed.type || "image/jpeg" });
      setPhoto({ file: ready, url: URL.createObjectURL(ready) });
    } catch {
      toast.error("Couldn't read that photo. Please try another.");
    }
  };

  const send = async () => {
    if (!target || !photo) return;
    setSending(true);
    try {
      await requestHostelChange(target, photo.file);
      toast.success("Request sent. Your photo is deleted once it's reviewed.");
      setPhoto(null);
      onDone?.();
    } catch (err) {
      toast.error(nightErrorOf(err).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5 dark:border-neutral-800 dark:bg-white/[0.03]">
      <p className="text-[13px] text-slate-600 dark:text-zinc-300">
        Moved rooms? Send a photo of your hostel ID card or room-allotment slip. Our team checks it, moves you, and deletes the photo.
      </p>
      <Select value={target} onChange={setTarget} placeholder="New block" ariaLabel="New block" options={hostels.map((h) => ({ value: h._id, label: h.short_name || h.name }))} />
      <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={onFile} />
      {photo ? (
        <div className="flex items-center gap-3">
          <img src={photo.url} alt="Your hostel ID" className="h-16 w-24 rounded-lg object-cover" />
          <button type="button" onClick={() => fileRef.current?.click()} className={btnSecondary}>
            Change photo
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => fileRef.current?.click()} className={cn(btnSecondary, "self-start")}>
          <ImagePlus className="h-4 w-4" aria-hidden="true" /> Add photo
        </button>
      )}
      <button type="button" onClick={send} disabled={!target || !photo || sending} className={cn(btnPrimary, "self-start")}>
        <ButtonLoader loading={sending} loadingText="Sending…">
          Send request
        </ButtonLoader>
      </button>
    </div>
  );
}

/** Settings → Night Mart: my block, floor, alerts and block changes. */
export default function HostelSettingsCard() {
  const { status, loading, refresh } = useNightStatus();
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(null);
  const [showRequest, setShowRequest] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  if (loading && !status) return <div className="h-24 animate-pulse rounded-xl bg-neutral-100 dark:bg-white/5" />;
  if (!status?.enabled && !status?.hostel) return null;

  const h = status.hostel;
  const pending = h?.changeRequest?.status === "pending";
  const rejected = h?.changeRequest?.status === "rejected";
  const canPick = !h || !h.active || h.freeChangeUntil || h.repickUntil;

  const save = async (key, body) => {
    setSaving(key);
    try {
      await updateNightPreferences(body);
      await refresh();
    } catch (err) {
      toast.error(nightErrorOf(err).message);
    } finally {
      setSaving(null);
    }
  };

  const cancel = async () => {
    setCancelling(true);
    try {
      await cancelHostelChange();
      toast.success("Request cancelled. Your photo was deleted.");
      await refresh();
    } catch (err) {
      toast.error(nightErrorOf(err).message);
      refresh();
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div id="night-mart" className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Building2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-slate-900 dark:text-white">{h ? h.name || h.code : "No block set"}</p>
          <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-zinc-400">
            {!h
              ? "Pick the hostel block you live in to use Night Deals."
              : !h.active
                ? "Your block was changed by the campus team. Pick again."
                : h.freeChangeUntil
                  ? `You can change it once until ${formatDay(h.freeChangeUntil)}.`
                  : h.repickUntil
                    ? `Room change season: re-pick until ${formatDay(h.repickUntil)}.`
                    : "Locked. Moved rooms? Request a change below."}
          </p>
        </div>
        {canPick ? (
          <button type="button" onClick={() => setPicker(true)} className={btnSecondary}>
            {h ? "Change" : "Pick block"}
          </button>
        ) : !pending ? (
          <button type="button" onClick={() => setShowRequest((v) => !v)} className={btnSecondary} disabled={Boolean(h.nextRequestAt)} title={h.nextRequestAt ? `You can ask again after ${formatDay(h.nextRequestAt)}` : undefined}>
            Request change
          </button>
        ) : null}
      </div>

      {pending && (
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            Block change requested on {formatDay(h.changeRequest.requestedAt)}. We&apos;ll notify you once it&apos;s reviewed.
          </div>
          <button type="button" onClick={cancel} disabled={cancelling} className="shrink-0 font-semibold underline disabled:opacity-60">
            {cancelling ? "Cancelling…" : "Cancel"}
          </button>
        </div>
      )}
      {rejected && h.changeRequest.reviewNote && (
        <p className="rounded-xl bg-red-50 p-3 text-[13px] text-red-700 dark:bg-red-950/30 dark:text-red-300">Your last request wasn&apos;t approved: {h.changeRequest.reviewNote}</p>
      )}
      {showRequest && !pending && h?.active && <ChangeRequest status={status} onDone={() => { setShowRequest(false); refresh(); }} />}

      {h?.active && (
        <>
          <div className="grid gap-1.5 sm:max-w-xs">
            <p className="text-[13px] font-semibold text-slate-800 dark:text-zinc-200">Floor</p>
            <Select
              value={h.floor ?? ""}
              onChange={(v) => save("floor", { floor: v === "" ? null : Number(v) })}
              ariaLabel="Your floor"
              options={[{ value: "", label: "Not set" }, ...Array.from({ length: (h.floors ?? 15) + 1 }, (_, i) => ({ value: i, label: i === 0 ? "Ground floor" : `Floor ${i}` }))]}
            />
          </div>
          <Toggle
            checked={Boolean(h.showFloor)}
            onChange={(v) => save("show", { show_floor: v })}
            disabled={saving === "show" || h.floor === null || h.floor === undefined}
            label="Show my floor on my posts"
            hint="Helps people find you. Your room number is never shown."
          />
        </>
      )}
      {status.enabled && (
        <Toggle
          checked={Boolean(status.alerts)}
          onChange={(v) => save("alerts", { alerts: v })}
          disabled={saving === "alerts" || !h?.active}
          label={
            <span className="inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Block alerts
            </span>
          }
          hint="A ping when Night Deals opens and a short digest of new posts. Never after quiet hours, at most a few a night."
        />
      )}
      <Link to="/night" className="inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-[var(--accent-text)]">
        <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Open Night Deals
      </Link>

      <BlockPicker open={picker} onClose={() => setPicker(false)} current={h?.active ? h : null} onSaved={() => refresh()} />
    </div>
  );
}
