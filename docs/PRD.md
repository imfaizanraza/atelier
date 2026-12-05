> **Note**: This document preserves the original Atelier Product Requirements Document (PRD) and UI/UX vision. Aspirational capabilities described below (including React Native, AI body scanning, AI recommendations, real tailor onboarding, payments/escrow, messaging, and delivery logistics) are **planned future phases**, not implemented in the current web prototype. See [README.md](../README.md) for the implemented architecture.

# The Perfect Stitch

PRD

FINAL PRODUCT REQUIREMENTS DOCUMENT (PRD)

Phase 1 MVP — Premium Tailoring Marketplace

PRODUCT NAME (Working Options)

Atelier

Draped

Thread

Bespoke

Loom

Form

Tailorly

PRODUCT TAGLINE

“Recreate any outfit with trusted premium tailors.”

1. PRODUCT OVERVIEW

Vision

A premium, mobile-first fashion marketplace that bridges the gap between digital fashion inspiration and traditional tailoring.

The platform enables users to:

upload outfit inspirations from platforms like Pinterest and Instagram,

discover verified boutique tailors,

recreate custom outfits,

track the tailoring journey digitally from consultation to completion.

Core Positioning

This is NOT:

an e-commerce clothing brand,

a tailoring shop,

a fabric company.

This IS:

“A fashion inspiration-to-tailoring workflow platform.”

Strategic MVP Direction

Operational Philosophy

“Operational simplicity first. Innovation later.”

The Phase 1 MVP prioritizes:

trust,

workflow,

discovery,

retention,

operational feasibility.

NOT:

futuristic AI features,

inventory-heavy systems,

logistics-heavy infrastructure.

2. MARKET INSIGHT & VALIDATION

Why This Problem Exists

Urban Gen Z and Millennials increasingly use:

Pinterest,

Instagram,

celebrity fashion references

to discover aesthetics and outfit inspirations.

However:

local tailoring remains highly fragmented,

communication between users and tailors is inefficient,

there is no centralized premium discovery layer,

there is no workflow transparency.

Users currently:

send screenshots on WhatsApp,

manually search for tailors,

struggle with inconsistent quality,

repeatedly explain measurements,

have zero order tracking.

Cultural Shift

India is seeing a growing:

“Tailoring Renaissance”

Consumers increasingly prefer:

individuality,

personalized fits,

custom silhouettes,

non-fast-fashion aesthetics.

Especially:

women’s western wear,

co-ords,

contemporary dresses,

oversized silhouettes,

Pinterest-inspired fashion.

3. TARGET USERS

Primary Consumer Segment

Urban Women (18–35)

Locations:

Bengaluru (initial launch)

specifically:

Indiranagar

Koramangala

HSR Layout

Behavioral Profile

Users who:

actively use Pinterest & Instagram,

value custom fits,

seek premium aesthetics,

are frustrated with fast fashion,

frequently save outfit inspiration.

Secondary User Segment

Premium Tailors & Boutique Studios

Examples:

boutique tailoring shops,

independent designer studios,

modern stitching studios,

western-wear specialists.

4. MVP GOALS

Primary Goals

1. Validate Demand

Test whether users trust a digital platform for:

outfit recreation,

tailor discovery,

premium custom stitching workflows.

2. Build Trust Infrastructure

Create:

verified tailor ecosystem,

transparent tracking,

structured communication,

reliable fitting workflows.

3. Create Retention Loop

Lock users into ecosystem using:

saved measurements,

order history,

easier re-ordering,

platform trust.

4. Prevent Marketplace Leakage

Reduce users bypassing platform through:

measurement retention,

order protection,

easier repeat ordering,

platform incentives.

5. SUCCESS METRICS

Primary Metrics

completed orders

repeat customer rate

average order value (AOV)

tailor retention

average review score

Secondary Metrics

upload-to-booking conversion rate

milestone delay frequency

repeat measurement usage

catalog engagement rate

6. MVP SCOPE

IN-SCOPE FEATURES

User Side

authentication

profile personalization

outfit inspiration uploads

curated fashion catalog

tailor discovery

tailor profiles

booking flow

order tracking

secure payments

reviews & ratings

saved measurements

Tailor Side

onboarding

portfolio uploads

appointment management

order updates

measurement uploads

Admin Side

tailor verification

dispute handling

order monitoring

payout management

OUT-OF-SCOPE (PHASE 2+)

NOT included initially:

AI body scanning

AI stylist

fabric inventory

logistics fleet

home pickup/delivery network

digital wardrobe

advanced AI recommendations

7. CATEGORY FOCUS (IMPORTANT)

Initial Category Focus

