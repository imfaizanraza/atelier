import { useEffect, useState } from "react";
import heroImg from "@/assets/hero-editorial.jpg";
import moodLinen from "@/assets/mood-linen.jpg";
import moodOldMoney from "@/assets/mood-oldmoney.jpg";
import tailor1Final from "@/assets/tailor1-final.jpg";
import tailor2Studio from "@/assets/tailor2-studio.jpg";
import { ATELIER_IMAGES } from "@/lib/reference-assets";

const ORDER_KEY = "atelier.orders.v1";
const SAVED_LOOKS_KEY = "atelier.saved-looks.v1";
const MEASUREMENTS_KEY = "atelier.measurements.v1";
const SIZING_GUIDE_KEY = "atelier.sizing-guide.v1";
const UPLOAD_DRAFT_KEY = "atelier.upload-draft.v1";
const DEMO_WORKFLOWS_KEY = "atelier.demo-workflows.v1";
const DATABASE_NAME = "atelier.mvp.v1";
const DATABASE_VERSION = 2;
const IMAGE_STORE = "reference-images";
const DRAFT_IMAGE_STORE = "upload-draft-images";
const STORAGE_EVENT = "atelier:mvp-storage-change";

export const catalogItems = [
  {
    id: "draped-coord",
    img: heroImg,
    title: "Draped Silk Co-ord",
    category: "Co-ords",
    price: 4200,
  },
  {
    id: "seoul-oversized",
    img: ATELIER_IMAGES.discoverLooks.seoulOversized.src,
    title: "Seoul Oversized Shirt",
    category: "Shirts",
    price: 3100,
  },
  {
    id: "structured-wool-blazer",
    img: ATELIER_IMAGES.discoverLooks.structuredWoolBlazer.src,
    title: "Structured Wool Blazer",
    category: "Blazers",
    price: 5800,
  },
  {
    id: "off-duty-poplin",
    img: ATELIER_IMAGES.discoverLooks.offDutyPoplin.src,
    title: "Crisp Poplin & Silk Scarf",
    category: "Shirts",
    price: 3400,
  },
  {
    id: "linen-coord",
    img: moodLinen,
    title: "Relaxed Linen Co-ord",
    category: "Co-ords",
    price: 2800,
  },
  {
    id: "tailored-blazer",
    img: tailor1Final,
    title: "Tailored Linen Blazer",
    category: "Blazers",
    price: 5400,
  },
  {
    id: "textured-knit",
    img: moodOldMoney,
    title: "Textured Knitwear",
    category: "Knitwear",
    price: 3600,
  },
  {
    id: "modern-essentials",
    img: tailor2Studio,
    title: "Modern Men's Essentials",
    category: "Trousers",
    price: 3500,
  },
] as const;

export type CatalogItem = (typeof catalogItems)[number];
export type SavedOrder = {
  id: string;
  createdAt: string;
  garment: string;
  category?: string;
  fit: string;
  budget: string;
  timeline: string;
  notes: string;
  imageIds: string[];
  imageNames: string[];
  preferredTailorSlug?: string;
  preferredTailorName?: string;
};
export type SizingMeasurements = Record<string, string>;
export type HeightUnit = "cm" | "ft_in";
export type WeightUnit = "kg" | "lb";
export type MeasurementUnit = "in" | "cm";
export type SizingGuideProfile = {
  heightUnit: HeightUnit;
  heightCm: string;
  heightFeet: string;
  heightInches: string;
  weightUnit: WeightUnit;
  weightValue: string;
  suggestedSize: string;
  selectedSize: string;
  measurementUnit: MeasurementUnit;
};

export type CloudSizingProfile = {
  heightUnit: HeightUnit;
  heightCm: string;
  heightFeet: string;
  heightInches: string;
  weightUnit: WeightUnit;
  weightValue: string;
  suggestedSize: string;
  selectedSize: string;
  sizeSource: "estimated" | "manual" | null;
  measurementUnit: MeasurementUnit;
  measurements: SizingMeasurements;
  updatedAt: string;
};

