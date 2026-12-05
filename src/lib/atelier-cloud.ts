import { getSupabaseClient } from "@/lib/supabase";
import { MAX_UPLOAD_IMAGES, validateImageFile } from "@/lib/atelier-store";

export type CloudRequestStatus =
  | "requested"
  | "under_review"
  | "maker_assigned"
  | "quoted"
  | "accepted"
  | "rejected"
  | "cancelled";

export type CloudRequestImage = {
  id: string;
  request_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sort_order: number;
  storage_path: string;
};

export type PreferredDemoStudio = {
  id: string;
  slug: string | null;
  studio_name: string;
  specialty: string;
  neighborhood: string;
  is_demo: boolean;
};

export type CloudTailoringRequest = {
  id: string;
  customer_id: string;
  preferred_tailor_id: string | null;
  preferred_tailor: PreferredDemoStudio | null;
  garment_title: string;
  category: string;
  fit_preference: string;
  budget_range: string;
  timeline: string;
  notes: string;
  status: CloudRequestStatus;
  created_at: string;
  images: CloudRequestImage[];
};

export type CreateCloudRequestInput = {
  garmentTitle: string;
  category: string;
  fitPreference: string;
  budgetRange: string;
  timeline: string;
  notes: string;
  catalogLookSlug?: string;
  preferredTailorSlug?: string;
};

const INSPIRATION_BUCKET = "inspiration-images";

const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function getExtensionForMimeType(mimeType: string): string {
  const ext = MIME_TO_EXTENSION[mimeType];
  if (!ext) {
    throw new Error(`Unsupported image MIME type: ${mimeType}`);
  }
  return ext;
}

async function assertAuthenticatedUser(expectedUserId: string): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Please sign in again before saving a cloud request.");
  }

  if (user.id !== expectedUserId) {
    throw new Error("Authenticated user mismatch. Please refresh and try again.");
  }

  return user.id;
}

