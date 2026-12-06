import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Heart,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/AuthProvider";
import { createCloudTailoringRequest, type CloudTailoringRequest } from "@/lib/atelier-cloud";
import { fetchDemoStudioBySlug, resolveStudioAvatar } from "@/lib/atelier-demo";
import { ATELIER_IMAGES } from "@/lib/reference-assets";
import {
  catalogItems,
  clearUploadDraft,
  deleteDraftImage,
  deleteReferenceImage,
  loadDraftImages,
  MAX_UPLOAD_IMAGES,
  readUploadDraft,
  saveDraftImage,
  saveOrderRequest,
  saveReferenceImage,
  saveUploadDraft,
  validateImageFile,
  type SavedOrder,
} from "@/lib/atelier-store";

export const Route = createFileRoute("/upload")({
  validateSearch: (search: Record<string, unknown>): { look?: string; tailor?: string } => ({
    look: typeof search.look === "string" ? search.look : undefined,
    tailor: typeof search.tailor === "string" ? search.tailor : undefined,
  }),
  component: UploadPage,
});

type SelectedImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const CATEGORIES = [
  "Co-ords",
  "Shirts",
  "Blazers",
  "Trousers",
  "Knitwear",
  "Dresses",
  "Other",
] as const;
const FIT_OPTIONS = ["Oversized · Tailored", "Relaxed Fit", "Slim Fit", "Structured"] as const;
const BUDGET_OPTIONS = [
  "₹2,500 – ₹4,000",
  "₹3,000 – ₹6,000",
  "₹6,000 – ₹10,000",
  "₹10,000+",
] as const;
const TIMELINE_OPTIONS = ["14 days", "21 days", "30 days", "Flexible"] as const;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type SubmittedConfirmation =
  | {
      mode: "local";
      title: string;
      category: string;
      fit: string;
      timeline: string;
      imageCount: number;
      preferredStudioName?: string;
    }
  | {
      mode: "cloud";
      title: string;
      category: string;
      fit: string;
      timeline: string;
      imageCount: number;
      preferredStudioName?: string;
    };

function toLocalConfirmation(order: SavedOrder): SubmittedConfirmation {
  return {
    mode: "local",
    title: order.garment,
    category: order.category ?? "",
    fit: order.fit,
    timeline: order.timeline,
    imageCount: order.imageIds.length,
    preferredStudioName: order.preferredTailorName,
  };
}

function toCloudConfirmation(request: CloudTailoringRequest): SubmittedConfirmation {
  return {
    mode: "cloud",
    title: request.garment_title,
    category: request.category,
    fit: request.fit_preference,
    timeline: request.timeline,
    imageCount: request.images.length,
    preferredStudioName: request.preferred_tailor?.studio_name,
  };
}