export const DEFAULT_SIZING_GUIDE: SizingGuideProfile = {
  heightUnit: "cm",
  heightCm: "",
  heightFeet: "",
  heightInches: "",
  weightUnit: "kg",
  weightValue: "",
  suggestedSize: "",
  selectedSize: "",
  measurementUnit: "in",
};
export type StoredReferenceImage = { id: string; name: string; type: string; blob: Blob };
export type UploadDraft = {
  garment: string;
  category: string;
  fit: string;
  budget: string;
  timeline: string;
  notes: string;
  selectedTailorSlug: string | null;
  imageIds: string[];
};

export const DEMO_ORDER_STAGES = [
  "Confirmed",
  "In Production",
  "Trial",
  "Ready",
  "Completed",
] as const;

export type DemoOrderStage = (typeof DEMO_ORDER_STAGES)[number];

export type DemoOrderRecord = {
  id: string;
  requestId: string;
  quotationId: string;
  studioSlug: string;
  studioName: string;
  garmentTitle: string;
  agreedPriceInr: number;
  estimatedDays: number;
  stageIndex: number;
  status: DemoOrderStage;
  updatedAt: string;
  isDemo: true;
};

export type DemoWorkflowEntry = {
  requestId: string;
  acceptedQuoteId: string | null;
  rejectedQuoteIds: string[];
  demoOrder: DemoOrderRecord | null;
  updatedAt: string;
};

export type DemoWorkflowMap = Record<string, DemoWorkflowEntry>;
type StoredDraftImage = {
  id: string;
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
};

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_IMAGES = 4;

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return `"${file.name}" is not a supported format. Please use JPEG, PNG, or WebP.`;
  }
  if (file.size === 0) {
    return `"${file.name}" appears to be empty.`;
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `"${file.name}" exceeds the 5 MB size limit.`;
  }
  return null;
}

function readStoredValue<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

function notifyStorageChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STORAGE_EVENT));
}

function useStoredValue<T>(key: string, reader: () => T, fallback: T): T {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    const refresh = () => setValue(reader());
    refresh();
    window.addEventListener(STORAGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(STORAGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [reader]);

  return value;
}

export function readSavedOrders(): SavedOrder[] {
  const value = readStoredValue<unknown>(ORDER_KEY, []);
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is SavedOrder =>
      item !== null &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.createdAt === "string" &&
      typeof item.garment === "string" &&
      Array.isArray(item.imageIds) &&
      Array.isArray(item.imageNames),
  );
}

export function useSavedOrders(): SavedOrder[] {
  return useStoredValue(ORDER_KEY, readSavedOrders, []);
}

export function readSavedLookIds(): string[] {
  const value = readStoredValue<unknown>(SAVED_LOOKS_KEY, []);
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function useSavedLookIds(): string[] {
  return useStoredValue(SAVED_LOOKS_KEY, readSavedLookIds, []);
}

export function toggleSavedLook(id: string) {
  const current = readSavedLookIds();
  const next = current.includes(id)
    ? current.filter((savedId) => savedId !== id)
    : [...current, id];
  window.localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next));
  notifyStorageChange();
}

