/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from "react";
import Select from "../../../components/ui/Select.jsx";
import { toast } from "../../../components/ui/toast.js";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  Camera,
  Lock,
  LogOut,
  MessageCircle,
  Mail,
  MapPin,
  Moon,
  Palette,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { uploadImage } from "../../../utils/imageUpload.js";
import AvatarComponent from "../../../components/common/AvatarComponent.jsx";
import { useUser, clearAccountScopedStorage } from "../../../context/useUserContext.jsx";
import { useCampus } from "../../../context/CampusContext.jsx";
import { logoutUser } from "../../auth/api/authApi";
import { getUserProducts } from "../../product/api/productApi.js";
import PickupSpotModal from "../components/PickupSpotModal.jsx";
import AlertDialogDemo from "../components/Deletebutton.jsx";
import { AccountLayout, Panel, TabBar, btnDanger, btnPrimary, btnSecondary } from "../components/account/AccountKit.jsx";
import { cn } from "../../../utils/cn.js";
import SecuritySettings from "../components/SecuritySettings.jsx";
import ChatSettings from "../components/ChatSettings.jsx";
import {
  getUserProfile,
  createPickupSpot,
  deletePickupSpot,
  getUserPickupSpots,
  setPrimaryPickupSpot,
  updatePickupSpot,
  updateAvatar,
  updateProfile,
  removeAvatar,
  getGenderChangeStatus,
} from "../api/userApi";
import GenderChangeRequest from "../components/GenderChangeRequest.jsx";
import CollegeVerification from "../components/CollegeVerification.jsx";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import VerifiedTick from "../../../components/common/VerifiedTick.jsx";
import AppearanceSettings from "../components/AppearanceSettings.jsx";
import HostelSettingsCard from "../../nightMart/components/HostelSettingsCard.jsx";

const tabs = ["Profile", "Security", "Pickup Spots", "Chat", "Appearance", "College email", "Night Deals"];

// Section nav: what each section is for (shown in the sidebar + as the
// section subtitle).
const SECTION_META = {
  Profile: { icon: User, hint: "Photo, contact details and campus" },
  Security: { icon: Lock, hint: "Password and sign-in" },
  "Pickup Spots": { icon: MapPin, hint: "Where buyers meet you" },
  Chat: { icon: MessageCircle, hint: "Read receipts, typing and wallpaper" },
  Appearance: { icon: Palette, hint: "Theme for this device" },
  "College email": { icon: BadgeCheck, hint: "Get the verified tick so buyers know you're a real student." },
  "Night Deals": { icon: Moon, hint: "Your hostel block, floor and late-night alerts" },
};

const formatMemberSince = (date) => {
  if (!date) return "Member since date unavailable";

  return `Member since ${new Date(date).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  })}`;
};

const formatPhone = (phone) => {
  if (!phone) return "Not added";
  return phone.startsWith("+") ? phone : `+91 ${phone}`;
};