function UploadPage() {
  const { look, tailor } = Route.useSearch();
  const matchedLook = look ? catalogItems.find((item) => item.id === look) : undefined;
  const { user, isAuthReady } = useAuth();
  const queryClient = useQueryClient();

  const [isDraftHydrated, setIsDraftHydrated] = useState(false);
  const [selectedTailorSlug, setSelectedTailorSlug] = useState<string | null>(tailor ?? null);
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [garment, setGarment] = useState(matchedLook?.title ?? "");
  const [category, setCategory] = useState<string>(matchedLook?.category ?? "Co-ords");
  const [fit, setFit] = useState<string>(FIT_OPTIONS[0]);
  const [budget, setBudget] = useState<string>(BUDGET_OPTIONS[1]);
  const [timeline, setTimeline] = useState<string>(TIMELINE_OPTIONS[1]);
  const [notes, setNotes] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [submittedConfirmation, setSubmittedConfirmation] = useState<SubmittedConfirmation | null>(
    null,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replacingIdRef = useRef<string | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    const draft = readUploadDraft();

    if (draft) {
      if (!matchedLook) {
        setGarment(draft.garment);
        setCategory(draft.category);
      }
      setFit(draft.fit);
      setBudget(draft.budget);
      setTimeline(draft.timeline);
      setNotes(draft.notes);
      if (tailor === undefined && draft.selectedTailorSlug) {
        setSelectedTailorSlug(draft.selectedTailorSlug);
      }

      if (draft.imageIds.length > 0) {
        void loadDraftImages(draft.imageIds).then((loaded) => {
          if (!active) return;
          const restored: SelectedImage[] = loaded.map(({ id, file }) => {
            const previewUrl = URL.createObjectURL(file);
            previewUrlsRef.current.add(previewUrl);
            return { id, file, previewUrl };
          });
          setSelectedImages(restored);
        });
      }
    }

    setIsDraftHydrated(true);

    return () => {
      active = false;
    };
    // Hydrate saved draft once on mount; URL ?look= and ?tailor= sync in separate effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (matchedLook) {
      setGarment(matchedLook.title);
      setCategory(matchedLook.category);
    }
  }, [matchedLook]);

  useEffect(() => {
    if (tailor !== undefined) {
      setSelectedTailorSlug(tailor);
    }
  }, [tailor]);

  useEffect(() => {
    if (!isDraftHydrated || submittedConfirmation) return;
    saveUploadDraft({
      garment,
      category,
      fit,
      budget,
      timeline,
      notes,
      selectedTailorSlug,
      imageIds: selectedImages.map((item) => item.id),
    });
  }, [
    isDraftHydrated,
    submittedConfirmation,
    garment,
    category,
    fit,
    budget,
    timeline,
    notes,
    selectedTailorSlug,
    selectedImages,
  ]);

  const selectedStudioQuery = useQuery({
    queryKey: ["demo-tailor-studio", selectedTailorSlug],
    queryFn: () => fetchDemoStudioBySlug(selectedTailorSlug!),
    enabled: Boolean(selectedTailorSlug),
  });

  const resolvedStudio = selectedStudioQuery.data?.studio ?? null;
  const isInvalidTailorSlug = Boolean(
    selectedTailorSlug && !selectedStudioQuery.isLoading && !resolvedStudio,
  );

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const errors: string[] = [];
    const validFiles: File[] = [];

    for (const file of incoming) {
      const error = validateImageFile(file);
      if (error) {
        errors.push(error);
      } else {
        validFiles.push(file);
      }
    }

    setSelectedImages((prev) => {
      const remainingSlots = MAX_UPLOAD_IMAGES - prev.length;
      if (remainingSlots <= 0) {
        errors.unshift(`You can attach up to ${MAX_UPLOAD_IMAGES} inspiration images per request.`);
        return prev;
      }

      const accepted = validFiles.slice(0, remainingSlots);
      if (validFiles.length > remainingSlots) {
        errors.push(
          `Only ${remainingSlots} more image${remainingSlots === 1 ? "" : "s"} could be added (max ${MAX_UPLOAD_IMAGES}).`,
        );
      }

      const nextItems: SelectedImage[] = accepted.map((file) => {
        const id = crypto.randomUUID();
        const previewUrl = URL.createObjectURL(file);
        previewUrlsRef.current.add(previewUrl);
        void saveDraftImage(file, id).catch(() => undefined);
        return {
          id,
          file,
          previewUrl,
        };
      });

      return [...prev, ...nextItems];
    });

    setErrorMessage(errors.length > 0 ? errors[0] : null);
    setSubmittedConfirmation(null);
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      addFiles(event.target.files);
    }
    event.target.value = "";
  }

  function handleReplaceTrigger(id: string) {
    replacingIdRef.current = id;
    replaceInputRef.current?.click();
  }

  function handleReplaceInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const targetId = replacingIdRef.current;
    event.target.value = "";
    replacingIdRef.current = null;

    if (!file || !targetId) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    previewUrlsRef.current.add(nextUrl);
    void saveDraftImage(file, targetId).catch(() => undefined);

    setSelectedImages((prev) =>
      prev.map((item) => {
        if (item.id !== targetId) return item;
        URL.revokeObjectURL(item.previewUrl);
        previewUrlsRef.current.delete(item.previewUrl);
        return { ...item, file, previewUrl: nextUrl };
      }),
    );
    setErrorMessage(null);
  }

  function handleRemoveImage(id: string) {
    setSelectedImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
    void deleteDraftImage(id).catch(() => undefined);
    setErrorMessage(null);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (event.dataTransfer.files.length > 0) {
      addFiles(event.dataTransfer.files);
    }
  }

  function handleResetForAnother() {
    selectedImages.forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      previewUrlsRef.current.delete(item.previewUrl);
    });
    setSelectedImages([]);
    setSelectedTailorSlug(null);
    setSubmittedConfirmation(null);
    setGarment("");
    setCategory("Co-ords");
    setFit(FIT_OPTIONS[0]);
    setBudget(BUDGET_OPTIONS[1]);
    setTimeline(TIMELINE_OPTIONS[1]);
    setNotes("");
    setErrorMessage(null);
    void clearUploadDraft();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !isAuthReady) return;

    const trimmedGarment = garment.trim();
    if (selectedImages.length === 0) {
      setErrorMessage("Please add at least one inspiration image (JPEG, PNG, or WebP).");
      return;
    }
    if (trimmedGarment.length < 2) {
      setErrorMessage("Please enter an outfit title (at least 2 characters) for tailors.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    setSubmitProgress({ current: 0, total: selectedImages.length });

    if (user) {
      try {
        const createdRequest = await createCloudTailoringRequest(
          user.id,
          {
            garmentTitle: trimmedGarment,
            category,
            fitPreference: fit,
            budgetRange: budget,
            timeline,
            notes,
            catalogLookSlug: matchedLook?.id,
            preferredTailorSlug: resolvedStudio?.slug ?? undefined,
          },
          selectedImages.map((image) => image.file),
          (current, total) => setSubmitProgress({ current, total }),
        );

        selectedImages.forEach((item) => {
          URL.revokeObjectURL(item.previewUrl);
          previewUrlsRef.current.delete(item.previewUrl);
        });

        setSelectedImages([]);
        setSelectedTailorSlug(null);
        setGarment("");
        setNotes("");
        setSubmittedConfirmation(toCloudConfirmation(createdRequest));
        await clearUploadDraft();
        await queryClient.invalidateQueries({ queryKey: ["cloud-tailoring-requests", user.id] });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to save your inspiration to your account. Please try again.";
        setErrorMessage(message);
      } finally {
        setIsSubmitting(false);
        setSubmitProgress(null);
      }
      return;
    }

    const savedImageIds: string[] = [];
    const savedImageNames: string[] = [];

    try {
      for (let index = 0; index < selectedImages.length; index += 1) {
        const image = selectedImages[index];
        setSubmitProgress({ current: index + 1, total: selectedImages.length });
        const id = await saveReferenceImage(image.file);
        savedImageIds.push(id);
        savedImageNames.push(image.file.name);
      }

      const order = saveOrderRequest({
        garment: trimmedGarment,
        category,
        fit,
        budget,
        timeline,
        notes: notes.trim(),
        imageIds: savedImageIds,
        imageNames: savedImageNames,
        preferredTailorSlug: resolvedStudio?.slug ?? undefined,
        preferredTailorName: resolvedStudio?.studio_name,
      });

      selectedImages.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
        previewUrlsRef.current.delete(item.previewUrl);
      });

      setSelectedImages([]);
      setSelectedTailorSlug(null);
      setGarment("");
      setNotes("");
      setSubmittedConfirmation(toLocalConfirmation(order));
      await clearUploadDraft();
    } catch (error) {
      await Promise.all(savedImageIds.map((id) => deleteReferenceImage(id).catch(() => undefined)));
      const message =
        error instanceof Error
          ? error.message
          : "Unable to save your inspiration locally. Please try again.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
      setSubmitProgress(null);
    }
  }

  return (
    <MobileFrame>
      <TopBar />

      <section className="px-6 pt-2 pb-6 animate-reveal">
        <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
          Start Order
        </span>
        <h1 className="font-serif text-4xl italic leading-tight mt-1">
          Bring your
          <br />
          inspiration.
        </h1>
      </section>

      {submittedConfirmation ? (
        <section className="px-6 pb-36 animate-reveal">
          <div className="glass-card rounded-3xl p-6 text-center">
            <div className="size-14 rounded-full bg-lime text-ink flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="size-7" strokeWidth={2} />
            </div>
            <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
              {submittedConfirmation.mode === "cloud" ? "Saved to Account" : "Saved Locally"}
            </span>
            <h2 className="font-serif text-2xl mt-1">{submittedConfirmation.title}</h2>
            <p className="text-xs text-zinc-soft mt-2 max-w-[30ch] mx-auto">
              {submittedConfirmation.imageCount} reference image
              {submittedConfirmation.imageCount === 1 ? "" : "s"}{" "}
              {submittedConfirmation.mode === "cloud"
                ? "uploaded privately to your Atelier account."
                : "stored in your browser and ready for tailor matching."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {submittedConfirmation.preferredStudioName && (
                <span className="bg-lime/50 px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider text-ink">
                  Preferred: {submittedConfirmation.preferredStudioName}
                </span>
              )}
              {submittedConfirmation.category && (
                <span className="glass px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider">
                  {submittedConfirmation.category}
                </span>
              )}
              <span className="glass px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider">
                {submittedConfirmation.fit}
              </span>
              <span className="glass px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider">
                {submittedConfirmation.timeline}
              </span>
            </div>

            <div className="mt-6 space-y-2.5">
              <Link
                to="/orders"
                className="w-full glass-ink text-white py-3.5 rounded-full flex items-center justify-center gap-2 text-sm font-medium active:scale-[0.98] transition"
              >
                <span>View in Orders</span>
                <ArrowRight className="size-4" />
              </Link>
              <Button
                type="button"
                variant="ghost"
                onClick={handleResetForAnother}
                className="w-full h-auto py-3 rounded-full glass-tint text-ink text-xs font-medium"
              >
                Upload Another Look
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {selectedTailorSlug && (
            <section className="px-6 mb-4 animate-reveal">
              {selectedStudioQuery.isLoading ? (
                <div className="glass-card rounded-2xl p-4 text-xs font-mono text-zinc-soft uppercase tracking-wider">
                  Loading selected studio…
                </div>
              ) : resolvedStudio ? (
                <div className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-11 rounded-full overflow-hidden ring-1 ring-ink/10 shrink-0">
                      <img
                        src={resolveStudioAvatar(resolvedStudio.slug)}
                        alt={resolvedStudio.studio_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-mono px-2 py-0.5 bg-lime text-[#191a18] rounded-full uppercase tracking-wider">
                          Demo Studio
                        </span>
                      </div>
                      <p className="text-sm font-semibold tracking-tight truncate mt-0.5">
                        {resolvedStudio.studio_name}
                      </p>
                      <p className="text-[10px] font-mono text-zinc-soft flex items-center gap-1 truncate">
                        <MapPin className="size-2.5 shrink-0" />
                        <span>
                          {resolvedStudio.specialty} · {resolvedStudio.neighborhood}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      to="/tailors"
                      className="px-2.5 py-1.5 rounded-full glass-tint text-[10px] font-medium text-ink"
                    >
                      Change
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelectedTailorSlug(null)}
                      aria-label="Remove selected studio"
                      className="size-7 rounded-full glass-tint text-ink flex items-center justify-center"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                isInvalidTailorSlug && (
                  <div
                    role="status"
                    className="rounded-2xl glass px-4 py-3 flex items-start justify-between gap-3 text-xs text-ink"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="size-4 text-zinc-soft shrink-0 mt-0.5" />
                      <p className="leading-relaxed">
                        Selected demo studio could not be found. You can continue without a
                        preferred studio or{" "}
                        <Link to="/tailors" className="underline font-medium">
                          choose another
                        </Link>
                        .
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTailorSlug(null)}
                      aria-label="Dismiss studio notice"
                      className="text-zinc-soft hover:text-ink shrink-0"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                )
              )}
            </section>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="Choose outfit inspiration images"
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleReplaceInputChange}
            className="sr-only"
            aria-label="Replace selected inspiration image"
          />

          <section className="px-6 animate-reveal [animation-delay:120ms]">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative rounded-3xl border-2 border-dashed p-7 flex flex-col items-center text-center overflow-hidden transition ${
                isDragging
                  ? "border-ink bg-lime/20 glass-bright scale-[0.99]"
                  : "border-white/40 glass-bright"
              }`}
            >
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime to-transparent animate-scanline" />
              <div className="size-14 rounded-full glass-ink flex items-center justify-center mb-3.5">
                <Upload className="size-5 text-lime" strokeWidth={2} />
              </div>
              <h2 className="font-serif text-2xl">Drop your moodboard</h2>
              <p className="text-xs text-zinc-soft mt-1.5 max-w-[28ch]">
                JPEG, PNG, or WebP up to 5 MB each. Select up to {MAX_UPLOAD_IMAGES} references.
              </p>
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting || selectedImages.length >= MAX_UPLOAD_IMAGES}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 h-auto px-6 py-3 glass-ink text-white rounded-full text-xs font-medium tracking-wide active:scale-95 transition hover:bg-ink hover:text-white"
              >
                {selectedImages.length > 0 ? "Add More Images" : "Choose Files"}
              </Button>
            </div>

            {selectedImages.length === 0 && (
              <div className="mt-4 glass-card rounded-2xl p-3.5 flex items-center gap-3.5">
                <div className="size-16 rounded-xl overflow-hidden bg-ink/5 shrink-0">
                  <img
                    src={ATELIER_IMAGES.uploadInspiration.briefExample.src}
                    alt="Example tailoring moodboard with fabric swatches"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">What makes a great reference?</p>
                  <p className="text-[11px] text-zinc-soft mt-0.5 leading-relaxed">
                    Include a full-silhouette look, close-up fabric texture, or collar/button
                    details to help studios estimate accurately.
                  </p>
                </div>
              </div>
            )}
          </section>

          {errorMessage && (
            <div
              role="alert"
              className="mx-6 mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 flex items-start gap-2.5 text-xs text-ink"
            >
              <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
              <p className="flex-1 leading-relaxed">{errorMessage}</p>
            </div>
          )}

          {selectedImages.length > 0 && (
            <section
              className="px-6 mt-5 animate-reveal"
              aria-label="Selected inspiration previews"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-soft">
                  Selected References ({selectedImages.length}/{MAX_UPLOAD_IMAGES})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {selectedImages.map((image, index) => (
                  <article
                    key={image.id}
                    className="relative rounded-2xl overflow-hidden glass-card aspect-[3/4]"
                  >
                    <img
                      src={image.previewUrl}
                      alt={`Selected outfit reference ${index + 1}: ${image.file.name}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-ink/20" />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(image.id)}
                      aria-label={`Remove ${image.file.name}`}
                      disabled={isSubmitting}
                      className="absolute top-2 right-2 size-8 rounded-full glass-bright text-ink flex items-center justify-center active:scale-90 transition"
                    >
                      <X className="size-4" />
                    </button>
                    <div className="absolute inset-x-0 bottom-0 p-2.5 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-white truncate">
                          {image.file.name}
                        </p>
                        <p className="text-[9px] font-mono text-white/75">
                          {formatFileSize(image.file.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReplaceTrigger(image.id)}
                        disabled={isSubmitting}
                        aria-label={`Replace ${image.file.name}`}
                        className="shrink-0 px-2.5 py-1 rounded-full glass-bright text-ink text-[10px] font-medium flex items-center gap-1 active:scale-95 transition"
                      >
                        <RefreshCw className="size-3" />
                        <span>Replace</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="px-6 mt-5 grid grid-cols-2 gap-3 animate-reveal [animation-delay:180ms]">
            <Link
              to="/discover"
              search={
                selectedTailorSlug
                  ? { fromUpload: true, tailor: selectedTailorSlug }
                  : { fromUpload: true }
              }
              className="p-4 glass-card rounded-2xl text-left active:scale-[0.98] transition block group"
            >
              <div className="flex items-center justify-between">
                <ImageIcon className="size-5 text-ink" />
                <ArrowRight className="size-3.5 text-zinc-soft group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="text-xs font-medium mt-3">Browse Catalog</p>
              <p className="text-[10px] font-mono text-zinc-soft mt-0.5">Explore curated looks</p>
            </Link>
            <Link
              to="/discover"
              search={
                selectedTailorSlug
                  ? { saved: true, fromUpload: true, tailor: selectedTailorSlug }
                  : { saved: true, fromUpload: true }
              }
              className="p-4 glass-card rounded-2xl text-left active:scale-[0.98] transition block"
            >
              <Heart className="size-5 text-ink" />
              <p className="text-xs font-medium mt-3">Saved Looks</p>
              <p className="text-[10px] font-mono text-zinc-soft mt-0.5">From your wishlist</p>
            </Link>
          </section>

          <section className="px-6 mt-8 animate-reveal [animation-delay:240ms]">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="size-3.5 text-ink" />
              <h3 className="text-[10px] font-mono uppercase tracking-widest">
                Inspiration Details
              </h3>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="outfit-title"
                  className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
                >
                  Outfit Title
                </label>
                <input
                  id="outfit-title"
                  type="text"
                  value={garment}
                  onChange={(event) => setGarment(event.target.value)}
                  placeholder="e.g. Oversized Linen Blazer"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none placeholder:text-zinc-soft/70 focus:ring-1 focus:ring-ink/30"
                />
              </div>

              <div>
                <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-2">
                  Category
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCategory(item)}
                      disabled={isSubmitting}
                      aria-pressed={category === item}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                        category === item ? "glass-ink text-white" : "glass-tint text-ink"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="styling-notes"
                  className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
                >
                  Styling Notes
                </label>
                <textarea
                  id="styling-notes"
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Keep sleeves oversized, shorten jacket length, breathable linen lining…"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none resize-none placeholder:text-zinc-soft/70 focus:ring-1 focus:ring-ink/30"
                />
              </div>
            </div>
          </section>

          <section className="px-6 mt-7 animate-reveal [animation-delay:280ms]">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="size-3.5 text-ink" />
              <h3 className="text-[10px] font-mono uppercase tracking-widest">Refinement Notes</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center gap-4 py-2.5 border-b border-ink/5">
                <label
                  htmlFor="fit-preference"
                  className="text-xs text-zinc-soft font-mono uppercase tracking-wider shrink-0"
                >
                  Fit preference
                </label>
                <select
                  id="fit-preference"
                  value={fit}
                  onChange={(event) => setFit(event.target.value)}
                  disabled={isSubmitting}
                  className="bg-transparent text-sm font-medium text-right outline-none cursor-pointer"
                >
                  {FIT_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-offwhite text-ink">
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-between items-center gap-4 py-2.5 border-b border-ink/5">
                <label
                  htmlFor="budget-range"
                  className="text-xs text-zinc-soft font-mono uppercase tracking-wider shrink-0"
                >
                  Budget
                </label>
                <select
                  id="budget-range"
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  disabled={isSubmitting}
                  className="bg-transparent text-sm font-medium text-right outline-none cursor-pointer"
                >
                  {BUDGET_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-offwhite text-ink">
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-between items-center gap-4 py-2.5 border-b border-ink/5">
                <label
                  htmlFor="deadline-window"
                  className="text-xs text-zinc-soft font-mono uppercase tracking-wider shrink-0"
                >
                  Deadline
                </label>
                <select
                  id="deadline-window"
                  value={timeline}
                  onChange={(event) => setTimeline(event.target.value)}
                  disabled={isSubmitting}
                  className="bg-transparent text-sm font-medium text-right outline-none cursor-pointer"
                >
                  {TIMELINE_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-offwhite text-ink">
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="px-6 mt-8 pb-36 animate-reveal [animation-delay:340ms]">
            <button
              type="submit"
              disabled={isSubmitting || !isAuthReady}
              className="w-full glass-ink text-white py-4 rounded-full flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span className="text-sm font-medium tracking-tight">
                {!isAuthReady
                  ? "Checking Session…"
                  : isSubmitting && submitProgress
                    ? `Saving Inspiration (${submitProgress.current}/${submitProgress.total})…`
                    : "Save Inspiration & Request Match"}
              </span>
              {!isSubmitting && isAuthReady && <ArrowRight className="size-4" />}
            </button>
            {(selectedImages.length > 0 ||
              selectedTailorSlug ||
              garment.trim().length > 0 ||
              notes.trim().length > 0) && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleResetForAnother}
                className="w-full mt-2.5 py-2.5 rounded-full glass-tint text-xs font-medium text-zinc-soft hover:text-ink transition disabled:opacity-50"
              >
                Clear Draft
              </button>
            )}
            <p className="text-[10px] font-mono text-zinc-soft text-center mt-3 uppercase tracking-widest">
              {user
                ? "Private cloud storage · 5 verified ateliers nearby"
                : "Saved locally · 5 verified ateliers nearby"}
            </p>
          </section>
        </form>
      )}

      <BottomDock />
    </MobileFrame>
  );
}