export function saveOrderRequest(order: Omit<SavedOrder, "id" | "createdAt">): SavedOrder {
  const saved: SavedOrder = {
    ...order,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const current = readSavedOrders();
  window.localStorage.setItem(ORDER_KEY, JSON.stringify([saved, ...current]));
  notifyStorageChange();
  return saved;
}

export function deleteSavedOrder(order: SavedOrder) {
  window.localStorage.setItem(
    ORDER_KEY,
    JSON.stringify(readSavedOrders().filter((saved) => saved.id !== order.id)),
  );
  notifyStorageChange();
  void Promise.all(order.imageIds.map(deleteReferenceImage));
}

export function readSizingMeasurements(): SizingMeasurements | null {
  const value = readStoredValue<unknown>(MEASUREMENTS_KEY, null);
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

export function saveSizingMeasurements(measurements: SizingMeasurements) {
  window.localStorage.setItem(MEASUREMENTS_KEY, JSON.stringify(measurements));
  notifyStorageChange();
}

export function useSizingMeasurements(): SizingMeasurements | null {
  return useStoredValue(MEASUREMENTS_KEY, readSizingMeasurements, null);
}

export function readSizingGuideProfile(): SizingGuideProfile | null {
  const value = readStoredValue<unknown>(SIZING_GUIDE_KEY, null);
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Partial<SizingGuideProfile>;
  return {
    heightUnit: candidate.heightUnit === "ft_in" ? "ft_in" : "cm",
    heightCm: typeof candidate.heightCm === "string" ? candidate.heightCm : "",
    heightFeet: typeof candidate.heightFeet === "string" ? candidate.heightFeet : "",
    heightInches: typeof candidate.heightInches === "string" ? candidate.heightInches : "",
    weightUnit: candidate.weightUnit === "lb" ? "lb" : "kg",
    weightValue: typeof candidate.weightValue === "string" ? candidate.weightValue : "",
    suggestedSize: typeof candidate.suggestedSize === "string" ? candidate.suggestedSize : "",
    selectedSize: typeof candidate.selectedSize === "string" ? candidate.selectedSize : "",
    measurementUnit: candidate.measurementUnit === "cm" ? "cm" : "in",
  };
}

export function saveSizingGuideProfile(profile: SizingGuideProfile) {
  window.localStorage.setItem(SIZING_GUIDE_KEY, JSON.stringify(profile));
  notifyStorageChange();
}

export function useSizingGuideProfile(): SizingGuideProfile | null {
  return useStoredValue(SIZING_GUIDE_KEY, readSizingGuideProfile, null);
}

export function estimateClothingSizeFromBody(
  input: Pick<
    SizingGuideProfile,
    "heightUnit" | "heightCm" | "heightFeet" | "heightInches" | "weightUnit" | "weightValue"
  >,
): string | null {
  let heightCm = 0;
  if (input.heightUnit === "cm") {
    heightCm = Number.parseFloat(input.heightCm);
  } else {
    const feet = Number.parseFloat(input.heightFeet || "0");
    const inches = Number.parseFloat(input.heightInches || "0");
    if (Number.isFinite(feet) && Number.isFinite(inches) && (feet > 0 || inches > 0)) {
      heightCm = (feet * 12 + inches) * 2.54;
    }
  }

  const rawWeight = Number.parseFloat(input.weightValue);
  const weightKg = input.weightUnit === "lb" ? rawWeight * 0.45359237 : rawWeight;

  if (!Number.isFinite(heightCm) || heightCm < 120 || heightCm > 230) return null;
  if (!Number.isFinite(weightKg) || weightKg < 35 || weightKg > 180) return null;

  // Approximate general sizing heuristic from height & weight (estimate only).
  const frameScore = weightKg + (heightCm - 165) * 0.35;
  if (frameScore < 53) return "XS";
  if (frameScore < 62) return "S";
  if (frameScore < 72) return "M";
  if (frameScore < 83) return "L";
  if (frameScore < 95) return "XL";
  return "XXL";
}

export function normalizeCloudSizingProfile(raw: unknown): CloudSizingProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const candidate = raw as Partial<CloudSizingProfile>;

  const rawMeasurements = candidate.measurements;
  const measurements: SizingMeasurements = {};
  if (rawMeasurements && typeof rawMeasurements === "object" && !Array.isArray(rawMeasurements)) {
    for (const [k, v] of Object.entries(rawMeasurements)) {
      if (typeof v === "string" && v.trim()) {
        measurements[k] = v.trim();
      }
    }
  }

  const selectedSize = typeof candidate.selectedSize === "string" ? candidate.selectedSize : "";
  const suggestedSize = typeof candidate.suggestedSize === "string" ? candidate.suggestedSize : "";
  const sizeSource: "estimated" | "manual" | null =
    candidate.sizeSource === "manual" || candidate.sizeSource === "estimated"
      ? candidate.sizeSource
      : selectedSize
        ? "manual"
        : suggestedSize
          ? "estimated"
          : null;

  return {
    heightUnit: candidate.heightUnit === "ft_in" ? "ft_in" : "cm",
    heightCm: typeof candidate.heightCm === "string" ? candidate.heightCm : "",
    heightFeet: typeof candidate.heightFeet === "string" ? candidate.heightFeet : "",
    heightInches: typeof candidate.heightInches === "string" ? candidate.heightInches : "",
    weightUnit: candidate.weightUnit === "lb" ? "lb" : "kg",
    weightValue: typeof candidate.weightValue === "string" ? candidate.weightValue : "",
    suggestedSize,
    selectedSize,
    sizeSource,
    measurementUnit: candidate.measurementUnit === "cm" ? "cm" : "in",
    measurements,
    updatedAt:
      typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
  };
}

export function hasLocalSizingData(
  measurements: SizingMeasurements | null,
  guide: SizingGuideProfile | null,
): boolean {
  const hasMeasurements = Boolean(
    measurements &&
    Object.values(measurements).some((v) => typeof v === "string" && v.trim() !== ""),
  );
  const hasGuide = Boolean(
    guide &&
    (guide.heightCm.trim() ||
      guide.heightFeet.trim() ||
      guide.heightInches.trim() ||
      guide.weightValue.trim() ||
      guide.suggestedSize.trim() ||
      guide.selectedSize.trim()),
  );
  return hasMeasurements || hasGuide;
}

export function buildCloudSizingFromLocal(
  measurements: SizingMeasurements | null,
  guide: SizingGuideProfile | null,
): CloudSizingProfile | null {
  if (!hasLocalSizingData(measurements, guide)) return null;
  const base = guide ?? DEFAULT_SIZING_GUIDE;
  const cleanMeasurements: SizingMeasurements = {};
  if (measurements) {
    for (const [k, v] of Object.entries(measurements)) {
      if (typeof v === "string" && v.trim()) {
        cleanMeasurements[k] = v.trim();
      }
    }
  }
  return {
    heightUnit: base.heightUnit,
    heightCm: base.heightCm,
    heightFeet: base.heightFeet,
    heightInches: base.heightInches,
    weightUnit: base.weightUnit,
    weightValue: base.weightValue,
    suggestedSize: base.suggestedSize,
    selectedSize: base.selectedSize,
    sizeSource: base.selectedSize ? "manual" : base.suggestedSize ? "estimated" : null,
    measurementUnit: base.measurementUnit,
    measurements: cleanMeasurements,
    updatedAt: new Date().toISOString(),
  };
}

const IMPORT_DECLINED_PREFIX = "atelier.sizing-import-declined.v1:";

export function readSizingImportDeclined(userId: string): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(`${IMPORT_DECLINED_PREFIX}${userId}`) === "1";
}

