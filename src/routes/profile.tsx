import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronRight,
  Heart,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Ruler,
  User as UserIcon,
  X,
} from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { useAuth } from "@/components/AuthProvider";
import {
  buildCloudSizingFromLocal,
  DEFAULT_SIZING_GUIDE,
  estimateClothingSizeFromBody,
  hasLocalSizingData,
  markSizingImportDeclined,
  readSizingImportDeclined,
  saveSizingGuideProfile,
  saveSizingMeasurements,
  useSavedLookIds,
  useSizingGuideProfile,
  useSizingMeasurements,
  validateImageFile,
  type CloudSizingProfile,
  type HeightUnit,
  type MeasurementUnit,
  type WeightUnit,
} from "@/lib/atelier-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export const Route = createFileRoute("/profile")({
  component: Profile,
});

const MEASUREMENT_FIELDS = ["Bust", "Waist", "Hip", "Shoulder", "Sleeve", "Inseam"] as const;
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"] as const;

function stripMeasurementUnit(raw: string | undefined): string {
  if (!raw) return "";
  return raw.replace(/\s*(in|cm)$/i, "").trim();
}

function detectMeasurementUnit(measurements: Record<string, string> | null): MeasurementUnit {
  if (!measurements) return "in";
  for (const key of MEASUREMENT_FIELDS) {
    const val = measurements[key];
    if (val && /\bcm\b/i.test(val)) return "cm";
  }
  return "in";
}

const STYLE_OPTIONS = [
  "Old Money",
  "Minimal",
  "Korean Fashion",
  "Streetwear",
  "Luxury Formal",
  "Oversized",
  "Casual",
] as const;

const AVATAR_BUCKET = "profile-avatars";

