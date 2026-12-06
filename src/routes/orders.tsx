import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Image as ImageIcon,
  Sparkles,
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
  DEMO_ORDER_STAGES,
  deleteSavedOrder,
  getReferenceImage,
  rejectDemoQuotation,
  removeDemoWorkflow,
  useDemoWorkflows,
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
  preferred: "Preferred Demo Studio",
  category: "Category Match · Demo",
  illustrative: "Illustrative Demo",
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
  const [expanded, setExpanded] = useState(!hasOrder);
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
      setExpanded(false);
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
      setActionError(error instanceof Error ? error.message : "Unable to reject demo quote.");
    } finally {
      setBusyQuoteId(null);
    }
  }

  const acceptedQuote = quotations.find((quote) => quote.id === workflow?.acceptedQuoteId);

  return (
    <div className="mt-4 pt-4 border-t border-ink/10">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="size-3.5 text-ink shrink-0" />
          <span className="text-xs font-semibold tracking-tight text-ink truncate">
            {acceptedQuote
              ? `Quote Accepted · ${acceptedQuote.studioName} (${formatInr(acceptedQuote.priceInr)})`
              : `Studio Responses (${quotations.length})`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs font-medium text-zinc-soft hover:text-ink inline-flex items-center gap-1 shrink-0 px-2 py-1 rounded-full hover:bg-ink/5 transition-colors"
        >
          <span>{expanded ? "Hide" : "View quotes"}</span>
          {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3">
          <p className="text-[11px] text-zinc-soft">
            Illustrative demo quotations · Simulated maker pricing
          </p>

          {actionError && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-ink"
            >
              {actionError}
            </div>
          )}

          {quotations.map((quote) => {
            const isAccepted = workflow?.acceptedQuoteId === quote.id;
            const isRejected = workflow?.rejectedQuoteIds.includes(quote.id) ?? false;
            const isLockedOut = hasOrder && !isAccepted;
            const isBusy = busyQuoteId === quote.id;
            const isScopeOpen = Boolean(expandedScopeIds[quote.id]);

            return (
              <div
                key={quote.id}
                className={`rounded-2xl p-3.5 border transition ${
                  isAccepted
                    ? "border-navy/30 bg-navy/[0.04]"
                    : isRejected
                      ? "border-ink/5 bg-ink/[0.02] opacity-60"
                      : "border-ink/10 bg-ink/[0.02]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold tracking-tight text-ink">
                      {quote.studioName}
                    </p>
                    <p className="text-[11px] text-zinc-soft mt-0.5">
                      {quote.studioNeighborhood} · Est. {quote.estimatedDays} days
                      {quote.matchReason !== "illustrative"
                        ? ` · ${MATCH_BADGE_LABELS[quote.matchReason]}`
                        : ""}
                    </p>
                  </div>
                  <p className="text-base font-semibold tabular-nums text-ink whitespace-nowrap">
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
                    className="text-[11px] font-medium text-zinc-soft hover:text-ink inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{isScopeOpen ? "Hide details" : "What's included"}</span>
                    {isScopeOpen ? (
                      <ChevronUp className="size-3" />
                    ) : (
                      <ChevronDown className="size-3" />
                    )}
                  </button>
                  {isScopeOpen && (
                    <p className="text-xs text-ink/80 mt-1.5 leading-relaxed">{quote.scopeNotes}</p>
                  )}
                </div>

                <div className="mt-3 pt-2.5 border-t border-ink/5 flex items-center justify-between gap-2">
                  {isAccepted ? (
                    <span className="text-xs text-ink inline-flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="size-4 text-navy" />
                      <span>Accepted · Demo Order Created</span>
                    </span>
                  ) : isRejected ? (
                    <span className="text-xs text-zinc-soft inline-flex items-center gap-1.5">
                      <XCircle className="size-4" />
                      <span>Declined</span>
                    </span>
                  ) : isLockedOut ? (
                    <span className="text-xs text-zinc-soft">Closed (another quote accepted)</span>
                  ) : (
                    <div className="flex items-center gap-2.5 w-full">
                      <button
                        type="button"
                        disabled={Boolean(busyQuoteId)}
                        onClick={() => handleAccept(quote)}
                        className="flex-1 py-2 px-4 rounded-full bg-navy text-white text-xs font-medium active:scale-[0.98] transition disabled:opacity-50"
                      >
                        {isBusy ? "Confirming…" : "Accept"}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busyQuoteId)}
                        onClick={() => handleReject(quote.id)}
                        className="py-2 px-4 rounded-full border border-ink/15 text-ink/80 hover:bg-ink/5 text-xs font-medium active:scale-[0.98] transition disabled:opacity-50"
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
      )}
    </div>
  );
}

function DemoOrderCard({ order }: { order: DemoOrderRecord }) {
  const isCompleted = order.stageIndex >= DEMO_ORDER_STAGES.length - 1;
  const progressPercent = ((order.stageIndex + 1) / DEMO_ORDER_STAGES.length) * 100;
  const nextStage = !isCompleted ? DEMO_ORDER_STAGES[order.stageIndex + 1] : null;

  return (
    <article className="glass-card rounded-3xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className="text-[10px] font-medium px-2.5 py-0.5 bg-ink/[0.06] text-ink rounded-full">
              Demo Order · {order.status}
            </span>
          </div>
          <h3 className="font-serif text-xl leading-tight">{order.garmentTitle}</h3>
          <p className="text-[11px] text-zinc-soft mt-1">
            {order.studioName} (Demo Studio) · Est. {order.estimatedDays} days
          </p>
        </div>
        <p className="text-base font-semibold tabular-nums whitespace-nowrap">
          {formatInr(order.agreedPriceInr)}
        </p>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] mb-2">
          <span className="font-medium text-ink">Current: {order.status}</span>
          <span className="text-zinc-soft">
            {nextStage ? `Next: ${nextStage}` : "All stages complete"}
          </span>
        </div>
        <div className="relative h-1.5 bg-ink/10 rounded-full overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-navy rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="grid grid-cols-5 gap-1 mt-2 text-[9px] font-medium text-zinc-soft">
          {DEMO_ORDER_STAGES.map((stage, index) => (
            <span
              key={stage}
              className={`text-center truncate ${index <= order.stageIndex ? "text-ink font-semibold" : ""}`}
            >
              {stage}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-ink/5">
        <span className="text-[11px] text-zinc-soft">Simulated Demo Progress</span>
        {!isCompleted ? (
          <button
            type="button"
            onClick={() => advanceDemoOrderStage(order.requestId)}
            className="px-4 py-2 rounded-full bg-navy text-white text-xs font-medium active:scale-[0.98] transition"
          >
            Advance Stage
          </button>
        ) : (
          <span className="text-xs text-ink font-medium inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-4" />
            <span>Demo Completed</span>
          </span>
        )}
      </div>
    </article>
  );
}

function SavedOrderCard({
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

  const primaryImage = imageUrls[0];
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

  function handleRemove() {
    deleteSavedOrder(order);
    removeDemoWorkflow(order.id);
  }

  return (
    <article className="glass-card rounded-3xl p-4">
      <div className="flex gap-3 items-start">
        <div className="size-16 rounded-2xl overflow-hidden glass flex-none flex items-center justify-center">
          {primaryImage ? (
            <img src={primaryImage} alt={order.garment} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="size-5 text-zinc-soft" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start gap-2">
            <h3 className="font-serif text-lg leading-tight">{order.garment}</h3>
            <span className="text-[10px] font-medium px-2.5 py-0.5 bg-ink/[0.05] rounded-full whitespace-nowrap text-ink/80">
              Local Draft
            </span>
          </div>
          <p className="text-[11px] text-zinc-soft mt-1">
            {[order.category, order.fit, order.budget].filter(Boolean).join(" · ")}
          </p>
          {order.preferredTailorName && (
            <p className="text-[11px] text-ink mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-ink/[0.04]">
              <span className="text-zinc-soft">Preferred Studio:</span>
              <span className="font-medium">{order.preferredTailorName}</span>
            </p>
          )}
        </div>
      </div>

      {order.notes && (
        <p className="text-xs text-ink/80 mt-3 leading-relaxed line-clamp-2">{order.notes}</p>
      )}

      {imageUrls.length > 1 && (
        <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
          {imageUrls.slice(1).map((url, index) => (
            <div key={url} className="size-12 rounded-xl overflow-hidden glass flex-none">
              <img
                src={url}
                alt={`${order.garment} reference ${index + 2}`}
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>
      )}

      <DemoQuotesSection request={recommendationRequest} studios={studios} workflow={workflow} />

      <div className="flex items-center justify-between mt-4 pt-3 border-t border-ink/5">
        <p className="text-[11px] text-zinc-soft">
          {order.timeline} · {order.imageIds.length} image
          {order.imageIds.length === 1 ? "" : "s"}
        </p>
        <button
          type="button"
          onClick={handleRemove}
          aria-label={`Remove ${order.garment}`}
          className="text-xs font-medium text-zinc-soft hover:text-destructive flex items-center gap-1 transition"
        >
          <Trash2 className="size-3.5" />
          <span>Remove</span>
        </button>
      </div>
    </article>
  );
}

function CloudRequestCard({
  request,
  signedUrls,
  studios,
  workflow,
  isDeleting,
  onDelete,
}: {
  request: CloudTailoringRequest;
  signedUrls: Record<string, string>;
  studios: DemoStudio[];
  workflow: DemoWorkflowEntry | undefined;
  isDeleting: boolean;
  onDelete: (request: CloudTailoringRequest) => void;
}) {
  const imageUrls = request.images
    .map((img) => ({ id: img.id, name: img.file_name, url: signedUrls[img.storage_path] }))
    .filter((entry): entry is { id: string; name: string; url: string } => Boolean(entry.url));

  const primaryImage = imageUrls[0];
  const isEditable = request.status === "requested" || request.status === "under_review";

  const recommendationRequest: DemoRecommendationRequest = useMemo(
    () => ({
      id: request.id,
      garmentTitle: request.garment_title,
      category: request.category,
      fitPreference: request.fit_preference,
      budgetRange: request.budget_range,
      preferredTailorSlug: request.preferred_tailor?.slug ?? null,
    }),
    [request],
  );

  return (
    <article className="glass-card rounded-3xl p-4">
      <div className="flex gap-3 items-start">
        <div className="size-16 rounded-2xl overflow-hidden glass flex-none flex items-center justify-center">
          {primaryImage ? (
            <img
              src={primaryImage.url}
              alt={request.garment_title}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImageIcon className="size-5 text-zinc-soft" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start gap-2">
            <h3 className="font-serif text-lg leading-tight">{request.garment_title}</h3>
            <span className="text-[10px] font-medium px-2.5 py-0.5 bg-ink/[0.06] text-ink rounded-full whitespace-nowrap inline-flex items-center gap-1">
              <Cloud className="size-3" />
              <span>{REQUEST_STATUS_LABELS[request.status]}</span>
            </span>
          </div>
          <p className="text-[11px] text-zinc-soft mt-1">
            {[request.category, request.fit_preference, request.budget_range]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {request.preferred_tailor && (
            <p className="text-[11px] text-ink mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-ink/[0.04]">
              <span className="text-zinc-soft">Preferred Studio:</span>
              <span className="font-medium">{request.preferred_tailor.studio_name}</span>
            </p>
          )}
        </div>
      </div>

      {request.notes && (
        <p className="text-xs text-ink/80 mt-3 leading-relaxed line-clamp-2">{request.notes}</p>
      )}

      {imageUrls.length > 1 && (
        <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
          {imageUrls.slice(1).map((img) => (
            <div key={img.id} className="size-12 rounded-xl overflow-hidden glass flex-none">
              <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      )}

      <DemoQuotesSection request={recommendationRequest} studios={studios} workflow={workflow} />

      <div className="flex items-center justify-between mt-4 pt-3 border-t border-ink/5">
        <p className="text-[11px] text-zinc-soft">
          Cloud Request · {request.timeline} · {request.images.length} image
          {request.images.length === 1 ? "" : "s"}
        </p>
        {isEditable && (
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onDelete(request)}
            aria-label={`Remove ${request.garment_title}`}
            className="text-xs font-medium text-zinc-soft hover:text-destructive flex items-center gap-1 transition disabled:opacity-50"
          >
            <Trash2 className="size-3.5" />
            <span>{isDeleting ? "Removing…" : "Remove"}</span>
          </button>
        )}
      </div>
    </article>
  );
}

function Orders() {
  const [activeTab, setActiveTab] = useState<OrdersTab>("Active");
  const [cloudActionError, setCloudActionError] = useState<string | null>(null);
  const { user, isAuthReady } = useAuth();
  const queryClient = useQueryClient();
  const savedOrders = useSavedOrders();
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
  const totalSavedCount = cloudRequests.length + savedOrders.length;

  const allDemoOrders = useMemo(
    () =>
      Object.values(demoWorkflows)
        .map((entry) => entry.demoOrder)
        .filter((order): order is DemoOrderRecord => order !== null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [demoWorkflows],
  );

  const activeDemoOrders = useMemo(
    () => allDemoOrders.filter((order) => order.stageIndex < DEMO_ORDER_STAGES.length - 1),
    [allDemoOrders],
  );

  const completedDemoOrders = useMemo(
    () => allDemoOrders.filter((order) => order.stageIndex >= DEMO_ORDER_STAGES.length - 1),
    [allDemoOrders],
  );

  const visibleSamples =
    activeTab === "Completed"
      ? sampleOrders.filter((order) => order.stage === 3)
      : activeTab === "Active"
        ? sampleOrders.filter((order) => order.stage < 3)
        : [];

  const showSavedEntries = activeTab === "Active" || activeTab === "Saved";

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
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={`px-4 py-2 rounded-full text-xs font-medium transition ${
              activeTab === tab ? "bg-navy text-white" : "glass-tint text-ink"
            }`}
          >
            {tab}
            {tab === "Saved" && totalSavedCount > 0 ? ` (${totalSavedCount})` : ""}
          </button>
        ))}
      </div>

      <section className="px-6 pb-36 space-y-4 animate-reveal [animation-delay:120ms]">
        {activeTab === "Active" && activeDemoOrders.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-soft">
              Active Demo Orders
            </h2>
            {activeDemoOrders.map((order) => (
              <DemoOrderCard key={order.id} order={order} />
            ))}
          </div>
        )}

        {activeTab === "Completed" && (
          <div className="space-y-3">
            {completedDemoOrders.length > 0 ? (
              completedDemoOrders.map((order) => <DemoOrderCard key={order.id} order={order} />)
            ) : (
              <div className="glass-card rounded-3xl p-6 text-center">
                <p className="font-serif text-xl">No completed demo orders yet.</p>
                <p className="text-xs text-zinc-soft mt-1.5">
                  Accept an illustrative quote on a request and advance it to Completed to see it
                  here.
                </p>
              </div>
            )}
          </div>
        )}

        {showSavedEntries && cloudEnabled && cloudRequestsQuery.isLoading && (
          <div className="glass-card rounded-3xl p-4 text-xs font-mono text-zinc-soft uppercase tracking-widest text-center">
            Loading cloud requests…
          </div>
        )}

        {showSavedEntries && cloudEnabled && (cloudRequestsQuery.error || cloudActionError) && (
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

        {showSavedEntries &&
          cloudRequests.map((request) => (
            <CloudRequestCard
              key={request.id}
              request={request}
              signedUrls={signedUrls}
              studios={demoStudios}
              workflow={demoWorkflows[request.id]}
              isDeleting={
                deleteCloudMutation.isPending && deleteCloudMutation.variables?.id === request.id
              }
              onDelete={(target) => deleteCloudMutation.mutate(target)}
            />
          ))}

        {showSavedEntries &&
          savedOrders.map((order) => (
            <SavedOrderCard
              key={order.id}
              order={order}
              studios={demoStudios}
              workflow={demoWorkflows[order.id]}
            />
          ))}

        {activeTab === "Saved" && totalSavedCount === 0 && !cloudRequestsQuery.isLoading && (
          <div className="glass-card rounded-3xl p-6 text-center">
            <p className="font-serif text-xl">No saved inspirations yet.</p>
            <p className="text-xs text-zinc-soft mt-1.5">
              Upload an outfit reference to match with Bengaluru&apos;s verified ateliers.
            </p>
            <Link
              to="/upload"
              className="inline-flex items-center justify-center mt-4 px-5 py-2.5 glass-ink text-white rounded-full text-xs font-medium"
            >
              Upload Inspiration
            </Link>
          </div>
        )}

        {visibleSamples.length > 0 && (
          <div className="space-y-3 pt-2">
            <h2 className="text-[10px] font-mono uppercase tracking-widest text-zinc-soft">
              Illustrative Order Examples (Sample Data)
            </h2>
            {visibleSamples.map((o) => (
              <article key={o.id} className="glass-card rounded-3xl p-4 opacity-85">
                <div className="flex gap-3 items-start">
                  <div className="size-16 rounded-2xl overflow-hidden glass flex-none">
                    <img
                      src={o.img}
                      alt={o.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-serif text-lg leading-tight">{o.title}</h3>
                      <span className="text-[10px] font-medium px-2.5 py-0.5 bg-ink/[0.05] rounded-full whitespace-nowrap text-ink/80">
                        Sample · {sampleStages[o.stage]}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-soft mt-1">
                      {o.tailor} · Illustrative {o.id}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="relative h-1.5 bg-ink/10 rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-ink rounded-full transition-all"
                      style={{ width: `${((o.stage + 1) / sampleStages.length) * 100}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1 mt-2.5 text-[9px] font-medium text-zinc-soft">
                    {sampleStages.map((s, i) => (
                      <span
                        key={s}
                        className={`text-center truncate ${i === o.stage ? "text-ink font-semibold" : ""}`}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="text-[11px] text-zinc-soft mt-3">{o.eta}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <BottomDock />
    </MobileFrame>
  );
}