export function markSizingImportDeclined(userId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(`${IMPORT_DECLINED_PREFIX}${userId}`, "1");
}

function openImageDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("Local image storage is not available in this browser."));
      return;
    }
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(IMAGE_STORE)) {
        database.createObjectStore(IMAGE_STORE, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(DRAFT_IMAGE_STORE)) {
        database.createObjectStore(DRAFT_IMAGE_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Unable to open image storage."));
  });
}

export async function saveReferenceImage(file: File): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);
  const id = crypto.randomUUID();
  const database = await openImageDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE, "readwrite");
      transaction
        .objectStore(IMAGE_STORE)
        .put({ id, name: file.name, type: file.type, blob: file });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Unable to save this image."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Unable to save this image."));
    });
    return id;
  } finally {
    database.close();
  }
}

export async function getReferenceImage(id: string): Promise<StoredReferenceImage | undefined> {
  const database = await openImageDatabase();

  try {
    return await new Promise<StoredReferenceImage | undefined>((resolve, reject) => {
      const request = database
        .transaction(IMAGE_STORE, "readonly")
        .objectStore(IMAGE_STORE)
        .get(id);
      request.onsuccess = () => resolve(request.result as StoredReferenceImage | undefined);
      request.onerror = () => reject(request.error ?? new Error("Unable to load this image."));
    });
  } finally {
    database.close();
  }
}

export async function deleteReferenceImage(id: string): Promise<void> {
  const database = await openImageDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE, "readwrite");
      transaction.objectStore(IMAGE_STORE).delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Unable to remove this image."));
    });
  } finally {
    database.close();
  }
}

