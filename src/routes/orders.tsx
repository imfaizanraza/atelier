import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  Image as ImageIcon,
  Trash2,
  XCircle,
} from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { useAuth } from "@/components/AuthProvider";
import {
  deleteCloudTailoringRequest,
  fetchCloudTailoringRequests,
  getSignedInspirationUrls,
  type CloudRequestStatus,
  type CloudTailoringRequest,
} from "@/lib/atelier-cloud";
import {
  FALLBACK_DEMO_STUDIOS,
  fetchDemoStudios,
  getDemoQuotationsForRequest,
  type DemoQuotation,
  type DemoRecommendationRequest,
  type DemoStudio,
} from "@/lib/atelier-demo";
import {
  acceptDemoQuotation,
  advanceDemoOrderStage,
  catalogItems,
  DEMO_ORDER_STAGES,
  deleteSavedOrder,
  getReferenceImage,
  rejectDemoQuotation,
  removeDemoWorkflow,
  toggleSavedLook,
  useDemoWorkflows,
  useSavedLookIds,
  useSavedOrders,
  type DemoOrderRecord,
  type DemoWorkflowEntry,
  type SavedOrder,
} from "@/lib/atelier-store";
import { isSupabaseConfigured } from "@/lib/supabase";
import tailor1Ref from "@/assets/tailor1-ref.jpg";
import tailor1Final from "@/assets/tailor1-final.jpg";
import moodLinen from "@/assets/mood-linen.jpg";

export const Route = createFileRoute("/orders")({
  component: Orders,
});

const sampleStages = ["Confirmed", "In Progress", "Trial", "Ready"] as const;
const tabs = ["Active", "Completed", "Saved"] as const;
type OrdersTab = (typeof tabs)[number];