Women’s Premium Western Wear

Examples:

co-ord sets

contemporary dresses

oversized shirts

blazers

structured trousers

Korean-inspired fits

WHY THIS CATEGORY

Compared to menswear:

higher visual inspiration usage,

stronger Pinterest behavior,

faster trend cycles,

better social sharing,

higher emotional engagement.

8. CORE USER FLOW

STEP 1 — APP OPEN

Experience

Luxury editorial onboarding experience.

UI direction:

premium dark theme

cinematic transitions

fashion-focused layouts

editorial typography

minimal luxury aesthetic

Inspired by:

Apple

Airbnb

Pinterest

Onboarding Screens

Screen 1

“Recreate any outfit.”

Screen 2

“Discover verified premium tailors.”

Screen 3

“Custom fashion, tracked effortlessly.”

STEP 2 — AUTHENTICATION

Login Methods

Google

Apple

Phone OTP

Using:

Supabase Auth

STEP 3 — PROFILE SETUP

Personalization Inputs

Gender

Female

Male

Prefer not to say

Style Preferences

Multi-select:

Old Money

Korean Fashion

Minimal

Streetwear

Luxury Formal

Contemporary Ethnic

Oversized

Casual

Fit Preferences

Slim Fit

Relaxed Fit

Oversized

Tailored Fit

Favorite Categories

Co-ord Sets

Dresses

Blazers

Shirts

Trousers

PURPOSE

These preferences personalize:

home feed,

recommendations,

catalog curation,

tailor matching.

STEP 4 — HOME FEED

Main Sections

Upload Inspiration CTA

Primary floating CTA:

“Upload Your Outfit Inspiration”

Trending Moodboards

Examples:

Seoul Streetwear

Summer Linen Co-ords

Old Money Minimalism

Contemporary Western Fits

Tailor Spotlights

Featured verified boutiques.

Curated Collections

Platform-generated aesthetic collections.

9. TWO-WAY INSPIRATION WORKFLOW

Users can enter ordering flow through:

OPTION A — Upload Inspiration

User uploads:

Pinterest screenshots

Instagram images

celebrity references

gallery photos

User Adds:

fit notes

budget

occasion

deadline

styling modifications

Example:

“Keep sleeves oversized but shorten jacket length.”

IMPORTANT

The uploaded inspiration becomes part of:

order details,

tailor workflow,

tailoring instructions.

Tailors MUST receive:

uploaded references,

notes,

fit preferences.

OPTION B — Browse Curated Catalog

For users who:

don’t have references,

want inspiration discovery.

Catalog Includes

trending silhouettes

curated fits

seasonal styles

tailor-created collections

WHY THIS MATTERS

This improves:

retention,

browsing behavior,

conversion rates,

non-power-user onboarding.

10. TAILOR DISCOVERY

Discovery Filters

nearby

ratings

silhouette specialty

budget

turnaround time

Tailor Cards Include

portfolio preview

ratings

specialties

starting pricing

verified badge

Tailor Profile Structure

Sections

Hero Banner

Premium visual header.

Before/After Gallery

Shows:

inspiration reference

final stitched outcome

This is CRITICAL for trust.

Reviews

Users rate:

fit accuracy

communication

punctuality

Standardized Pricing

Examples:

dress stitching

co-ord stitching

blazer stitching

11. FABRIC WORKFLOW

MVP DECISION

BYOF Model

“Bring Your Own Fabric”

Users physically bring fabric to appointment.

This avoids:

inventory management,

warehousing,

logistics complexity.

FABRIC FLOW

Prompt:

“Do you already have fabric?”

If YES

Proceed to appointment booking.

If NO

Instead of dead-end:
show:

“Need fabric assistance? Some partner tailors can help source fabrics for your outfit.”

WHY THIS IS IMPORTANT

Avoids:

conversion drop-offs,

user frustration.

Still keeps:
operations lightweight.

12. APPOINTMENT & MEASUREMENT FLOW

Appointment Types

Phase 1 Primary Mode

Tailor Shop Visit

Most operationally efficient.

Future Optional Mode

Home visits.

NOT core MVP.

Appointment Features

slot selection

appointment reminders

in-app scheduling

PRIVACY PROTECTION

Avoid directly exposing phone numbers.

Use:

masked communication,

in-app messaging,

controlled contact flow.

MEASUREMENT PROCESS

Tailor:

takes manual measurements,

reviews fabric,

confirms styling notes.

WHY MANUAL MEASUREMENTS

Higher reliability than:

AI scanning,

camera-based estimation.

Especially for:
premium/custom fits.

13. DIGITAL MEASUREMENT LEDGER