export function readUploadDraft(): UploadDraft | null {
  const value = readStoredValue<unknown>(UPLOAD_DRAFT_KEY, null);
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Partial<UploadDraft>;
  if (typeof candidate.garment !== "string" || !Array.isArray(candidate.imageIds)) {
    return null;
  }
  return {
    garment: candidate.garment,
    category: typeof candidate.category === "string" ? candidate.category : "Co-ords",
    fit: typeof candidate.fit === "string" ? candidate.fit : "Oversized · Tailored",
    budget: typeof candidate.budget === "string" ? candidate.budget : "₹3,000 – ₹6,000",
    timeline: typeof candidate.timeline === "string" ? candidate.timeline : "21 days",
    notes: typeof candidate.notes === "string" ? candidate.notes : "",
    selectedTailorSlug:
      typeof candidate.selectedTailorSlug === "string" ? candidate.selectedTailorSlug : null,
    imageIds: candidate.imageIds.filter((id): id is string => typeof id === "string"),
  };
}

export function saveUploadDraft(draft: UploadDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(UPLOAD_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors for temporary drafts.
  }
}

export async function saveDraftImage(file: File, id: string): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);
  const database = await openImageDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_IMAGE_STORE, "readwrite");
      const record: StoredDraftImage = {
        id,
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
        blob: file,
      };
      transaction.objectStore(DRAFT_IMAGE_STORE).put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Unable to save draft image."));
    });
    return id;
  } finally {
    database.close();
  }
}

export async function loadDraftImages(ids: string[]): Promise<Array<{ id: string; file: File }>> {
  if (ids.length === 0) return [];
  const database = await openImageDatabase();

  try {
    const records = await Promise.all(
      ids.map(
        (id) =>
          new Promise<StoredDraftImage | undefined>((resolve) => {
            const request = database
              .transaction(DRAFT_IMAGE_STORE, "readonly")
              .objectStore(DRAFT_IMAGE_STORE)
              .get(id);
            request.onsuccess = () => resolve(request.result as StoredDraftImage | undefined);
            request.onerror = () => resolve(undefined);
          }),
      ),
    );

    const hydrated: Array<{ id: string; file: File }> = [];
    for (const record of records) {
      if (!record?.blob) continue;
      const file = new File([record.blob], record.name, {
        type: record.type || record.blob.type || "image/jpeg",
        lastModified: record.lastModified || Date.now(),
      });
      hydrated.push({ id: record.id, file });
    }
    return hydrated;
  } finally {
    database.close();
  }
}

export async function deleteDraftImage(id: string): Promise<void> {
  const database = await openImageDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_IMAGE_STORE, "readwrite");
      transaction.objectStore(DRAFT_IMAGE_STORE).delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Unable to remove draft image."));
    });
  } finally {
    database.close();
  }
}

export async function clearUploadDraft(): Promise<void> {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(UPLOAD_DRAFT_KEY);
  }
  try {
    const database = await openImageDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(DRAFT_IMAGE_STORE, "readwrite");
        transaction.objectStore(DRAFT_IMAGE_STORE).clear();
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
          reject(transaction.error ?? new Error("Unable to clear draft images."));
      });
    } finally {
      database.close();
    }
  } catch {
    // Ignore if IndexedDB is unavailable.
  }
}

function isValidDemoOrderRecord(value: unknown): value is DemoOrderRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Partial<DemoOrderRecord>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.requestId === "string" &&
    typeof candidate.quotationId === "string" &&
    typeof candidate.studioSlug === "string" &&
    typeof candidate.studioName === "string" &&
    typeof candidate.garmentTitle === "string" &&
    typeof candidate.agreedPriceInr === "number" &&
    typeof candidate.estimatedDays === "number" &&
    typeof candidate.stageIndex === "number" &&
    candidate.stageIndex >= 0 &&
    candidate.stageIndex < DEMO_ORDER_STAGES.length &&
    typeof candidate.status === "string" &&
    candidate.isDemo === true
  );
}

export function readDemoWorkflows(): DemoWorkflowMap {
  const raw = readStoredValue<unknown>(DEMO_WORKFLOWS_KEY, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const sanitized: DemoWorkflowMap = {};
  for (const [requestId, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const candidate = entry as Partial<DemoWorkflowEntry>;
    const rejectedQuoteIds = Array.isArray(candidate.rejectedQuoteIds)
      ? candidate.rejectedQuoteIds.filter((id): id is string => typeof id === "string")
      : [];
    const acceptedQuoteId =
      typeof candidate.acceptedQuoteId === "string" ? candidate.acceptedQuoteId : null;
    const demoOrder = isValidDemoOrderRecord(candidate.demoOrder) ? candidate.demoOrder : null;

    sanitized[requestId] = {
      requestId,
      acceptedQuoteId,
      rejectedQuoteIds,
      demoOrder,
      updatedAt:
        typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
    };
  }
  return sanitized;
}

export function useDemoWorkflows(): DemoWorkflowMap {
  return useStoredValue(DEMO_WORKFLOWS_KEY, readDemoWorkflows, {});
}

function writeDemoWorkflows(workflows: DemoWorkflowMap): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_WORKFLOWS_KEY, JSON.stringify(workflows));
  notifyStorageChange();
}

