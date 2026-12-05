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
  Pencil,
  Ruler,
  User as UserIcon,
  X,
} from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { useAuth } from "@/components/AuthProvider";
import { readSizingMeasurements, useSavedLookIds, validateImageFile } from "@/lib/atelier-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export const Route = createFileRoute("/profile")({
  component: Profile,
});

const defaultMeasurements = [
  { label: "Bust", value: "—" },
  { label: "Waist", value: "—" },
  { label: "Hip", value: "—" },
  { label: "Shoulder", value: "—" },
  { label: "Sleeve", value: "—" },
  { label: "Inseam", value: "—" },
];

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
  const { user, profile, avatarUrl, isAuthReady, signOut, updateProfile } = useAuth();
  const savedIds = useSavedLookIds();
  const localMeasurements = readSizingMeasurements();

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

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  const displayMeasurements = defaultMeasurements.map((item) => ({
    label: item.label,
    value: localMeasurements?.[item.label] || item.value,
  }));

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

  const displayName = profile?.display_name || user?.email || "Atelier Customer";
  const neighborhood = profile?.neighborhood || "Bengaluru";
  const preferences = profile?.style_preferences ?? [];
  const displayedAvatar = pendingAvatarPreview ?? avatarUrl;

  return (
    <MobileFrame>
      <TopBar />

      <section className="px-6 pt-2 pb-6 animate-reveal">
        {!isAuthReady ? (
          <div className="flex items-center gap-4">
            <div className="size-20 rounded-full glass animate-pulse" />
            <div className="space-y-2 flex-1">
              <div className="h-6 w-36 rounded-lg glass animate-pulse" />
              <div className="h-3 w-28 rounded-lg glass animate-pulse" />
            </div>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-4 min-w-0">
                <div className="size-20 rounded-full overflow-hidden glass ring-1 ring-white/40 shrink-0 flex items-center justify-center">
                  {displayedAvatar ? (
                    <img
                      src={displayedAvatar}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="size-8 text-zinc-soft" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="font-serif text-2xl truncate">{displayName}</h1>
                    <BadgeCheck className="size-4 text-ink fill-lime shrink-0" strokeWidth={2.5} />
                  </div>
                  <p className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest mt-1 truncate">
                    {user.email} · {neighborhood}
                  </p>
                  {preferences.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {preferences.map((pref) => (
                        <span
                          key={pref}
                          className="px-2 py-0.5 glass text-[10px] font-medium rounded-full"
                        >
                          {pref}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {!isEditing && (
                <button
                  type="button"
                  onClick={startEditing}
                  className="px-3 py-1.5 rounded-full glass-card text-xs font-medium inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                >
                  <Pencil className="size-3" />
                  <span>Edit Profile</span>
                </button>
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

      {/* Measurement Ledger */}
      <section className="px-6 animate-reveal [animation-delay:120ms]">
        <div className="glass-ink text-white rounded-3xl p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime to-transparent" />
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                <Ruler className="size-3.5 text-lime" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-white/60">
                  Sizing Profile
                </span>
              </div>
              <p className="font-serif text-xl mt-2 italic">
                {localMeasurements ? "Saved locally" : "Not recorded yet"}
              </p>
            </div>
            <span className="text-[9px] font-mono px-2 py-0.5 glass-bright text-ink rounded-full uppercase tracking-wider">
              {user ? "Customer" : "Local"}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-5">
            {displayMeasurements.map((m) => (
              <div key={m.label} className="glass rounded-xl p-3">
                <p className="text-[9px] font-mono text-ink/50 uppercase tracking-wider">
                  {m.label}
                </p>
                <p className="font-serif text-lg mt-1 text-ink">{m.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 mt-6 pb-36 animate-reveal [animation-delay:200ms]">
        <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-soft mb-3">
          Account
        </h3>
        {signOutError && (
          <p role="alert" className="text-xs text-destructive mb-3">
            {signOutError}
          </p>
        )}
        <div className="glass-card rounded-2xl divide-y divide-ink/5">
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