export async function createCloudTailoringRequest(
  userId: string,
  input: CreateCloudRequestInput,
  files: File[],
  onProgress?: (current: number, total: number) => void,
): Promise<CloudTailoringRequest> {
  const authenticatedUserId = await assertAuthenticatedUser(userId);
  const trimmedTitle = input.garmentTitle.trim();

  if (trimmedTitle.length < 2) {
    throw new Error("Outfit title must be at least 2 characters.");
  }

  if (files.length === 0 || files.length > MAX_UPLOAD_IMAGES) {
    throw new Error(`Select between 1 and ${MAX_UPLOAD_IMAGES} inspiration images.`);
  }

  for (const file of files) {
    const validationError = validateImageFile(file);
    if (validationError) {
      throw new Error(validationError);
    }
  }

  const supabase = getSupabaseClient();

  let catalogLookId: string | null = null;
  if (input.catalogLookSlug) {
    const { data: lookRow } = await supabase
      .from("catalog_looks")
      .select("id")
      .eq("slug", input.catalogLookSlug)
      .maybeSingle();
    catalogLookId = lookRow?.id ?? null;
  }

  let preferredTailorId: string | null = null;
  if (input.preferredTailorSlug) {
    const { data: studioRow } = await supabase
      .from("tailor_studios")
      .select("id")
      .eq("slug", input.preferredTailorSlug)
      .eq("is_verified", true)
      .maybeSingle();
    preferredTailorId = studioRow?.id ?? null;
  }

  const { data: createdRequest, error: requestError } = await supabase
    .from("tailoring_requests")
    .insert({
      customer_id: authenticatedUserId,
      preferred_tailor_id: preferredTailorId,
      catalog_look_id: catalogLookId,
      garment_title: trimmedTitle,
      category: input.category,
      fit_preference: input.fitPreference,
      budget_range: input.budgetRange,
      timeline: input.timeline,
      notes: input.notes.trim(),
      status: "requested",
    })
    .select(
      "id, customer_id, preferred_tailor_id, garment_title, category, fit_preference, budget_range, timeline, notes, status, created_at, preferred_tailor:tailor_studios!tailoring_requests_preferred_tailor_id_fkey(id, slug, studio_name, specialty, neighborhood, is_demo)",
    )
    .single();

  if (requestError || !createdRequest) {
    throw new Error(requestError?.message ?? "Unable to create tailoring request.");
  }

  const uploadedPaths: string[] = [];
  const imageRecords: Array<{
    request_id: string;
    owner_id: string;
    storage_path: string;
    file_name: string;
    mime_type: string;
    size_bytes: number;
    sort_order: number;
  }> = [];

  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      onProgress?.(index + 1, files.length);

      const ext = getExtensionForMimeType(file.type);
      const storagePath = `${authenticatedUserId}/${createdRequest.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(INSPIRATION_BUCKET)
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      uploadedPaths.push(storagePath);
      imageRecords.push({
        request_id: createdRequest.id,
        owner_id: authenticatedUserId,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
        sort_order: index,
      });
    }

    const { data: insertedImages, error: imagesError } = await supabase
      .from("request_images")
      .insert(imageRecords)
      .select("id, request_id, file_name, mime_type, size_bytes, sort_order, storage_path");

    if (imagesError || !insertedImages) {
      throw new Error(imagesError?.message ?? "Unable to save image metadata.");
    }

    return {
      ...(createdRequest as unknown as Omit<CloudTailoringRequest, "images">),
      images: insertedImages as CloudRequestImage[],
    };
  } catch (originalError) {
    const primaryMessage =
      originalError instanceof Error ? originalError.message : "Cloud upload failed.";

    // Critical cleanup order: remove Storage objects BEFORE deleting the parent request,
    // because the storage DELETE policy requires the parent request to exist.
    if (uploadedPaths.length > 0) {
      const { error: storageCleanupError } = await supabase.storage
        .from(INSPIRATION_BUCKET)
        .remove(uploadedPaths);

      if (storageCleanupError) {
        throw new Error(
          `${primaryMessage} Storage cleanup also failed for request ${createdRequest.id}; parent request was retained so cleanup can be retried (${storageCleanupError.message}).`,
        );
      }
    }

    const { error: deleteRequestError } = await supabase
      .from("tailoring_requests")
      .delete()
      .eq("id", createdRequest.id)
      .eq("customer_id", authenticatedUserId);

    if (deleteRequestError) {
      throw new Error(
        `${primaryMessage} Uploaded files were removed, but deleting request ${createdRequest.id} failed (${deleteRequestError.message}).`,
      );
    }

    throw new Error(primaryMessage);
  }
}

export async function fetchCloudTailoringRequests(
  userId: string,
): Promise<CloudTailoringRequest[]> {
  const authenticatedUserId = await assertAuthenticatedUser(userId);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from("tailoring_requests")
    .select(
      "id, customer_id, preferred_tailor_id, garment_title, category, fit_preference, budget_range, timeline, notes, status, created_at, preferred_tailor:tailor_studios!tailoring_requests_preferred_tailor_id_fkey(id, slug, studio_name, specialty, neighborhood, is_demo), request_images(id, request_id, file_name, mime_type, size_bytes, sort_order, storage_path)",
    )
    .eq("customer_id", authenticatedUserId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  type RawRow = Omit<CloudTailoringRequest, "images"> & {
    request_images: CloudRequestImage[] | null;
  };

  return ((data ?? []) as unknown as RawRow[]).map((row) => ({
    id: row.id,
    customer_id: row.customer_id,
    preferred_tailor_id: row.preferred_tailor_id,
    preferred_tailor: row.preferred_tailor ?? null,
    garment_title: row.garment_title,
    category: row.category,
    fit_preference: row.fit_preference,
    budget_range: row.budget_range,
    timeline: row.timeline,
    notes: row.notes,
    status: row.status,
    created_at: row.created_at,
    images: [...(row.request_images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }));
}

export async function getSignedInspirationUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(INSPIRATION_BUCKET)
    .createSignedUrls(paths, 3600);

  if (error) {
    throw new Error(error.message);
  }

  const urlMap: Record<string, string> = {};
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) {
      urlMap[entry.path] = entry.signedUrl;
    }
  }
  return urlMap;
}

export async function deleteCloudTailoringRequest(
  requestId: string,
  storagePaths: string[],
): Promise<void> {
  const supabase = getSupabaseClient();

  // Remove Storage objects BEFORE deleting the parent request row.
  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(INSPIRATION_BUCKET)
      .remove(storagePaths);

    if (storageError) {
      throw new Error(
        `Unable to remove inspiration images from storage (${storageError.message}). Request was not deleted.`,
      );
    }
  }

  const { error: deleteError } = await supabase
    .from("tailoring_requests")
    .delete()
    .eq("id", requestId);

  if (deleteError) {
    throw new Error(deleteError.message);
  }
}
