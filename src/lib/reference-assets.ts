// Central visual asset registry for Atelier.
// Separates image selection & provenance tracking from component layouts.
// NOTE: Assets marked provenance: "reference-unverified" come from docs/reference/
// (Pinterest/reference inspiration) and must be replaced or rights-verified before
// public commercial deployment.

import moodLinenCleared from "@/assets/mood-linen.jpg";
import moodOldMoneyCleared from "@/assets/mood-oldmoney.jpg";
import moodSeoulCleared from "@/assets/mood-seoul.jpg";
import tailor1FinalCleared from "@/assets/tailor1-final.jpg";
import tailor1RefCleared from "@/assets/tailor1-ref.jpg";

import heroAtelierRef from "../../docs/reference/hero.jpeg";
import workshopFittingRef from "../../docs/reference/Tailor.jpeg";
import shearsCollarRef from "../../docs/reference/_ (5).jpeg";
import threadConesRef from "../../docs/reference/_ (6).jpeg";
import threadSpoolsRef from "../../docs/reference/_ (7).jpeg";
import moodboardBinderRef from "../../docs/reference/_ (8).jpeg";
import woolBlazerPlinthRef from "../../docs/reference/_ (9).jpeg";
import campShirtFieldRef from "../../docs/reference/_ (11).jpeg";
import offDutyPoplinRef from "../../docs/reference/Effortlessly cool outfit with edgy contrast_ oversized white shirt with raw hem Bermuda denim shorts and black combat boots_ Add a silk scarf and mini black bag for that off-duty model energy.jpeg";

export type AssetProvenance = "cleared" | "reference-unverified";

export type ImageSlot = {
  src: string;
  fallback: string;
  provenance: AssetProvenance;
  sourcePath: string;
};

function slot(
  src: string | undefined,
  fallback: string,
  provenance: AssetProvenance,
  sourcePath: string,
): ImageSlot {
  return {
    src: src || fallback,
    fallback,
    provenance,
    sourcePath,
  };
}

export const ATELIER_IMAGES = {
  homeHero: slot(
    heroAtelierRef,
    tailor1FinalCleared,
    "reference-unverified",
    "docs/reference/hero.jpeg",
  ),
  homeMoodboards: {
    seoulStreetwear: slot(
      campShirtFieldRef,
      moodSeoulCleared,
      "reference-unverified",
      "docs/reference/_ (11).jpeg",
    ),
    oldMoneyMinimalism: slot(
      woolBlazerPlinthRef,
      moodOldMoneyCleared,
      "reference-unverified",
      "docs/reference/_ (9).jpeg",
    ),
    summerLinenCoords: slot(
      moodLinenCleared,
      moodLinenCleared,
      "cleared",
      "src/assets/mood-linen.jpg",
    ),
  },
  homeCraftsmanship: {
    patternAndShears: slot(
      shearsCollarRef,
      tailor1FinalCleared,
      "reference-unverified",
      "docs/reference/_ (5).jpeg",
    ),
    threadAndFinish: slot(
      threadConesRef,
      moodOldMoneyCleared,
      "reference-unverified",
      "docs/reference/_ (6).jpeg",
    ),
    bastedFitting: slot(
      workshopFittingRef,
      tailor1FinalCleared,
      "reference-unverified",
      "docs/reference/Tailor.jpeg",
    ),
  },
  discoverLooks: {
    drapedCoord: slot(
      tailor1RefCleared,
      tailor1RefCleared,
      "cleared",
      "src/assets/tailor1-ref.jpg",
    ),
    seoulOversized: slot(
      campShirtFieldRef,
      moodSeoulCleared,
      "reference-unverified",
      "docs/reference/_ (11).jpeg",
    ),
    structuredWoolBlazer: slot(
      woolBlazerPlinthRef,
      tailor1FinalCleared,
      "reference-unverified",
      "docs/reference/_ (9).jpeg",
    ),
    offDutyPoplin: slot(
      offDutyPoplinRef,
      moodLinenCleared,
      "reference-unverified",
      "docs/reference/Effortlessly cool outfit...jpeg",
    ),
  },
  studioWorkshop: {
    bastedFitting: slot(
      workshopFittingRef,
      tailor1FinalCleared,
      "reference-unverified",
      "docs/reference/Tailor.jpeg",
    ),
    threadPalette: slot(
      threadSpoolsRef,
      moodOldMoneyCleared,
      "reference-unverified",
      "docs/reference/_ (7).jpeg",
    ),
  },
  uploadInspiration: {
    briefExample: slot(
      moodboardBinderRef,
      moodOldMoneyCleared,
      "reference-unverified",
      "docs/reference/_ (8).jpeg",
    ),
  },
} as const;