const REQUEST_STATUS_LABELS: Record<CloudRequestStatus, string> = {
  requested: "Requested",
  under_review: "Under Review",
  maker_assigned: "Maker Assigned",
  quoted: "Quoted",
  accepted: "Accepted",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const MATCH_BADGE_LABELS: Record<DemoQuotation["matchReason"], string> = {
  preferred: "Preferred Studio",
  category: "Category Match",
  illustrative: "Demo Studio",
};

const sampleOrders = [
  {
    id: "#882",
    title: "Oversized Linen Blazer",
    tailor: "Studio Kim",
    img: tailor1Ref,
    stage: 2,
    eta: "Trial · Nov 24",
  },
  {
    id: "#871",
    title: "Draped Silk Co-ord",
    tailor: "Thread & Form",
    img: moodLinen,
    stage: 1,
    eta: "ETA · Dec 02",
  },
  {
    id: "#860",
    title: "Belted Power Suit",
    tailor: "Maison d'Artiste",
    img: tailor1Final,
    stage: 3,
    eta: "Ready for pickup",
  },
];

function formatInr(amount: number): string {
  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

function formatShortDate(iso: string | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function DemoQuotesSection({
  request,
  studios,
  workflow,
}: {
  request: DemoRecommendationRequest;
  studios: DemoStudio[];
  workflow: DemoWorkflowEntry | undefined;
}) {
  const hasOrder = Boolean(workflow?.demoOrder || workflow?.acceptedQuoteId);
  const [expandedScopeIds, setExpandedScopeIds] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyQuoteId, setBusyQuoteId] = useState<string | null>(null);

  const quotations = useMemo(
    () => getDemoQuotationsForRequest(request, studios),
    [request, studios],
  );

  function handleAccept(quote: DemoQuotation) {
    if (busyQuoteId || hasOrder) return;
    setActionError(null);
    setBusyQuoteId(quote.id);
    try {
      acceptDemoQuotation(request.id, quote, request.garmentTitle);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to accept demo quote.");
    } finally {
      setBusyQuoteId(null);
    }
  }

  function handleReject(quoteId: string) {
    if (busyQuoteId || hasOrder) return;
    setActionError(null);
    setBusyQuoteId(quoteId);
    try {
      rejectDemoQuotation(request.id, quoteId);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to decline demo quote.");
    } finally {
      setBusyQuoteId(null);
    }
  }

  return (
    <div className="mt-4 pt-4 border-t border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink">Studio Responses ({quotations.length})</span>
        <span className="text-[11px] text-zinc-soft">Illustrative demo quotes</span>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-ink"
        >
          {actionError}
        </div>
      )}

      <div className="space-y-2.5">
        {quotations.map((quote) => {
          const isAccepted = workflow?.acceptedQuoteId === quote.id;
          const isRejected = workflow?.rejectedQuoteIds.includes(quote.id) ?? false;
          const isLockedOut = hasOrder && !isAccepted;
          const isBusy = busyQuoteId === quote.id;
          const isScopeOpen = Boolean(expandedScopeIds[quote.id]);

          return (
            <div
              key={quote.id}
              className={`rounded-xl p-3.5 border border-border transition ${
                isRejected ? "opacity-55" : "bg-ink/[0.02] dark:bg-white/[0.02]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{quote.studioName}</p>
                  <p className="text-xs text-zinc-soft mt-0.5">
                    {quote.studioNeighborhood} · Est. {quote.estimatedDays} days
                    {quote.matchReason !== "illustrative"
                      ? ` · ${MATCH_BADGE_LABELS[quote.matchReason]}`
                      : ""}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-ink whitespace-nowrap">
                  {formatInr(quote.priceInr)}
                </p>
              </div>

              <div className="mt-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedScopeIds((prev) => ({
                      ...prev,
                      [quote.id]: !prev[quote.id],
                    }))
                  }
                  className="text-xs text-zinc-soft hover:text-ink inline-flex items-center gap-1 transition-colors"
                >
                  <span>{isScopeOpen ? "Hide scope" : "What's included"}</span>
                  {isScopeOpen ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>
                {isScopeOpen && (
                  <p className="text-xs text-ink/80 mt-1.5 leading-relaxed">{quote.scopeNotes}</p>
                )}
              </div>

              <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between gap-2">
                {isAccepted ? (
                  <span className="text-xs text-ink inline-flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="size-4" />
                    <span>Accepted</span>
                  </span>
                ) : isRejected ? (
                  <span className="text-xs text-zinc-soft inline-flex items-center gap-1.5">
                    <XCircle className="size-3.5" />
                    <span>Declined</span>
                  </span>
                ) : isLockedOut ? (
                  <span className="text-xs text-zinc-soft">Closed</span>
                ) : (
                  <div className="flex items-center gap-2.5 w-full">
                    <button
                      type="button"
                      disabled={Boolean(busyQuoteId)}
                      onClick={() => handleAccept(quote)}
                      className="flex-1 py-2 px-4 rounded-full bg-ink text-offwhite text-xs font-medium active:scale-[0.98] transition disabled:opacity-50"
                    >
                      {isBusy ? "Confirming…" : "Accept"}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyQuoteId)}
                      onClick={() => handleReject(quote.id)}
                      className="py-2 px-4 rounded-full border border-border text-ink/80 hover:bg-ink/5 text-xs font-medium active:scale-[0.98] transition disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type UnifiedCreationItem = {
  id: string;
  source: "cloud" | "local" | "demo-only";
  title: string;
  category: string;
  fit: string;
  budget: string;
  timeline: string;
  notes: string;
  createdAt?: string;
  statusLabel: string;
  preferredStudioName?: string;
  imageUrls: string[];
  imageCount: number;
  recommendationRequest?: DemoRecommendationRequest;
  workflow?: DemoWorkflowEntry;
  canDelete: boolean;
  isDeleting?: boolean;
  onDelete?: () => void;
};

function UnifiedCreationCard({
  item,
  studios,
}: {
  item: UnifiedCreationItem;
  studios: DemoStudio[];
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const demoOrder = item.workflow?.demoOrder ?? null;
  const primaryImage = item.imageUrls[0];

  const isCompleted = Boolean(demoOrder && demoOrder.stageIndex >= DEMO_ORDER_STAGES.length - 1);
  const progressPercent = demoOrder
    ? ((demoOrder.stageIndex + 1) / DEMO_ORDER_STAGES.length) * 100
    : 0;
  const nextStage = demoOrder && !isCompleted ? DEMO_ORDER_STAGES[demoOrder.stageIndex + 1] : null;
  const createdDateLabel = formatShortDate(item.createdAt);

  return (
    <article className="bg-card border border-border rounded-2xl p-4 sm:p-5">
      {/* Primary summary */}
      <div className="flex gap-3.5 items-start">
        <div className="size-16 rounded-xl overflow-hidden bg-ink/[0.04] flex-none flex items-center justify-center">
          {primaryImage ? (
            <img src={primaryImage} alt={item.title} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="size-5 text-zinc-soft" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif text-xl leading-tight text-ink">{item.title}</h3>
            <span
              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                isCompleted ? "bg-lime text-[#141513]" : "bg-ink/[0.06] text-ink/85"
              }`}
            >
              {demoOrder ? demoOrder.status : item.statusLabel}
            </span>
          </div>

          {demoOrder ? (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
              <span className="text-zinc-soft">
                {demoOrder.studioName} · Est. {demoOrder.estimatedDays} days
              </span>
              <span className="font-medium tabular-nums text-ink">
                {formatInr(demoOrder.agreedPriceInr)}
              </span>
            </div>
          ) : (
            <p className="text-xs text-zinc-soft mt-1">
              {[item.category, item.fit, item.budget].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      {/* Compact production timeline — shown ONLY when an associated demo order exists */}
      {demoOrder && (
        <div className="mt-4 pt-3.5 border-t border-border">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-ink">Stage: {demoOrder.status}</span>
            <span className="text-zinc-soft">{nextStage ? `Next: ${nextStage}` : "Completed"}</span>
          </div>
          <div className="relative h-1.5 bg-ink/10 rounded-full overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-ink dark:bg-lime rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="grid grid-cols-5 gap-1 mt-2 text-[10px] text-zinc-soft">
            {DEMO_ORDER_STAGES.map((stage, index) => (
              <span
                key={stage}
                className={`text-center truncate ${
                  index === demoOrder.stageIndex
                    ? "text-ink font-medium"
                    : index < demoOrder.stageIndex
                      ? "text-ink/75"
                      : "text-zinc-soft/70"
                }`}
              >
                {stage}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Quotations — shown inline only while awaiting quote selection */}
      {!demoOrder && item.recommendationRequest && (
        <DemoQuotesSection
          request={item.recommendationRequest}
          studios={studios}
          workflow={item.workflow}
        />
      )}

      {/* Secondary footer & expandable details disclosure */}
      <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-3">
        <span className="text-[11px] text-zinc-soft">
          {demoOrder
            ? "Simulated demo progress"
            : item.source === "cloud"
              ? "Cloud request"
              : "Local draft"}
        </span>
        <button
          type="button"
          onClick={() => setDetailsOpen((prev) => !prev)}
          aria-expanded={detailsOpen}
          className="text-xs font-medium text-ink/80 hover:text-ink inline-flex items-center gap-1 transition-colors"
        >
          <span>{detailsOpen ? "Hide details" : "View details"}</span>
          {detailsOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>

      {detailsOpen && (
        <div className="mt-3 pt-3 border-t border-border space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            {item.category && (
              <div>
                <span className="text-zinc-soft block text-[11px]">Category</span>
                <span className="text-ink">{item.category}</span>
              </div>
            )}
            {item.fit && (
              <div>
                <span className="text-zinc-soft block text-[11px]">Fit</span>
                <span className="text-ink">{item.fit}</span>
              </div>
            )}
            {item.budget && (
              <div>
                <span className="text-zinc-soft block text-[11px]">Budget</span>
                <span className="text-ink tabular-nums">{item.budget}</span>
              </div>
            )}
            {item.timeline && (
              <div>
                <span className="text-zinc-soft block text-[11px]">Timeline</span>
                <span className="text-ink">{item.timeline}</span>
              </div>
            )}
            {item.preferredStudioName && (
              <div>
                <span className="text-zinc-soft block text-[11px]">Preferred Studio</span>
                <span className="text-ink">{item.preferredStudioName} (Demo)</span>
              </div>
            )}
            {createdDateLabel && (
              <div>
                <span className="text-zinc-soft block text-[11px]">Submitted</span>
                <span className="text-ink">{createdDateLabel}</span>
              </div>
            )}
          </div>

          {item.notes && (
            <div>
              <span className="text-zinc-soft block text-[11px] mb-0.5">Customer Notes</span>
              <p className="text-ink/85 leading-relaxed">{item.notes}</p>
            </div>
          )}

          {item.imageUrls.length > 1 && (
            <div>
              <span className="text-zinc-soft block text-[11px] mb-1.5">
                Inspiration Images ({item.imageCount})
              </span>
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {item.imageUrls.slice(1).map((url, index) => (
                  <div
                    key={`${url}-${index}`}
                    className="size-14 rounded-xl overflow-hidden bg-ink/5 flex-none"
                  >
                    <img
                      src={url}
                      alt={`${item.title} reference ${index + 2}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {demoOrder && !isCompleted && (
            <div className="pt-1 flex items-center justify-between gap-3">
              <span className="text-[11px] text-zinc-soft">
                Prototype control for simulated studio updates
              </span>
              <button
                type="button"
                onClick={() => advanceDemoOrderStage(demoOrder.requestId)}
                className="px-3.5 py-1.5 rounded-full bg-ink text-offwhite text-xs font-medium active:scale-[0.98] transition shrink-0"
              >
                Advance Demo Stage
              </button>
            </div>
          )}

          {item.canDelete && item.onDelete && (
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                disabled={item.isDeleting}
                onClick={item.onDelete}
                aria-label={`Remove ${item.title}`}
                className="text-xs font-medium text-zinc-soft hover:text-destructive inline-flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
                <span>{item.isDeleting ? "Removing…" : "Remove request"}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function SavedOrderUnifiedWrapper({
  order,
  studios,
  workflow,
}: {
  order: SavedOrder;
  studios: DemoStudio[];
  workflow: DemoWorkflowEntry | undefined;
}) {
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    async function loadImages() {
      const loaded = await Promise.all(
        order.imageIds.map(async (id) => {
          try {
            return await getReferenceImage(id);
          } catch {
            return undefined;
          }
        }),
      );

      if (!active) return;

      for (const item of loaded) {
        if (item?.blob) {
          createdUrls.push(URL.createObjectURL(item.blob));
        }
      }
      setImageUrls(createdUrls);
    }

    void loadImages();

    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [order.imageIds]);

  const recommendationRequest: DemoRecommendationRequest = useMemo(
    () => ({
      id: order.id,
      garmentTitle: order.garment,
      category: order.category ?? "Other",
      fitPreference: order.fit,
      budgetRange: order.budget,
      preferredTailorSlug: order.preferredTailorSlug ?? null,
    }),
    [order],
  );

  const unifiedItem: UnifiedCreationItem = useMemo(
    () => ({
      id: order.id,
      source: "local",
      title: order.garment,
      category: order.category ?? "Other",
      fit: order.fit,
      budget: order.budget,
      timeline: order.timeline,
      notes: order.notes,
      statusLabel: "Local Draft",
      preferredStudioName: order.preferredTailorName,
      imageUrls,
      imageCount: order.imageIds.length,
      recommendationRequest,
      workflow,
      canDelete: true,
      onDelete: () => {
        deleteSavedOrder(order);
        removeDemoWorkflow(order.id);
      },
    }),
    [imageUrls, order, recommendationRequest, workflow],
  );

  return <UnifiedCreationCard item={unifiedItem} studios={studios} />;
}

function Orders() {
  const [activeTab, setActiveTab] = useState<OrdersTab>("Active");
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [cloudActionError, setCloudActionError] = useState<string | null>(null);
  const { user, isAuthReady } = useAuth();
  const queryClient = useQueryClient();
  const savedOrders = useSavedOrders();
  const savedLookIds = useSavedLookIds();
  const demoWorkflows = useDemoWorkflows();

  const studiosQuery = useQuery({
    queryKey: ["demo-tailor-studios"],
    queryFn: fetchDemoStudios,
  });
  const demoStudios = studiosQuery.data?.studios ?? FALLBACK_DEMO_STUDIOS;

  const cloudEnabled = Boolean(isAuthReady && user && isSupabaseConfigured());

  const cloudRequestsQuery = useQuery({
    queryKey: ["cloud-tailoring-requests", user?.id ?? "guest"],
    queryFn: () => fetchCloudTailoringRequests(user!.id),
    enabled: cloudEnabled,
  });

  const allStoragePaths = useMemo(
    () =>
      (cloudRequestsQuery.data ?? []).flatMap((req) => req.images.map((img) => img.storage_path)),
    [cloudRequestsQuery.data],
  );

  const signedUrlsQuery = useQuery({
    queryKey: ["cloud-inspiration-urls", allStoragePaths],
    queryFn: () => getSignedInspirationUrls(allStoragePaths),
    enabled: cloudEnabled && allStoragePaths.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const deleteCloudMutation = useMutation({
    mutationFn: (request: CloudTailoringRequest) =>
      deleteCloudTailoringRequest(
        request.id,
        request.images.map((img) => img.storage_path),
      ),
    onMutate: () => {
      setCloudActionError(null);
    },
    onSuccess: async (_data, deletedRequest) => {
      removeDemoWorkflow(deletedRequest.id);
      if (user) {
        await queryClient.invalidateQueries({ queryKey: ["cloud-tailoring-requests", user.id] });
      }
    },
    onError: (error) => {
      setCloudActionError(
        error instanceof Error ? error.message : "Unable to remove cloud request.",
      );
    },
  });

  const cloudRequests = cloudRequestsQuery.data ?? [];
  const signedUrls = signedUrlsQuery.data ?? {};

  // Partition cloud requests & local drafts by whether their linked demoOrder is completed
  const activeCloudRequests = useMemo(
    () =>
      cloudRequests.filter((req) => {
        const order = demoWorkflows[req.id]?.demoOrder;
        return !order || order.stageIndex < DEMO_ORDER_STAGES.length - 1;
      }),
    [cloudRequests, demoWorkflows],
  );

  const completedCloudRequests = useMemo(
    () =>
      cloudRequests.filter((req) => {
        const order = demoWorkflows[req.id]?.demoOrder;
        return Boolean(order && order.stageIndex >= DEMO_ORDER_STAGES.length - 1);
      }),
    [cloudRequests, demoWorkflows],
  );

  const activeLocalOrders = useMemo(
    () =>
      savedOrders.filter((ord) => {
        const order = demoWorkflows[ord.id]?.demoOrder;
        return !order || order.stageIndex < DEMO_ORDER_STAGES.length - 1;
      }),
    [demoWorkflows, savedOrders],
  );

  const completedLocalOrders = useMemo(
    () =>
      savedOrders.filter((ord) => {
        const order = demoWorkflows[ord.id]?.demoOrder;
        return Boolean(order && order.stageIndex >= DEMO_ORDER_STAGES.length - 1);
      }),
    [demoWorkflows, savedOrders],
  );

  // Saved inspiration looks (strictly separate from orders/requests)
  const savedLooks = useMemo(
    () => catalogItems.filter((item) => savedLookIds.includes(item.id)),
    [savedLookIds],
  );

  const activeCount = activeCloudRequests.length + activeLocalOrders.length;
  const completedCount = completedCloudRequests.length + completedLocalOrders.length;

  function toCloudUnifiedItem(request: CloudTailoringRequest): UnifiedCreationItem {
    const imageUrls = request.images
      .map((img) => signedUrls[img.storage_path])
      .filter((url): url is string => Boolean(url));

    return {
      id: request.id,
      source: "cloud",
      title: request.garment_title,
      category: request.category,
      fit: request.fit_preference,
      budget: request.budget_range,
      timeline: request.timeline,
      notes: request.notes,
      createdAt: request.created_at,
      statusLabel: REQUEST_STATUS_LABELS[request.status],
      preferredStudioName: request.preferred_tailor?.studio_name,
      imageUrls,
      imageCount: request.images.length,
      recommendationRequest: {
        id: request.id,
        garmentTitle: request.garment_title,
        category: request.category,
        fitPreference: request.fit_preference,
        budgetRange: request.budget_range,
        preferredTailorSlug: request.preferred_tailor?.slug ?? null,
      },
      workflow: demoWorkflows[request.id],
      canDelete: request.status === "requested" || request.status === "under_review",
      isDeleting: deleteCloudMutation.isPending && deleteCloudMutation.variables?.id === request.id,
      onDelete: () => deleteCloudMutation.mutate(request),
    };
  }

  return (
    <MobileFrame>
      <TopBar />
      <section className="px-6 pt-2 pb-6 animate-reveal">
        <span className="text-[10px] font-medium text-zinc-soft uppercase tracking-[0.12em]">
          Tracking
        </span>
        <h1 className="font-serif text-4xl italic leading-tight mt-1">Your orders.</h1>
      </section>

      <div className="px-6 flex gap-2 mb-6">
        {tabs.map((tab) => {
          const count =
            tab === "Active"
              ? activeCount
              : tab === "Completed"
                ? completedCount
                : savedLooks.length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={activeTab === tab}
              className={`px-4 py-2 rounded-full text-xs font-medium transition ${
                activeTab === tab
                  ? "bg-ink text-offwhite"
                  : "bg-card border border-border text-ink/80 hover:text-ink"
              }`}
            >
              {tab}
              {count > 0 ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      <section className="px-6 pb-36 space-y-5 animate-reveal [animation-delay:120ms]">
        {(activeTab === "Active" || activeTab === "Completed") &&
          cloudEnabled &&
          cloudRequestsQuery.isLoading && (
            <div className="bg-card border border-border rounded-2xl p-4 text-xs text-zinc-soft text-center">
              Loading your requests…
            </div>
          )}

        {(activeTab === "Active" || activeTab === "Completed") &&
          cloudEnabled &&
          (cloudRequestsQuery.error || cloudActionError) && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 flex items-start gap-2.5 text-xs text-ink"
            >
              <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {cloudActionError ??
                  (cloudRequestsQuery.error instanceof Error
                    ? cloudRequestsQuery.error.message
                    : "Unable to load cloud requests.")}
              </p>
            </div>
          )}

        {activeTab === "Active" && (
          <>
            {activeCloudRequests.map((request) => (
              <UnifiedCreationCard
                key={request.id}
                item={toCloudUnifiedItem(request)}
                studios={demoStudios}
              />
            ))}

            {activeLocalOrders.map((order) => (
              <SavedOrderUnifiedWrapper
                key={order.id}
                order={order}
                studios={demoStudios}
                workflow={demoWorkflows[order.id]}
              />
            ))}

            {activeCount === 0 && !cloudRequestsQuery.isLoading && (
              <div className="bg-card border border-border rounded-2xl p-6 text-center">
                <p className="font-serif text-xl text-ink">No active requests yet.</p>
                <p className="text-xs text-zinc-soft mt-1.5">
                  Upload an outfit inspiration to receive illustrative studio quotes and track your
                  order.
                </p>
                <Link
                  to="/upload"
                  className="inline-flex items-center justify-center mt-4 px-5 py-2.5 bg-ink text-offwhite rounded-full text-xs font-medium"
                >
                  Upload Inspiration
                </Link>
              </div>
            )}

            {/* Discreet collapsed sample tracking examples */}
            <div className="pt-3">
              <button
                type="button"
                onClick={() => setSamplesOpen((prev) => !prev)}
                aria-expanded={samplesOpen}
                className="w-full flex items-center justify-between py-2 text-xs text-zinc-soft hover:text-ink transition-colors"
              >
                <span>Sample tracking examples (illustrative)</span>
                {samplesOpen ? (
                  <ChevronUp className="size-4" />
                ) : (
                  <ChevronDown className="size-4" />
                )}
              </button>

              {samplesOpen && (
                <div className="mt-2 space-y-3">
                  {sampleOrders.map((o) => (
                    <article
                      key={o.id}
                      className="bg-card border border-border rounded-2xl p-4 opacity-85"
                    >
                      <div className="flex gap-3 items-start">
                        <div className="size-14 rounded-xl overflow-hidden bg-ink/5 flex-none">
                          <img
                            src={o.img}
                            alt={o.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start gap-2">
                            <h3 className="font-serif text-lg leading-tight text-ink">{o.title}</h3>
                            <span className="text-[11px] font-medium px-2.5 py-0.5 bg-ink/[0.05] rounded-full whitespace-nowrap text-ink/80">
                              Sample · {sampleStages[o.stage]}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-soft mt-0.5">
                            {o.tailor} · Illustrative {o.id} · {o.eta}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === "Completed" && (
          <>
            {completedCloudRequests.map((request) => (
              <UnifiedCreationCard
                key={request.id}
                item={toCloudUnifiedItem(request)}
                studios={demoStudios}
              />
            ))}

            {completedLocalOrders.map((order) => (
              <SavedOrderUnifiedWrapper
                key={order.id}
                order={order}
                studios={demoStudios}
                workflow={demoWorkflows[order.id]}
              />
            ))}

            {completedCount === 0 && !cloudRequestsQuery.isLoading && (
              <div className="bg-card border border-border rounded-2xl p-6 text-center">
                <p className="font-serif text-xl text-ink">No completed orders yet.</p>
                <p className="text-xs text-zinc-soft mt-1.5">
                  Accept a quote on an active request and advance its demo stages to Completed to
                  see it here.
                </p>
              </div>
            )}
          </>
        )}

        {activeTab === "Saved" && (
          <>
            {savedLooks.length > 0 ? (
              <div className="space-y-3">
                {savedLooks.map((look) => (
                  <article
                    key={look.id}
                    className="bg-card border border-border rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-16 rounded-xl overflow-hidden bg-ink/5 shrink-0">
                        <img
                          src={look.img}
                          alt={look.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-serif text-lg leading-tight text-ink truncate">
                          {look.title}
                        </h3>
                        <p className="text-xs text-zinc-soft mt-0.5">
                          {look.category} · {formatInr(look.price)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleSavedLook(look.id)}
                        aria-label={`Remove ${look.title} from saved looks`}
                        className="size-9 rounded-full border border-border flex items-center justify-center text-ink hover:bg-ink/5 transition"
                      >
                        <Heart className="size-4 fill-current" />
                      </button>
                      <Link
                        to="/upload"
                        search={{ look: look.id }}
                        className="px-3.5 py-2 rounded-full bg-ink text-offwhite text-xs font-medium"
                      >
                        Recreate
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="bg-card border border-border rounded-2xl p-6 text-center">
                <p className="font-serif text-xl text-ink">No saved looks yet.</p>
                <p className="text-xs text-zinc-soft mt-1.5">
                  Save inspiration looks from Home or Discover to revisit them here.
                </p>
                <Link
                  to="/discover"
                  className="inline-flex items-center justify-center mt-4 px-5 py-2.5 bg-ink text-offwhite rounded-full text-xs font-medium"
                >
                  Browse Lookbook
                </Link>
              </div>
            )}
          </>
        )}
      </section>

      <BottomDock />
    </MobileFrame>
  );
}