function Settings() {
  const navigate = useNavigate();
  const { userDetails: contextUserDetails, updateUserDetails, clearUserData } = useUser();
  const { campuses, campus: activeCampus } = useCampus();

  // ?tab=security etc. deep-links straight to a section.
  const [searchParams, setSearchParams] = useSearchParams();
  // "College email" keeps the old ?tab=verification link working.
  // "Night Deals" keeps its ?tab=night-mart links (its old name).
  const tabSlug = (t) => (t === "College email" ? "verification" : t === "Night Deals" ? "night-mart" : t.toLowerCase().split(" ").join("-"));
  const activeTab = tabs.find((t) => tabSlug(t) === searchParams.get("tab")) || "Profile";
  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === "Profile") next.delete("tab");
    else next.set("tab", tabSlug(tab));
    setSearchParams(next, { replace: true });
  };
  const [userDetails, setUserDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [campusSlug, setCampusSlug] = useState("");
  // Per-field editing: only one row (phone | campus | gender) is editable at
  // a time, with its own Save/Cancel right there. No global "Edit all".
  const [editingField, setEditingField] = useState(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [pickupSpots, setPickupSpots] = useState([]);
  const [pickupLoading, setPickupLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState(null);
  const [pendingPrimaryId, setPendingPrimaryId] = useState(null);
  const [showCampusConfirm, setShowCampusConfirm] = useState(false);
  const [listingsToMove, setListingsToMove] = useState(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [genderRequest, setGenderRequest] = useState(null);
  const [genderSource, setGenderSource] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (contextUserDetails) {
      setUserDetails(contextUserDetails);
      setPhone(contextUserDetails?.mobile || "");
      setGender(contextUserDetails?.gender || "");
      const slug =
        typeof contextUserDetails?.campus_id === "object"
          ? contextUserDetails.campus_id?.slug
          : null;
      setCampusSlug(slug || "");
      setLoading(false);
    }
  }, [contextUserDetails]);

  useEffect(() => {
    if (contextUserDetails) return;

    const fetchUser = async () => {
      try {
        const res = await getUserProfile();

        if (res.data.success) {
          setUserDetails(res.data.user);
          setPhone(res.data.user?.mobile || "");
          setGender(res.data.user?.gender || "");
          const slug =
            typeof res.data.user?.campus_id === "object"
              ? res.data.user.campus_id?.slug
              : null;
          setCampusSlug(slug || "");
        }
      } catch (err) {
        // Only clear + redirect when the session is truly dead (401 after
        // the interceptor already tried a silent refresh). 403s here are
        // permission/verification issues, not logout signals — the auth
        // context owns session state and will react if needed.
        if (err.response?.status === 401) {
          localStorage.removeItem("isAuthenticated");
          localStorage.removeItem("cachedUserDetails");
          localStorage.removeItem("accessToken");
          navigate("/login");
        } else if (err.response?.status === 403) {
          toast.error(
            err.response?.data?.message || "You don't have access right now.",
          );
        } else {
          toast.error("Failed to load profile");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [contextUserDetails, navigate]);

  const fetchPickupSpots = useCallback(async () => {
    try {
      setPickupLoading(true);
      const res = await getUserPickupSpots();
      if (res.data.success) setPickupSpots(res.data.pickupSpots);
    } catch {
      toast.error("Failed to load pickup spots");
    } finally {
      setPickupLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPickupSpots();
  }, [fetchPickupSpots]);

  const loadGenderStatus = useCallback(async () => {
    try {
      const res = await getGenderChangeStatus();
      if (res.data?.success) {
        setGenderRequest(res.data.genderChangeRequest || null);
        setGenderSource(res.data.genderSource || null);
      }
    } catch {
      // best-effort only
    }
  }, []);

  useEffect(() => {
    loadGenderStatus();
  }, [loadGenderStatus]);

  // From <GenderChangeRequest>: a sent, cancelled or already-decided request.
  const handleGenderRequestChange = (next, { refresh = false } = {}) => {
    if (refresh) {
      loadGenderStatus();
      return;
    }
    setGenderRequest(next);
    // Sent or cancelled: close the row so phone/campus stay editable.
    setEditingField(null);
  };

  // Reset all drafts from the saved profile (used when starting / cancelling).
  const resetDrafts = () => {
    setPhone(userDetails?.mobile || "");
    setGender(userDetails?.gender || "");
    const slug =
      typeof userDetails?.campus_id === "object"
        ? userDetails.campus_id?.slug
        : null;
    setCampusSlug(slug || "");
  };

  const startEditing = (field) => {
    resetDrafts();
    setEditingField(field);
  };

  const cancelEditing = () => {
    resetDrafts();
    setEditingField(null);
  };

  const syncProfileState = (savedUser, moved = 0) => {
    setUserDetails(savedUser);
    updateUserDetails(savedUser);
    setPhone(savedUser?.mobile || "");
    setGender(savedUser?.gender || "");
    const slug =
      typeof savedUser?.campus_id === "object" ? savedUser.campus_id?.slug : null;
    setCampusSlug(slug || "");
    setEditingField(null);
    setShowCampusConfirm(false);
    toast.success(
      moved > 0
        ? `Campus updated · ${moved} listing${moved > 1 ? "s" : ""} moved`
        : "Profile updated successfully",
    );
  };

  // Per-field save — only the edited field is sent to the server.
  const handleSaveField = async (field, confirmed = false) => {
    if (field === "campus") {
      const currentSlug =
        typeof userDetails?.campus_id === "object"
          ? userDetails.campus_id?.slug
          : activeCampus?.slug;
      const changingCampus = Boolean(campusSlug) && campusSlug !== currentSlug;
      if (!changingCampus) {
        setEditingField(null);
        return true;
      }
      // Campus moves relocate live listings — confirm first (same theme modal).
      if (!confirmed) {
        try {
          const res = await getUserProducts();
          const items = res.data?.data || [];
          setListingsToMove(
            items.filter((p) =>
              ["listed", "active"].includes((p.status || "").toLowerCase()),
            ).length,
          );
        } catch {
          setListingsToMove(null);
        }
        setShowCampusConfirm(true);
        return false;
      }
      try {
        setIsSavingProfile(true);
        const res = await updateProfile({ campus_slug: campusSlug });
        if (res.data.success) {
          syncProfileState(res.data.user, res.data.movedListings || 0);
          return true;
        }
        return false;
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to update campus");
        return false;
      } finally {
        setIsSavingProfile(false);
      }
    }

    if (field === "phone") {
      const digits = String(phone).replace(/\D/g, "");
      if ((userDetails?.mobile || "") === digits) {
        setEditingField(null);
        return true;
      }
      // Validate 10-digit Indian mobile starting 6-9, don't silently truncate
      if (!/^[6-9]\d{9}$/.test(digits)) {
        toast.error("Enter a valid 10-digit mobile number starting with 6-9");
        return false;
      }
      try {
        setIsSavingProfile(true);
        const res = await updateProfile({ mobile: digits });
        if (res.data.success) {
          syncProfileState(res.data.user);
          return true;
        }
        return false;
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to update phone");
        return false;
      } finally {
        setIsSavingProfile(false);
      }
    }

    if (field === "gender") {
      // First-set fallback only (locked profiles use admin approval).
      if (!gender || userDetails?.gender) {
        setEditingField(null);
        return true;
      }
      try {
        setIsSavingProfile(true);
        const res = await updateProfile({ gender });
        if (res.data.success) {
          syncProfileState(res.data.user);
          return true;
        }
        return false;
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to update gender");
        return false;
      } finally {
        setIsSavingProfile(false);
      }
    }

    return false;
  };

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;
    setIsUploadingAvatar(true);

    try {
      // Validate file type - allowlist only (SVG excluded to prevent XSS)
      const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      const allowedExts = ["png", "jpg", "jpeg", "webp"];
      const ext = String(file.name || "").split(".").pop()?.toLowerCase() || "";
      if (!allowedTypes.includes(file.type) || !allowedExts.includes(ext)) {
        toast.error("Please select a JPG, PNG or WEBP image.");
        return;
      }

      // Limit file size (5 MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image size should be less than 5 MB.");
        return;
      }

      // Upload to ImageKit
      const uploadedImage = await uploadImage(file, "Avatars");

      // Save in database
      const res = await updateAvatar({
        avatar: {
          url: uploadedImage.url,
          fileId: uploadedImage.fileId,
        },
      });

      if (res.data.success) {
        setUserDetails(res.data.user);
        updateUserDetails(res.data.user);

        toast.success("Profile photo updated successfully");
      }
    } catch (err) {
      console.error(err?.response?.status, err?.response?.data?.message || err?.message);

      toast.error(
        err?.response?.data?.message || "Failed to update profile photo",
      );
    } finally {
      // Reset input so selecting the same image again still triggers onChange
      setIsUploadingAvatar(false);
      event.target.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    setIsRemovingAvatar(true);
    try {
      const res = await removeAvatar();

      if (res.data.success) {
        setUserDetails(res.data.user);
        updateUserDetails(res.data.user);

        toast.success("Profile photo removed successfully");
      }
    } catch (err) {
      console.error(err?.response?.status, err?.response?.data?.message || err?.message);

      toast.error(
        err?.response?.data?.message || "Failed to remove profile photo",
      );
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const handleAddPickupSpot = () => {
    setEditingIndex(null);
    setIsModalOpen(true);
  };

  const handleEditPickupSpot = (index) => {
    setEditingIndex(index);
    setIsModalOpen(true);
  };

  const handleSavePickupSpot = async (data) => {
    try {
      // Enforce the 3-spot cap on save too (create path).
      if (editingIndex === null && pickupSpots.length >= 3) {
        toast.error("Maximum 3 pickup spots allowed");
        return;
      }
      let res;
      if (editingIndex !== null) {
        res = await updatePickupSpot(pickupSpots[editingIndex]?._id, data);
      } else {
        res = await createPickupSpot(data);
      }

      if (res.data.success) {
        toast.success("Pickup spot saved");
        await fetchPickupSpots();
        setIsModalOpen(false);
        setEditingIndex(null);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save pickup spot");
    }
  };

  const handleDeletePickupSpot = async (index) => {
    try {
      await deletePickupSpot(pickupSpots[index]?._id);
      toast.success("Pickup spot deleted");
      fetchPickupSpots();
    } catch {
      toast.error("Failed to delete pickup spot");
    } finally {
      setPendingDeleteIndex(null);
    }
  };

  const handleSetPrimaryPickupSpot = async (id) => {
    try {
      await setPrimaryPickupSpot(id);
      toast.success("Primary pickup spot updated");
      fetchPickupSpots();
    } catch {
      toast.error("Failed to set primary pickup spot");
    } finally {
      setPendingPrimaryId(null);
    }
  };

  const handleLogout = async () => {
    try {
      const res = await logoutUser();

      if (res.data.success) {
        toast.success("Logged out successfully");
        navigate("/login");
      } else {
        toast.error("Logout failed");
      }
    } catch {
      toast.error("Logout failed");
    } finally {
      // Always clear local session regardless of server result.
      try {
        clearUserData();
        clearAccountScopedStorage();
      } catch {
        localStorage.removeItem("isAuthenticated");
        localStorage.removeItem("cachedUserDetails");
        localStorage.removeItem("accessToken");
      }
      navigate("/login");
    }
  };

  const header = {
    seoTitle: "Settings | Unideals",
    title: "Settings",
    description: "Manage your profile, privacy and how buyers reach you.",
    width: "xl",
  };

  if (loading) {
    return (
      <AccountLayout {...header}>
        <div className="space-y-4" aria-hidden="true">
          <div className="browse-shimmer h-10 w-80 max-w-full rounded-lg bg-neutral-100 dark:bg-white/5" />
          <div className="browse-shimmer h-32 rounded-2xl bg-neutral-100 dark:bg-white/5" />
          <div className="browse-shimmer h-64 rounded-2xl bg-neutral-100 dark:bg-white/5" />
        </div>
      </AccountLayout>
    );
  }

  const profileRows = [
    { label: "Full name", value: userDetails?.name || "User", icon: User },
    { label: "Email", value: userDetails?.email || "-", icon: Mail },
    { label: "Phone", value: formatPhone(userDetails?.mobile), icon: Phone, editable: true, field: "phone" },
    {
      label: "Campus",
      value: campuses.find((c) => c.slug === (campusSlug || activeCampus?.slug))?.name || activeCampus?.name || "Not set",
      icon: MapPin,
      editable: true,
      field: "campus",
    },
  ];

  // Same rule as the Overview page: unverified, and their campus supports it.
  const canVerifyCollege =
    userDetails?.is_college_verified === false && userDetails?.college_verification_available === true;
  const collegeEmailValue = userDetails?.is_college_verified
    ? userDetails?.college_email || "Verified"
    : userDetails?.college_verification_available === false
      ? "Coming soon for your campus"
      : "Not added";

  const currentCampusSlug =
    (typeof userDetails?.campus_id === "object" && userDetails.campus_id?.slug) || activeCampus?.slug || "";
  const campusChanged = Boolean(campusSlug) && campusSlug !== currentCampusSlug;
  const hasPhoto = Boolean(userDetails?.avatar?.url);
  const linkBtn = "text-[13px] font-semibold text-[var(--accent-text)] hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline";
  const mutedBtn = "text-[13px] font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-50 dark:text-zinc-400 dark:hover:text-white";

  return (
    <AccountLayout {...header}>
      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-4 space-y-0.5">
            {tabs.map((t) => {
              const Icon = SECTION_META[t].icon;
              const on = t === activeTab;
              return (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() => setActiveTab(t)}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "relative flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      on
                        ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-neutral-200/80 dark:bg-[#1A1D20] dark:ring-neutral-800"
                        : "hover:bg-white/70 dark:hover:bg-white/[0.03]",
                    )}
                  >
                    {on && <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-full bg-[var(--accent)]" aria-hidden="true" />}
                    <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", on ? "text-[var(--accent-text)]" : "text-slate-400 dark:text-zinc-500")} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className={cn("block text-[13.5px] font-semibold", on ? "text-slate-900 dark:text-white" : "text-slate-600 dark:text-zinc-300")}>{t}</span>
                      <span className="block truncate text-[11.5px] text-slate-400 dark:text-zinc-500">{SECTION_META[t].hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
      <TabBar
        className="mb-5 lg:hidden"
        ariaLabel="Settings sections"
        tabs={tabs.map((t) => ({ value: t, label: t }))}
        value={activeTab}
        onChange={setActiveTab}
      />
      <div className={cn("mb-4", activeTab === "College email" ? "block" : "hidden lg:block")}>
        <h2 className="text-[17px] font-semibold tracking-tight text-slate-900 dark:text-white">{activeTab}</h2>
        <p className="text-[13px] text-slate-500 dark:text-zinc-400">{SECTION_META[activeTab].hint}</p>
      </div>

      {activeTab === "Profile" && (
        <div className="flex flex-col gap-4 sm:gap-5">
          <Panel title="Profile photo">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <AvatarComponent
                name={userDetails?.name}
                imageUrl={userDetails?.avatar?.url}
                plan={userDetails?.subscription}
                role={userDetails?.role}
                isOwn
                showBadge
                size="large"
                isLoading={loading}
                shape="square"
                className="rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p className="truncate text-[16px] font-semibold text-slate-900 dark:text-white">{userDetails?.name || "User"}</p>
                  {(userDetails?.is_college_verified || canVerifyCollege) && (
                    <VerifiedTick
                      verified={Boolean(userDetails.is_college_verified)}
                      showUnverified
                      size="md"
                      title={userDetails.is_college_verified ? "You're a verified student" : undefined}
                      description={
                        userDetails.is_college_verified
                          ? "Everyone sees this verified tick next to your name. It tells buyers you confirmed your college email."
                          : undefined
                      }
                    />
                  )}
                </div>
                <p className="text-[13px] text-slate-500 dark:text-zinc-400">
                  {activeCampus?.short_name || activeCampus?.name || "Campus not set"} · {formatMemberSince(userDetails?.createdAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar || isRemovingAvatar}
                  className={btnSecondary}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <ButtonLoader loading={isUploadingAvatar} loadingText="Uploading…">
                    {hasPhoto ? "Change" : "Upload"}
                  </ButtonLoader>
                </button>
                {hasPhoto && (
                  <button type="button" onClick={handleRemoveAvatar} disabled={isUploadingAvatar || isRemovingAvatar} className={btnDanger}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <ButtonLoader loading={isRemovingAvatar} loadingText="Removing…">
                      Remove
                    </ButtonLoader>
                  </button>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="Personal information" padded={false}>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {profileRows.map((row) => {
                const editing = editingField === row.field;
                return (
                  <li key={row.label} className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-6">
                      <p className="shrink-0 text-[13px] font-medium text-slate-500 sm:w-36 sm:pt-px dark:text-zinc-400">{row.label}</p>
                      <div className="min-w-0 flex-1">
                        {editing && row.field === "phone" ? (
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            inputMode="tel"
                            autoComplete="tel-national"
                            placeholder="10 digit mobile number"
                            className="h-10 w-full max-w-xs rounded-lg border border-neutral-200 bg-white px-3 text-[14px] text-slate-900 outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)] dark:border-neutral-700 dark:bg-[#131313] dark:text-white"
                          />
                        ) : editing && row.field === "campus" ? (
                          <>
                            <Select
                              className="max-w-xs"
                              value={campusSlug}
                              onChange={setCampusSlug}
                              placeholder="Select campus"
                              ariaLabel="Campus"
                              options={campuses.map((c) => ({ value: c.slug, label: c.name }))}
                            />
                            {campusChanged && (
                              <p className="mt-1.5 text-[12.5px] font-medium text-amber-600 dark:text-amber-400">
                                Your live listings move to the new campus when you save.
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="break-words text-[14px] font-medium text-slate-900 dark:text-white">{row.value}</p>
                        )}
                      </div>
                    </div>
                    {row.editable &&
                      (editing ? (
                        <span className="flex shrink-0 items-center gap-3 pt-5 sm:pt-0">
                          <button type="button" onClick={cancelEditing} disabled={isSavingProfile} className={mutedBtn}>
                            Cancel
                          </button>
                          <button type="button" onClick={() => handleSaveField(row.field)} disabled={isSavingProfile} className={linkBtn}>
                            <ButtonLoader loading={isSavingProfile} loadingText="Saving…">
                              Save
                            </ButtonLoader>
                          </button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => startEditing(row.field)} disabled={editingField !== null} className={cn(linkBtn, "shrink-0 pt-5 sm:pt-0")}>
                          Edit
                        </button>
                      ))}
                  </li>
                );
              })}

              {/* College email: added and verified in its own section */}
              <li className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-6">
                  <p className="shrink-0 text-[13px] font-medium text-slate-500 sm:w-36 sm:pt-px dark:text-zinc-400">College email</p>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "flex min-w-0 items-center gap-1.5 text-[14px] font-medium",
                        userDetails?.is_college_verified ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-zinc-400",
                      )}
                    >
                      <span className="min-w-0 break-all">{collegeEmailValue}</span>
                      {userDetails?.is_college_verified && <VerifiedTick verified size="sm" />}
                    </p>
                    {canVerifyCollege && (
                      <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-zinc-400">Verify it to get the verified tick next to your name.</p>
                    )}
                  </div>
                </div>
                {userDetails?.college_verification_available !== false && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("College email")}
                    disabled={editingField !== null}
                    className={cn(linkBtn, "shrink-0 pt-5 sm:pt-0")}
                  >
                    {userDetails?.is_college_verified ? "View" : "Add"}
                  </button>
                )}
              </li>

              {/* Gender: set once, then changes need admin approval */}
              <li className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-6">
                  <p className="shrink-0 text-[13px] font-medium text-slate-500 sm:w-36 sm:pt-px dark:text-zinc-400">Gender</p>
                  <div className="min-w-0 flex-1">
                    {editingField === "gender" && !userDetails?.gender ? (
                      <Select
                        className="max-w-xs"
                        value={gender}
                        onChange={setGender}
                        placeholder="Select gender"
                        ariaLabel="Gender"
                        options={[
                          { value: "male", label: "Male" },
                          { value: "female", label: "Female" },
                          { value: "other", label: "Other" },
                        ]}
                      />
                    ) : (
                      <p className="text-[14px] font-medium capitalize text-slate-900 dark:text-white">{userDetails?.gender || "Not added"}</p>
                    )}
                    {userDetails?.gender && editingField !== "gender" && genderRequest?.status === "pending" && (
                      <p className="mt-0.5 text-[12.5px] font-medium text-amber-600 dark:text-amber-400">
                        {genderRequest.idCardOnFile === false
                          ? "ID photo expired. Tap Change to send it again."
                          : `Change to ${genderRequest.requestedGender} is waiting for review`}
                      </p>
                    )}
                    {userDetails?.gender && editingField !== "gender" && genderRequest?.status !== "pending" && genderSource === "google" && (
                      <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-zinc-400">From your Google account</p>
                    )}
                    {userDetails?.gender && editingField === "gender" && (
                      <GenderChangeRequest
                        currentGender={userDetails.gender}
                        request={genderRequest}
                        onRequestChange={handleGenderRequestChange}
                      />
                    )}
                  </div>
                </div>
                {editingField === "gender" ? (
                  <span className="flex shrink-0 items-center gap-3 pt-5 sm:pt-0">
                    <button type="button" onClick={cancelEditing} disabled={isSavingProfile} className={mutedBtn}>
                      {userDetails?.gender ? "Close" : "Cancel"}
                    </button>
                    {!userDetails?.gender && (
                      <button type="button" onClick={() => handleSaveField("gender")} disabled={isSavingProfile || !gender} className={linkBtn}>
                        <ButtonLoader loading={isSavingProfile} loadingText="Saving…">
                          Save
                        </ButtonLoader>
                      </button>
                    )}
                  </span>
                ) : (
                  <button type="button" onClick={() => startEditing("gender")} disabled={editingField !== null} className={cn(linkBtn, "shrink-0 pt-5 sm:pt-0")}>
                    {userDetails?.gender ? "Change" : "Add"}
                  </button>
                )}
              </li>
            </ul>
          </Panel>

          <AccountCard onLogout={handleLogout} />
        </div>
      )}

      {activeTab === "Security" && <SecuritySettings email={userDetails?.email} passwordSet={userDetails?.password_set} />}

      {activeTab === "Pickup Spots" && (
        <div className="flex flex-col gap-4">
          <Panel
            title="Pickup spots"
            description={`${pickupSpots.length}/3`}
            icon={MapPin}
            actions={
              <button type="button" onClick={handleAddPickupSpot} disabled={pickupSpots.length >= 3} className={btnPrimary}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </button>
            }
            padded={false}
          >
            {pickupLoading ? (
              <div className="space-y-3 p-4 sm:p-5" aria-hidden="true">
                {[0, 1].map((i) => (
                  <div key={i} className="browse-shimmer h-16 rounded-xl bg-neutral-100 dark:bg-white/5" />
                ))}
              </div>
            ) : pickupSpots.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-[14px] font-medium text-slate-700 dark:text-zinc-200">No pickup spots yet</p>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-zinc-400">Add a familiar, public campus spot buyers can find easily.</p>
                <button type="button" onClick={handleAddPickupSpot} className={cn(btnPrimary, "mt-4")}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add pickup spot
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {pickupSpots.map((spot, index) => (
                  <li key={spot._id} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <MapPin className={cn("h-4 w-4 shrink-0", spot.isPrimary ? "text-[var(--accent-text)]" : "text-slate-400 dark:text-zinc-500")} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[14px] font-semibold text-slate-900 dark:text-white">
                          <span className="truncate">{spot.name}</span>
                          {spot.isPrimary && (
                            <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-px text-[11px] font-semibold text-[var(--accent-text)]">Primary</span>
                          )}
                        </p>
                        <p className="truncate text-[12.5px] text-slate-500 dark:text-zinc-400">{spot.detail}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {!spot.isPrimary && (
                        <button type="button" onClick={() => setPendingPrimaryId(spot._id)} className={cn(linkBtn, "max-sm:hidden")}>
                          Make primary
                        </button>
                      )}
                      <button type="button" onClick={() => handleEditPickupSpot(index)} className={mutedBtn}>
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteIndex(index)}
                        aria-label={`Delete ${spot.name}`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-zinc-400" title="Never share your hostel room or home address">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            Public campus spots only
          </p>
        </div>
      )}

      {activeTab === "Chat" && (
        <ChatSettings
          user={userDetails}
          onSaved={(chat_settings) => {
            setUserDetails((prev) => (prev ? { ...prev, chat_settings } : prev));
            updateUserDetails({ chat_settings });
          }}
        />
      )}

      {activeTab === "Appearance" && <AppearanceSettings gender={userDetails?.gender} />}

      {activeTab === "Night Deals" && (
        <Panel title="Hostel block" description="Night Deals only shows posts from the block you live in.">
          <HostelSettingsCard />
        </Panel>
      )}

      {activeTab === "College email" && (
        <div className="flex flex-col gap-4 sm:gap-5">
        <CollegeVerification
          onVerified={() => {
            setUserDetails((prev) => (prev ? { ...prev, is_college_verified: true } : prev));
            updateUserDetails({ is_college_verified: true });
          }}
        />
        </div>
      )}

        </div>
      </div>

      <PickupSpotModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSavePickupSpot}
        initialData={editingIndex !== null ? pickupSpots[editingIndex] : { name: "", detail: "", isPrimary: false }}
        mode={editingIndex !== null ? "update" : "create"}
        pickupSpotId={editingIndex !== null ? pickupSpots[editingIndex]?._id : null}
      />

      <ConfirmDialog
        open={showCampusConfirm}
        title="Change campus?"
        message={`${
          listingsToMove !== null
            ? `Move ${listingsToMove} active listing${listingsToMove === 1 ? "" : "s"} to the new campus?`
            : "Move your live listings to the new campus?"
        } Buyers on your old campus will no longer see them.`}
        cancelLabel="Keep campus"
        confirmLabel="Move listings"
        loading={isSavingProfile}
        loadingLabel="Moving…"
        onCancel={() => setShowCampusConfirm(false)}
        onConfirm={() => handleSaveField("campus", true)}
      />
      <ConfirmDialog
        open={pendingDeleteIndex !== null}
        title="Delete pickup spot?"
        message={`“${pickupSpots[pendingDeleteIndex]?.name || ""}” will be removed. Listings using it keep their saved copy.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteIndex(null)}
        onConfirm={() => handleDeletePickupSpot(pendingDeleteIndex)}
      />
      <ConfirmDialog
        open={pendingPrimaryId !== null}
        title="Make this your primary spot?"
        message="New listings will use this spot by default."
        confirmLabel="Make primary"
        onCancel={() => setPendingPrimaryId(null)}
        onConfirm={() => handleSetPrimaryPickupSpot(pendingPrimaryId)}
      />

      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleAvatarChange} />
    </AccountLayout>
  );
}

function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = "Cancel", danger, loading, loadingLabel, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[999] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:px-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-t-3xl border border-neutral-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6 dark:border-neutral-800 dark:bg-[#1A1D20]"
      >
        <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white">{title}</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-500 dark:text-zinc-400">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onCancel} disabled={loading} className={cn(btnSecondary, "h-11")}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(btnPrimary, "h-11", danger && "!bg-red-600 hover:!bg-red-700")}
          >
            <ButtonLoader loading={loading} loadingText={loadingLabel || "Working…"}>
              {confirmLabel}
            </ButtonLoader>
          </button>
        </div>
      </div>
    </div>
  );
}

function AccountCard({ onLogout }) {
  return (
    <Panel title="Account" padded={false}>
      <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
        <div>
          <p className="text-[14px] font-semibold text-slate-900 dark:text-white">Sign out</p>
          <p className="text-[12.5px] text-slate-500 dark:text-zinc-400">Signs you out of Unideals on every device.</p>
        </div>
        <button type="button" onClick={onLogout} className={btnSecondary}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-red-100 bg-red-50/40 px-4 py-4 sm:px-5 dark:border-red-900/30 dark:bg-red-950/10">
        <div>
          <p className="text-[14px] font-semibold text-red-700 dark:text-red-400">Delete account</p>
          <p className="text-[12.5px] text-slate-500 dark:text-zinc-400">Removes your profile and listings. This can&apos;t be undone.</p>
        </div>
        <AlertDialogDemo />
      </div>
    </Panel>
  );
}

export default Settings;