export function acceptDemoQuotation(
  requestId: string,
  quote: {
    id: string;
    studioSlug: string;
    studioName: string;
    priceInr: number;
    estimatedDays: number;
  },
  garmentTitle: string,
): DemoWorkflowEntry {
  const workflows = readDemoWorkflows();
  const existing = workflows[requestId];

  if (existing?.demoOrder || existing?.acceptedQuoteId) {
    throw new Error("A demo quotation has already been accepted for this request.");
  }

  if (existing?.rejectedQuoteIds.includes(quote.id)) {
    throw new Error("Rejected quotations cannot be accepted.");
  }

  const now = new Date().toISOString();
  const demoOrder: DemoOrderRecord = {
    id: `demo-order:${requestId}`,
    requestId,
    quotationId: quote.id,
    studioSlug: quote.studioSlug,
    studioName: quote.studioName,
    garmentTitle: garmentTitle.trim() || "Custom Garment",
    agreedPriceInr: quote.priceInr,
    estimatedDays: quote.estimatedDays,
    stageIndex: 0,
    status: DEMO_ORDER_STAGES[0],
    updatedAt: now,
    isDemo: true,
  };

  const nextEntry: DemoWorkflowEntry = {
    requestId,
    acceptedQuoteId: quote.id,
    rejectedQuoteIds: existing?.rejectedQuoteIds ?? [],
    demoOrder,
    updatedAt: now,
  };

  writeDemoWorkflows({
    ...workflows,
    [requestId]: nextEntry,
  });

  return nextEntry;
}

export function rejectDemoQuotation(requestId: string, quoteId: string): DemoWorkflowEntry {
  const workflows = readDemoWorkflows();
  const existing = workflows[requestId];

  if (existing?.demoOrder || existing?.acceptedQuoteId === quoteId) {
    throw new Error("Cannot reject a quotation after a demo order has been confirmed.");
  }

  const rejectedSet = new Set(existing?.rejectedQuoteIds ?? []);
  rejectedSet.add(quoteId);

  const nextEntry: DemoWorkflowEntry = {
    requestId,
    acceptedQuoteId: null,
    rejectedQuoteIds: Array.from(rejectedSet),
    demoOrder: null,
    updatedAt: new Date().toISOString(),
  };

  writeDemoWorkflows({
    ...workflows,
    [requestId]: nextEntry,
  });

  return nextEntry;
}

export function advanceDemoOrderStage(requestId: string): DemoWorkflowEntry {
  const workflows = readDemoWorkflows();
  const existing = workflows[requestId];

  if (!existing?.demoOrder) {
    throw new Error("No demo order exists for this request.");
  }

  const currentStage = existing.demoOrder.stageIndex;
  if (currentStage >= DEMO_ORDER_STAGES.length - 1) {
    return existing;
  }

  const nextIndex = currentStage + 1;
  const now = new Date().toISOString();
  const nextEntry: DemoWorkflowEntry = {
    ...existing,
    demoOrder: {
      ...existing.demoOrder,
      stageIndex: nextIndex,
      status: DEMO_ORDER_STAGES[nextIndex],
      updatedAt: now,
    },
    updatedAt: now,
  };

  writeDemoWorkflows({
    ...workflows,
    [requestId]: nextEntry,
  });

  return nextEntry;
}

export function removeDemoWorkflow(requestId: string): void {
  const workflows = readDemoWorkflows();
  if (!(requestId in workflows)) return;
  const next = { ...workflows };
  delete next[requestId];
  writeDemoWorkflows(next);
}

export function clearAllDemoWorkflows(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEMO_WORKFLOWS_KEY);
  notifyStorageChange();
}