CORE RETENTION SYSTEM

After measurements:
tailor uploads sizing profile.

Stored securely in user account.

User Notification

“Your Premium Sizing Profile is now saved.”

Benefits

Future orders become:

faster,

easier,

more reliable.

This creates:

retention,

lock-in,

repeat ordering.

14. PAYMENT & ESCROW FLOW

Payment Structure

Example:

Total order: ₹6000

Advance payment: ₹1500–₹2000

Flow

Step 1

User pays advance through:

Razorpay

Step 2

Platform deducts commission:
~15%

Step 3

Remaining amount paid after:

trial fitting

final approval

WHY ESCROW MATTERS

Protects:

users from fraud,

tailors from cancellations.

15. ORDER TRACKING SYSTEM

To reduce operational complexity:

Condensed 4-Stage Tracking

Stage 1 — Confirmed

appointment booked

outfit confirmed

Stage 2 — In Progress

measurements taken

stitching started

Stage 3 — Trial Fit

fitting review

adjustments noted

Stage 4 — Ready

pickup/delivery ready

WHY THIS STRUCTURE

Simple enough for:
traditional tailors to manage consistently.

16. TAILOR OPERATING MODEL

IMPORTANT INSIGHT

Most tailors:

are not tech-native,

will avoid complicated dashboards.

SOLUTION

Use:

WhatsApp-native operational workflow

via:

WhatsApp Business API

simplified update links

Example

Tailor receives:

“Order #102 is ready for trial fitting.”

Clicks:
[Mark as Ready]

Simple operational flow.

17. DESIGN SYSTEM

Design Philosophy

“Luxury fashion meets modern marketplace.”

Visual Characteristics

premium dark UI

cinematic transitions

editorial layouts

bento grids

soft motion

clean spacing

Typography

elegant serif headlines

minimal sans-serif body

UX Feeling

Combination of:

Apple polish

Airbnb structure

Pinterest inspiration browsing

18. TECH STACK

Frontend

React native 

Backend

Supabase

Database

PostgreSQL

Authentication

Supabase Auth

Image Storage

Supabase Storage

Payments

Razorpay

Notifications

Firebase Cloud Messaging

Communication Layer

WhatsApp Business API

Analytics

PostHog

Firebase Analytics

19. DATABASE STRUCTURE

USERS

id

name

phone

style_preferences

fit_preferences

saved_measurements

TAILORS

id

shop_name

specialties

pricing

ratings

verification_status

ORDERS

id

user_id

tailor_id

inspiration_images

order_notes

tracking_status

payment_status

REVIEWS

order_id

rating

punctuality_score

fit_score

communication_score

PORTFOLIOS

tailor_id

image_url

category

20. BUSINESS MODEL

Revenue Streams

1. Commission

10–20% per order.

2. Featured Tailor Listings

Premium placement.

3. Tailor Subscription (Later)

Advanced analytics/tools.

21. MAJOR RISKS & MITIGATION

Risk

Impact

Mitigation

Marketplace leakage

Users bypass app

Saved measurements + protection layer

Poor stitching quality

User dissatisfaction

Tailor verification + portfolio checks

Operational overload

Tailor churn

WhatsApp-native workflow

Delays

Trust loss

Tracking + review accountability

22. OPERATIONAL LAUNCH PLAN

Phase 1 Launch Geography

ONLY:
Bengaluru

Initial Tailor Network

10–15 curated premium boutiques.

NOT mass onboarding.

Initial Rollout

Week 1–4

onboard tailors

collect portfolios

build catalog

test workflows

Week 5

Soft-launch to:
100–200 curated users.

Goal:
stress-test:

booking,

tracking,

payment,

communication workflows.

23. PHASE 2 ROADMAP (FUTURE)

Future additions:

curated fabric marketplace

AI style analysis

AI stylist

personalized recommendations

digital wardrobe

one-click repeat ordering

body scanning

FINAL MVP PRINCIPLE

“The first version should not try to automate fashion.”

The first version should:

organize trust,

modernize tailoring workflow,

simplify inspiration recreation,

and create repeatable premium tailoring experiences.

UI/UX

You are a senior mobile product designer and elite frontend engineer designing a premium AI-powered tailoring marketplace mobile app.

The app combines:

Zomato-style marketplace UX

Airbnb-style discovery

luxury fashion aesthetics

futuristic AI measurement onboarding

neo-futuristic modern mobile interactions

IMPORTANT:
The app should feel:
“luxury fashion + futuristic premium product + interactive modern mobile experience.”

NOT:

generic SaaS app

boring tailoring app

crypto dashboard

toy-like playful UI