function getAvatarExtension(mimeType: string): string {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

function Profile() {
  const { user, profile, avatarUrl, isAuthReady, signOut, updateProfile, updateSizingProfile } =
    useAuth();
  const savedIds = useSavedLookIds();
  const localMeasurements = useSizingMeasurements();
  const localSizingGuide = useSizingGuideProfile();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editNeighborhood, setEditNeighborhood] = useState("");
  const [editPreferences, setEditPreferences] = useState<string[]>([]);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [isEditingSizing, setIsEditingSizing] = useState(false);
  const [heightUnit, setHeightUnit] = useState<HeightUnit>("cm");
  const [heightCm, setHeightCm] = useState("");
  const [heightFeet, setHeightFeet] = useState("");
  const [heightInches, setHeightInches] = useState("");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [weightValue, setWeightValue] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [measurementUnit, setMeasurementUnit] = useState<MeasurementUnit>("in");
  const [manualDraft, setManualDraft] = useState<Record<string, string>>({});
  const [isSavingSizing, setIsSavingSizing] = useState(false);
  const [isImportingLocal, setIsImportingLocal] = useState(false);
  const [importDeclined, setImportDeclined] = useState(false);
  const [sizingError, setSizingError] = useState<string | null>(null);
  const [sizingNotice, setSizingNotice] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  useEffect(() => {
    if (user?.id) {
      setImportDeclined(readSizingImportDeclined(user.id));
    } else {
      setImportDeclined(false);
    }
  }, [user?.id]);

  const isCloudSizing = Boolean(user && isSupabaseConfigured());
  const cloudSizing = profile?.sizing_profile ?? null;
  const activeMeasurements = isCloudSizing
    ? (cloudSizing?.measurements ?? null)
    : localMeasurements;
  const activeSizingGuide = isCloudSizing ? cloudSizing : localSizingGuide;

  const displayMeasurements = MEASUREMENT_FIELDS.map((label) => ({
    label,
    value: activeMeasurements?.[label] || "—",
  }));

  const hasManualMeasurements = displayMeasurements.some((item) => item.value !== "—");
  const hasSizingGuide = Boolean(
    activeSizingGuide &&
    (activeSizingGuide.selectedSize ||
      activeSizingGuide.suggestedSize ||
      activeSizingGuide.heightCm ||
      activeSizingGuide.heightFeet ||
      activeSizingGuide.weightValue),
  );

  const canOfferLocalImport = Boolean(
    isCloudSizing &&
    isAuthReady &&
    profile &&
    !profile.sizing_profile &&
    !importDeclined &&
    hasLocalSizingData(localMeasurements, localSizingGuide),
  );

  const liveSuggestedSize = estimateClothingSizeFromBody({
    heightUnit,
    heightCm,
    heightFeet,
    heightInches,
    weightUnit,
    weightValue,
  });

  function startEditingSizing() {
    const base = activeSizingGuide ?? DEFAULT_SIZING_GUIDE;
    setHeightUnit(base.heightUnit);
    setHeightCm(base.heightCm);
    setHeightFeet(base.heightFeet);
    setHeightInches(base.heightInches);
    setWeightUnit(base.weightUnit);
    setWeightValue(base.weightValue);
    setSelectedSize(base.selectedSize);
    setMeasurementUnit(
      activeSizingGuide?.measurementUnit ?? detectMeasurementUnit(activeMeasurements),
    );
    const draft: Record<string, string> = {};
    for (const field of MEASUREMENT_FIELDS) {
      draft[field] = stripMeasurementUnit(activeMeasurements?.[field]);
    }
    setManualDraft(draft);
    setSizingError(null);
    setSizingNotice(null);
    setIsEditingSizing(true);
  }

  function cancelEditingSizing() {
    setSizingError(null);
    setIsEditingSizing(false);
  }

  async function handleSaveSizing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingSizing || isImportingLocal) return;
    setSizingError(null);
    setSizingNotice(null);

    if (heightUnit === "cm" && heightCm.trim()) {
      const parsed = Number.parseFloat(heightCm);
      if (!Number.isFinite(parsed) || parsed < 100 || parsed > 250) {
        setSizingError("Please enter a valid height between 100 and 250 cm.");
        return;
      }
    }
    if (heightUnit === "ft_in" && (heightFeet.trim() || heightInches.trim())) {
      const ft = Number.parseFloat(heightFeet || "0");
      const inches = Number.parseFloat(heightInches || "0");
      if (
        !Number.isFinite(ft) ||
        ft < 3 ||
        ft > 8 ||
        !Number.isFinite(inches) ||
        inches < 0 ||
        inches >= 12
      ) {
        setSizingError("Please enter a valid height in feet (3–8) and inches (0–11.9).");
        return;
      }
    }
    if (weightValue.trim()) {
      const w = Number.parseFloat(weightValue);
      const min = weightUnit === "kg" ? 30 : 66;
      const max = weightUnit === "kg" ? 220 : 485;
      if (!Number.isFinite(w) || w < min || w > max) {
        setSizingError(`Please enter a valid weight between ${min} and ${max} ${weightUnit}.`);
        return;
      }
    }

    const nextMeasurements: Record<string, string> = {};
    for (const field of MEASUREMENT_FIELDS) {
      const raw = (manualDraft[field] ?? "").trim();
      if (!raw) continue;
      const parsed = Number.parseFloat(raw);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 300) {
        setSizingError(`Please enter a valid positive number for ${field}.`);
        return;
      }
      nextMeasurements[field] = `${parsed} ${measurementUnit}`;
    }

    const suggested = liveSuggestedSize ?? "";
    const trimmedSelected = selectedSize.trim();

    if (isCloudSizing) {
      const cloudPayload: CloudSizingProfile = {
        heightUnit,
        heightCm: heightCm.trim(),
        heightFeet: heightFeet.trim(),
        heightInches: heightInches.trim(),
        weightUnit,
        weightValue: weightValue.trim(),
        suggestedSize: suggested,
        selectedSize: trimmedSelected,
        sizeSource: trimmedSelected ? "manual" : suggested ? "estimated" : null,
        measurementUnit,
        measurements: nextMeasurements,
        updatedAt: new Date().toISOString(),
      };

      setIsSavingSizing(true);
      try {
        await updateSizingProfile(cloudPayload);
        setIsEditingSizing(false);
        setSizingNotice("Sizing profile saved to your account.");
      } catch (error) {
        setSizingError(
          error instanceof Error ? error.message : "Unable to save sizing profile to your account.",
        );
      } finally {
        setIsSavingSizing(false);
      }
      return;
    }

    saveSizingMeasurements(nextMeasurements);
    saveSizingGuideProfile({
      heightUnit,
      heightCm: heightCm.trim(),
      heightFeet: heightFeet.trim(),
      heightInches: heightInches.trim(),
      weightUnit,
      weightValue: weightValue.trim(),
      suggestedSize: suggested,
      selectedSize: trimmedSelected,
      measurementUnit,
    });

    setIsEditingSizing(false);
    setSizingNotice("Sizing profile saved locally on this device.");
  }

  async function handleImportLocalSizing() {
    if (!user || isImportingLocal || isSavingSizing) return;
    const payload = buildCloudSizingFromLocal(localMeasurements, localSizingGuide);
    if (!payload) return;

    setSizingError(null);
    setSizingNotice(null);
    setIsImportingLocal(true);
    try {
      await updateSizingProfile(payload);
      setSizingNotice("Device sizing profile imported to your account.");
    } catch (error) {
      setSizingError(
        error instanceof Error ? error.message : "Unable to import local sizing profile.",
      );
    } finally {
      setIsImportingLocal(false);
    }
  }

  function handleDeclineLocalImport() {
    if (!user) return;
    markSizingImportDeclined(user.id);
    setImportDeclined(true);
    setSizingError(null);
  }

  function startEditing() {
    setEditName(profile?.display_name ?? "");
    setEditNeighborhood(profile?.neighborhood ?? "");
    setEditPreferences(profile?.style_preferences ?? []);
    setPendingAvatarFile(null);
    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
      setPendingAvatarPreview(null);
    }
    setProfileError(null);
    setProfileNotice(null);
    setIsEditing(true);
  }

  function cancelEditing() {
    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
      setPendingAvatarPreview(null);
    }
    setPendingAvatarFile(null);
    setProfileError(null);
    setIsEditing(false);
  }

  function handleAvatarSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setProfileError(validationError);
      return;
    }

    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
    }
    setPendingAvatarFile(file);
    setPendingAvatarPreview(URL.createObjectURL(file));
    setProfileError(null);
  }

  function toggleStylePreference(style: string) {
    setEditPreferences((prev) =>
      prev.includes(style) ? prev.filter((item) => item !== style) : [...prev, style],
    );
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingProfile || !user) return;

    const trimmedName = editName.trim();
    if (trimmedName.length < 2) {
      setProfileError("Display name must be at least 2 characters.");
      return;
    }

    setProfileError(null);
    setProfileNotice(null);
    setIsSavingProfile(true);

    let nextAvatarPath: string | undefined;
    let avatarWarning: string | null = null;

    if (pendingAvatarFile && isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      const ext = getAvatarExtension(pendingAvatarFile.type);
      const targetPath = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(targetPath, pendingAvatarFile, {
          contentType: pendingAvatarFile.type,
          upsert: true,
        });

      if (uploadError) {
        avatarWarning =
          "Profile details saved, but avatar upload requires the private profile-avatars storage bucket migration.";
      } else {
        nextAvatarPath = targetPath;
      }
    }

    try {
      await updateProfile({
        displayName: trimmedName,
        neighborhood: editNeighborhood.trim(),
        stylePreferences: editPreferences,
        avatarPath: nextAvatarPath,
      });

      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
        setPendingAvatarPreview(null);
      }
      setPendingAvatarFile(null);
      setIsEditing(false);
      setProfileNotice(avatarWarning ?? "Profile updated.");
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : "Unable to update profile. Please try again.",
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    setSignOutError(null);
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Unable to sign out.");
    } finally {
      setIsSigningOut(false);
    }
  }

  const displayName = profile?.display_name || "Atelier Customer";
  const neighborhood = profile?.neighborhood || "Bengaluru";
  const preferences = profile?.style_preferences ?? [];
  const displayedAvatar = pendingAvatarPreview ?? avatarUrl;

  return (
    <MobileFrame>
      <TopBar />

      <section className="px-6 pt-2 pb-6 animate-reveal">
        {!isAuthReady ? (
          <div className="bg-beige/75 dark:bg-[#1a1a18] border border-border rounded-3xl p-5 flex items-center gap-4">
            <div className="size-16 sm:size-[72px] rounded-full bg-ink/5 animate-pulse shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-6 w-36 rounded-lg bg-ink/5 animate-pulse" />
              <div className="h-3 w-28 rounded-lg bg-ink/5 animate-pulse" />
            </div>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="bg-beige/75 dark:bg-[#1a1a18] border border-border rounded-3xl p-5 shadow-[0_8px_24px_-12px_rgba(26,26,26,0.08)] dark:shadow-none">
              <div className="flex items-start gap-4">
                <div className="size-16 sm:size-[72px] rounded-full overflow-hidden bg-offwhite ring-1 ring-ink/10 shrink-0 flex items-center justify-center">
                  {displayedAvatar ? (
                    <img
                      src={displayedAvatar}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="size-7 text-zinc-soft" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h1 className="font-serif text-2xl leading-tight break-words inline-flex flex-wrap items-center gap-1.5 text-ink">
                        <span>{displayName}</span>
                        <BadgeCheck
                          className="size-4 text-[#191a18] fill-lime shrink-0"
                          strokeWidth={2.5}
                        />
                      </h1>
                      <p className="text-xs text-zinc-soft mt-1.5 flex items-center gap-1.5">
                        <MapPin className="size-3 shrink-0" />
                        <span>{neighborhood}</span>
                      </p>
                    </div>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={startEditing}
                        className="px-3 py-1 rounded-full border border-border bg-offwhite/70 dark:bg-white/[0.04] hover:bg-ink/5 text-xs font-medium text-ink/85 inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                      >
                        <Pencil className="size-3" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {preferences.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-border/70 flex flex-wrap gap-1.5">
                  {preferences.map((pref) => (
                    <span
                      key={pref}
                      className="px-2.5 py-0.5 rounded-full bg-offwhite/80 dark:bg-white/[0.05] border border-border text-[11px] font-medium text-ink/80"
                    >
                      {pref}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {profileNotice && !isEditing && (
              <div
                role="status"
                className="rounded-2xl glass px-4 py-3 flex items-start gap-2 text-xs text-ink"
              >
                <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{profileNotice}</p>
              </div>
            )}

            {isEditing && (
              <form
                onSubmit={handleSaveProfile}
                noValidate
                className="glass-card rounded-3xl p-5 space-y-4 animate-reveal"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-soft">
                    Edit Customer Profile
                  </span>
                  <button
                    type="button"
                    onClick={cancelEditing}
                    aria-label="Cancel editing profile"
                    className="text-zinc-soft hover:text-ink"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                {profileError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-ink"
                  >
                    <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
                    <p>{profileError}</p>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <div className="size-14 rounded-full overflow-hidden glass shrink-0 flex items-center justify-center">
                    {displayedAvatar ? (
                      <img
                        src={displayedAvatar}
                        alt="Profile preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon className="size-6 text-zinc-soft" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarSelect}
                      className="sr-only"
                      aria-label="Choose profile photo"
                    />
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={isSavingProfile}
                      className="px-3.5 py-2 rounded-full glass-tint text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Camera className="size-3.5" />
                      <span>{pendingAvatarFile ? "Change Photo" : "Upload Photo"}</span>
                    </button>
                    <p className="text-[10px] font-mono text-zinc-soft mt-1 truncate">
                      {pendingAvatarFile
                        ? `${pendingAvatarFile.name} (preview ready)`
                        : "JPEG, PNG, or WebP up to 5 MB"}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-display-name"
                    className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    value={editName}
                    onChange={(event) => setEditName(event.target.value)}
                    disabled={isSavingProfile}
                    className="w-full rounded-2xl glass px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-ink/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-neighborhood"
                    className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
                  >
                    Neighborhood
                  </label>
                  <input
                    id="profile-neighborhood"
                    type="text"
                    value={editNeighborhood}
                    onChange={(event) => setEditNeighborhood(event.target.value)}
                    placeholder="e.g. Indiranagar, Bengaluru"
                    disabled={isSavingProfile}
                    className="w-full rounded-2xl glass px-4 py-2.5 text-sm outline-none placeholder:text-zinc-soft/70 focus:ring-1 focus:ring-ink/30"
                  />
                </div>

                <div>
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-2">
                    Style Preferences
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {STYLE_OPTIONS.map((style) => {
                      const selected = editPreferences.includes(style);
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => toggleStylePreference(style)}
                          aria-pressed={selected}
                          disabled={isSavingProfile}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                            selected ? "glass-ink text-white" : "glass-tint text-ink"
                          }`}
                        >
                          {style}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="flex-1 glass-ink text-white py-3 rounded-full text-xs font-medium disabled:opacity-60"
                  >
                    {isSavingProfile ? "Saving…" : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditing}
                    disabled={isSavingProfile}
                    className="px-5 py-3 rounded-full glass-tint text-ink text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-5">
            <div className="flex items-center gap-3.5">
              <div className="size-14 rounded-full glass-ink text-lime flex items-center justify-center shrink-0">
                <UserIcon className="size-6" />
              </div>
              <div>
                <h1 className="font-serif text-2xl">Guest Session</h1>
                <p className="text-xs text-zinc-soft mt-0.5">
                  Sign in or create a customer account to sync your Atelier profile.
                </p>
              </div>
            </div>
            <Link
              to="/auth"
              search={{ returnTo: "/profile" }}
              className="mt-4 w-full glass-ink text-white py-3 rounded-full flex items-center justify-center gap-2 text-xs font-medium active:scale-[0.98] transition"
            >
              <LogIn className="size-4" />
              <span>Sign In or Register</span>
            </Link>
          </div>
        )}
      </section>

      {/* Sizing Profile */}
      <section className="px-6 animate-reveal [animation-delay:120ms]">
        <div className="rounded-2xl bg-white/85 dark:bg-white/[0.02] border border-border/70 p-4">
          <div className="flex justify-between items-start gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Ruler className="size-3 text-zinc-soft" />
                <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-zinc-soft/90">
                  Sizing Profile
                </span>
              </div>
              <p className="text-xs text-zinc-soft mt-0.5">
                {isCloudSizing && !isAuthReady
                  ? "Loading account sizing…"
                  : hasManualMeasurements || hasSizingGuide
                    ? isCloudSizing
                      ? "Saved to account"
                      : "Saved locally"
                    : "Not set up yet"}
              </p>
            </div>
            {!isEditingSizing && (
              <button
                type="button"
                disabled={isCloudSizing && !isAuthReady}
                onClick={startEditingSizing}
                className="px-2.5 py-1 rounded-full border border-border/80 hover:bg-ink/[0.04] text-ink/70 hover:text-ink text-[11px] font-medium inline-flex items-center gap-1 shrink-0 transition disabled:opacity-50"
              >
                <Pencil className="size-2.5" />
                <span>Edit Sizing Profile</span>
              </button>
            )}
          </div>

          {sizingNotice && !isEditingSizing && (
            <div
              role="status"
              className="mt-3 rounded-2xl bg-ink/[0.04] border border-ink/8 px-3.5 py-2.5 flex items-center gap-2 text-xs text-ink"
            >
              <CheckCircle2 className="size-4 text-navy dark:text-lime shrink-0" />
              <span>{sizingNotice}</span>
            </div>
          )}

          {sizingError && !isEditingSizing && (
            <div
              role="alert"
              className="mt-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-ink"
            >
              <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
              <p>{sizingError}</p>
            </div>
          )}

          {canOfferLocalImport && (
            <div className="mt-4 rounded-2xl border border-navy/20 bg-ink/[0.03] p-4 space-y-3">
              <div>
                <p className="text-xs font-semibold text-ink">Import device sizing profile?</p>
                <p className="text-xs text-zinc-soft mt-1 leading-relaxed">
                  You have sizing measurements saved on this device. Importing will save them to
                  your Atelier account so they stay available across devices.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isImportingLocal || isSavingSizing}
                  onClick={handleImportLocalSizing}
                  className="px-4 py-2 rounded-full bg-navy text-white text-xs font-medium active:scale-[0.98] transition disabled:opacity-60"
                >
                  {isImportingLocal ? "Importing…" : "Import to Account"}
                </button>
                <button
                  type="button"
                  disabled={isImportingLocal || isSavingSizing}
                  onClick={handleDeclineLocalImport}
                  className="px-4 py-2 rounded-full border border-ink/15 hover:bg-ink/5 text-ink text-xs font-medium transition disabled:opacity-60"
                >
                  Keep Local Only
                </button>
              </div>
            </div>
          )}

          {!isEditingSizing ? (
            <>
              {hasSizingGuide && (
                <div className="mt-3 rounded-xl bg-ink/[0.02] dark:bg-white/[0.02] border border-border/60 px-3 py-2 space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink/90 tabular-nums">
                      {activeSizingGuide?.selectedSize
                        ? `Selected Size · ${activeSizingGuide.selectedSize}`
                        : activeSizingGuide?.suggestedSize
                          ? `Approx. Suggested Size · ${activeSizingGuide.suggestedSize}`
                          : "Body Reference Saved"}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-ink/[0.05] text-ink/70 font-medium">
                      {activeSizingGuide?.selectedSize ? "Custom" : "Approximate Estimate"}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-soft tabular-nums leading-snug">
                    {[
                      activeSizingGuide?.heightUnit === "cm" && activeSizingGuide.heightCm
                        ? `Height ${activeSizingGuide.heightCm} cm`
                        : activeSizingGuide?.heightUnit === "ft_in" &&
                            (activeSizingGuide.heightFeet || activeSizingGuide.heightInches)
                          ? `Height ${activeSizingGuide.heightFeet || "0"} ft ${activeSizingGuide.heightInches || "0"} in`
                          : null,
                      activeSizingGuide?.weightValue
                        ? `Weight ${activeSizingGuide.weightValue} ${activeSizingGuide.weightUnit}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") ||
                      "Approximate estimate only — can be overridden with manual measurements."}
                  </p>
                </div>
              )}

              <div className="mt-3">
                <p className="text-[11px] font-medium text-zinc-soft mb-1.5">Manual Measurements</p>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {displayMeasurements.map((m) => (
                    <div
                      key={m.label}
                      className="bg-ink/[0.02] dark:bg-white/[0.02] border border-border/60 rounded-xl px-2.5 py-2"
                    >
                      <p className="text-[11px] font-normal text-zinc-soft leading-tight">
                        {m.label}
                      </p>
                      <p className="font-sans text-xs font-medium tabular-nums mt-0.5 text-ink/90 leading-tight">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveSizing} noValidate className="mt-4 space-y-4">
              {sizingError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-ink"
                >
                  <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
                  <p>{sizingError}</p>
                </div>
              )}

              {/* Guided Size Suggestion */}
              <div className="rounded-2xl bg-ink/[0.03] border border-ink/8 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">Guided Size Suggestion</span>
                  <span className="text-[11px] text-zinc-soft">Optional · Estimate only</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="sizing-height" className="text-xs font-medium text-ink">
                        Height
                      </label>
                      <div className="flex rounded-full bg-ink/[0.06] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setHeightUnit("cm")}
                          className={`px-2.5 py-0.5 rounded-full transition ${
                            heightUnit === "cm"
                              ? "bg-navy text-white font-medium"
                              : "text-zinc-soft hover:text-ink"
                          }`}
                        >
                          cm
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeightUnit("ft_in")}
                          className={`px-2.5 py-0.5 rounded-full transition ${
                            heightUnit === "ft_in"
                              ? "bg-navy text-white font-medium"
                              : "text-zinc-soft hover:text-ink"
                          }`}
                        >
                          ft/in
                        </button>
                      </div>
                    </div>
                    {heightUnit === "cm" ? (
                      <input
                        id="sizing-height"
                        type="number"
                        inputMode="decimal"
                        placeholder="e.g. 175"
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        className="w-full rounded-xl bg-offwhite border border-ink/12 px-3 py-2 text-sm tabular-nums text-ink placeholder:text-zinc-soft/70 outline-none focus:ring-1 focus:ring-navy"
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          id="sizing-height"
                          type="number"
                          inputMode="numeric"
                          placeholder="ft (e.g. 5)"
                          value={heightFeet}
                          onChange={(e) => setHeightFeet(e.target.value)}
                          className="w-full rounded-xl bg-offwhite border border-ink/12 px-3 py-2 text-sm tabular-nums text-ink placeholder:text-zinc-soft/70 outline-none focus:ring-1 focus:ring-navy"
                        />
                        <input
                          type="number"
                          inputMode="decimal"
                          placeholder="in (e.g. 9)"
                          aria-label="Height inches"
                          value={heightInches}
                          onChange={(e) => setHeightInches(e.target.value)}
                          className="w-full rounded-xl bg-offwhite border border-ink/12 px-3 py-2 text-sm tabular-nums text-ink placeholder:text-zinc-soft/70 outline-none focus:ring-1 focus:ring-navy"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="sizing-weight" className="text-xs font-medium text-ink">
                        Weight
                      </label>
                      <div className="flex rounded-full bg-ink/[0.06] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setWeightUnit("kg")}
                          className={`px-2.5 py-0.5 rounded-full transition ${
                            weightUnit === "kg"
                              ? "bg-navy text-white font-medium"
                              : "text-zinc-soft hover:text-ink"
                          }`}
                        >
                          kg
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeightUnit("lb")}
                          className={`px-2.5 py-0.5 rounded-full transition ${
                            weightUnit === "lb"
                              ? "bg-navy text-white font-medium"
                              : "text-zinc-soft hover:text-ink"
                          }`}
                        >
                          lb
                        </button>
                      </div>
                    </div>
                    <input
                      id="sizing-weight"
                      type="number"
                      inputMode="decimal"
                      placeholder={weightUnit === "kg" ? "e.g. 70" : "e.g. 154"}
                      value={weightValue}
                      onChange={(e) => setWeightValue(e.target.value)}
                      className="w-full rounded-xl bg-offwhite border border-ink/12 px-3 py-2 text-sm tabular-nums text-ink placeholder:text-zinc-soft/70 outline-none focus:ring-1 focus:ring-navy"
                    />
                  </div>
                </div>

                {liveSuggestedSize && (
                  <div className="rounded-xl bg-ink/[0.04] border border-ink/8 px-3.5 py-2.5 space-y-1">
                    <p className="text-xs text-ink">
                      Approximate suggested size:{" "}
                      <span className="font-semibold">{liveSuggestedSize}</span>
                    </p>
                    <p className="text-[11px] text-zinc-soft leading-relaxed">
                      Estimate only based on height &amp; weight — not a body measurement or
                      guaranteed fit. Manual measurements below are never overwritten.
                    </p>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-ink">
                      Preferred Size (optional override)
                    </span>
                    {selectedSize && (
                      <button
                        type="button"
                        onClick={() => setSelectedSize("")}
                        className="text-[11px] text-zinc-soft hover:text-ink"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SIZE_OPTIONS.map((size) => {
                      const isSelected = selectedSize === size;
                      const isSuggested = !selectedSize && liveSuggestedSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(isSelected ? "" : size)}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                            isSelected
                              ? "bg-navy text-white"
                              : isSuggested
                                ? "bg-ink/[0.08] text-ink ring-1 ring-navy/40"
                                : "bg-ink/[0.04] text-ink/80 hover:bg-ink/[0.08]"
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Manual Measurements */}
              <div className="rounded-2xl bg-ink/[0.03] border border-ink/8 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">Manual Measurements</span>
                  <div className="flex rounded-full bg-ink/[0.06] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setMeasurementUnit("in")}
                      className={`px-2.5 py-0.5 rounded-full transition ${
                        measurementUnit === "in"
                          ? "bg-navy text-white font-medium"
                          : "text-zinc-soft hover:text-ink"
                      }`}
                    >
                      in
                    </button>
                    <button
                      type="button"
                      onClick={() => setMeasurementUnit("cm")}
                      className={`px-2.5 py-0.5 rounded-full transition ${
                        measurementUnit === "cm"
                          ? "bg-navy text-white font-medium"
                          : "text-zinc-soft hover:text-ink"
                      }`}
                    >
                      cm
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {MEASUREMENT_FIELDS.map((field) => (
                    <div key={field}>
                      <label
                        htmlFor={`measure-${field.toLowerCase()}`}
                        className="block text-xs font-medium text-ink mb-1"
                      >
                        {field}{" "}
                        <span className="font-normal text-zinc-soft">({measurementUnit})</span>
                      </label>
                      <input
                        id={`measure-${field.toLowerCase()}`}
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        placeholder="Optional"
                        value={manualDraft[field] ?? ""}
                        onChange={(e) =>
                          setManualDraft((prev) => ({ ...prev, [field]: e.target.value }))
                        }
                        className="w-full rounded-xl bg-offwhite border border-ink/12 px-3 py-2 text-sm tabular-nums text-ink placeholder:text-zinc-soft/70 outline-none focus:ring-1 focus:ring-navy"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isSavingSizing}
                  className="flex-1 py-3 rounded-full bg-navy text-white text-xs font-medium active:scale-[0.98] transition disabled:opacity-60"
                >
                  {isSavingSizing ? "Saving…" : "Save Sizing Profile"}
                </button>
                <button
                  type="button"
                  disabled={isSavingSizing}
                  onClick={cancelEditingSizing}
                  className="px-5 py-3 rounded-full border border-ink/15 text-ink text-xs font-medium hover:bg-ink/5 transition disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <section className="px-6 mt-6 pb-36 animate-reveal [animation-delay:200ms]">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-soft mb-3">
          Account
        </h3>
        {signOutError && (
          <p role="alert" className="text-xs text-destructive mb-3">
            {signOutError}
          </p>
        )}
        <div className="glass-card rounded-2xl divide-y divide-ink/5">
          {user?.email && (
            <div className="w-full px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 shrink-0">
                <Mail className="size-4 text-ink" />
                <span className="text-sm font-medium">Account Email</span>
              </div>
              <span className="text-xs text-zinc-soft text-right break-all">{user.email}</span>
            </div>
          )}

          <Link
            to="/discover"
            search={{ saved: true }}
            className="w-full px-4 py-4 flex items-center justify-between active:bg-beige/50 transition"
          >
            <div className="flex items-center gap-3">
              <Heart className="size-4 text-ink" />
              <span className="text-sm font-medium">Saved Looks</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-soft">
              <span className="text-xs font-mono">{savedIds.length}</span>
              <ChevronRight className="size-4" />
            </div>
          </Link>

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="w-full px-4 py-4 flex items-center justify-between active:bg-beige/50 transition disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <LogOut className="size-4 text-ink" />
                <span className="text-sm font-medium">
                  {isSigningOut ? "Signing out…" : "Sign out"}
                </span>
              </div>
              <ChevronRight className="size-4 text-zinc-soft" />
            </button>
          ) : (
            <Link
              to="/auth"
              search={{ returnTo: "/profile" }}
              className="w-full px-4 py-4 flex items-center justify-between active:bg-beige/50 transition"
            >
              <div className="flex items-center gap-3">
                <LogIn className="size-4 text-ink" />
                <span className="text-sm font-medium">Sign in / Register</span>
              </div>
              <ChevronRight className="size-4 text-zinc-soft" />
            </Link>
          )}
        </div>
        <p className="text-center text-[10px] font-mono text-zinc-soft mt-6 uppercase tracking-widest">
          Atelier · v0.1 · Bengaluru
        </p>
      </section>

      <BottomDock />
    </MobileFrame>
  );
}