overcomplicated futuristic UI

The final experience should feel:
premium, immersive, cinematic, intelligent, interactive, and highly polished.

UPDATED DESIGN LANGUAGE

Core style combination:

Editorial Luxury UI

Neo-Futuristic Mobile UI

Bento Grid Layouts

Motion-First Interactions

Minimal Premium Aesthetic

Soft Claymorphism influences

Subtle Neo-Brutalist structure

The visual experience should feel:
modern, tactile, immersive, smooth, premium.

VISUAL INSPIRATION DIRECTION

Use inspiration from:

luxury fashion apps

modern futuristic mobile apps

cinematic product interfaces

interactive marketplace experiences

Add:

modular bento layouts

layered cards

rounded geometry

soft futuristic depth

tactile interfaces

strong visual hierarchy

The app should feel:
alive and responsive.

COLOR SYSTEM

Primary palette:

matte black

charcoal

warm off-white

muted beige

elegant gray

subtle gold accents

Accent colors:

lime yellow-green accents

muted luxury gradients

soft premium glow effects

IMPORTANT:
Accent colors should be used strategically.

Avoid:

rainbow gradients

childish neon overload

excessive cyberpunk visuals

The app should feel:
premium futuristic fashion.

TYPOGRAPHY

Typography should feel:
editorial + modern + cinematic.

Use:

oversized headings

bold luxury typography

spacious layouts

clean readable UI text

Typography style:

fashion campaign inspired

magazine inspired

modern product aesthetic

Focus heavily on:

hierarchy

spacing

typography rhythm

COMPONENT STYLE

Cards:

rounded premium cards

layered depth

immersive image-heavy layouts

soft shadows

slight glass/clay texture

elegant hover/press states

Buttons:

rounded capsule buttons

tactile interactions

magnetic feedback

premium motion

Bottom navigation:

floating rounded dock style

modern futuristic minimalism

tactile interactions

Sections:

modular bento layouts

asymmetric composition

image-focused storytelling

MOTION DESIGN

Animation intensity:
medium-high.

Motion should feel:

smooth

cinematic

premium

tactile

fluid

responsive

Use:

shared element transitions

smooth screen navigation

floating card motion

subtle parallax

card scaling interactions

immersive onboarding transitions

animated bottom sheets

smooth reveal animations

cinematic loading states

Avoid:

excessive bouncing

playful cartoon animation

overdone sci-fi effects

Motion should feel:
Apple-level polished.

MARKETPLACE EXPERIENCE

Marketplace UX should combine:

Zomato speed

Airbnb trust-building

luxury fashion presentation

Tailor cards should feel like:
premium creator profiles.

Include:

cinematic tailor imagery

elegant card layouts

expertise tags

ratings

premium typography

subtle animated interactions

The browsing experience should feel:
addictive and immersive.

HOME SCREEN DIRECTION

The home screen should feel:
cinematic and premium.

Possible layout:

immersive hero banner

personalized recommendations

featured tailors

categories

trending designs

AI measurement CTA

luxury fashion collections

Use:

layered layouts

bento composition

strong imagery

smooth scroll rhythm

AI MEASUREMENT EXPERIENCE

This is the WOW feature.

The AI measurement flow should feel:

futuristic

magical

elegant

intelligent

believable

Use:

body outline visuals

scan-line motion

smooth onboarding steps

guided overlays

subtle AI glow effects

cinematic progress states

IMPORTANT:
Keep it premium and minimal.

Avoid:

holographic sci-fi overload

cyberpunk aesthetics

gamer-style interfaces

The experience should feel:
luxury-tech.

MOBILE UX PRIORITIES

Prioritize:

thumb-friendly navigation

fast interactions

immersive browsing

gesture-based UX

swipe interactions

smooth transitions

premium responsiveness

The app should feel:
native, fluid, modern, luxurious.

DESIGN SYSTEM

Maintain:

consistent rounded geometry

premium spacing system

reusable motion patterns

elegant typography hierarchy

tactile interaction language

Focus heavily on:

rhythm

spacing

motion polish

visual consistency

premium details

TECH STACK

Target stack:

React Native

Tailwind-style utility system

Framer Motion style interactions

Rive microinteractions

Lottie animations

Optional:

GSAP-inspired motion

shared element transitions

Spline for lightweight 3D visuals

FINAL EXPERIENCE GOAL

The final app should feel like:

“Airbnb + Apple + luxury fashion + futuristic mobile interactions.”

Users should instantly feel:

premium

emotionally impressed

immersed

personalized

excited to explore

The UI should feel:
high-end, cinematic, interactive, tactile, and unforgettable.
