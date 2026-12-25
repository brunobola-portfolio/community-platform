import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

export default defineSchema({
  ...authTables,

  // Override the default authTables.users to add an application-level role.
  // The base fields match @convex-dev/auth's built-in user shape.
  users: defineTable({
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    image: v.optional(v.string()),
    isAnonymous: v.optional(v.boolean()),
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    // "staff" needs a profile (lib/permissions.ts); every check that asks for "admin" keeps refusing it
    role: v.optional(v.union(v.literal("admin"), v.literal("staff"), v.literal("user"))),
    profile: v.optional(v.union(v.literal("direcao"), v.literal("eventos"), v.literal("comunicacao"), v.literal("tesouraria"))),
    // Limits a staff profile to these clubs; unset = every club and event
    clubIds: v.optional(v.array(v.id("clubs"))),
    // Set with a temporary password; the backoffice stays closed until the person replaces it
    mustChangePassword: v.optional(v.boolean()),
    lastSeenAt: v.optional(v.number()),
  })
    .index("email", ["email"])
    // First-run probe (setup.ts) asks "is there an admin" on every page load
    .index("by_role", ["role"]),

  // Member quota profiles, keyed by email so the direção can register a
  // sócio before (or independently of) their portal account
  memberProfiles: defineTable({
    email: v.string(),
    memberNumber: v.optional(v.string()),
    quotaPaidUntil: v.optional(v.string()), // year, e.g. "2026"
    notes: v.optional(v.string()),
  }).index("by_email", ["email"]),

  // Events
  events: defineTable({
    title: v.string(),
    description: v.string(),
    date: v.string(), // ISO date
    location: v.string(),
    categoryId: v.string(), // Helper for easy filtering, though relational
    slug: v.string(),
    image: v.optional(v.union(v.id("_storage"), v.null())), // Storage ID
    externalImage: v.optional(v.string()), // Temporary: external URL fallback
    status: v.union(v.literal("published"), v.literal("draft")),
    isHighlight: v.optional(v.boolean()), // Featured status for Homepage
    isTournament: v.optional(v.boolean()),
    tournamentType: v.optional(v.string()), // free text; the admin form offers suggestions
    entryPrice: v.optional(v.number()),
    maxParticipants: v.optional(v.number()),
    currentParticipants: v.optional(v.number()),
    registrationOpen: v.optional(v.boolean()),
    // false = members with an account only; unset or true = anyone (rate-limited, pending until confirmed)
    allowGuestRegistration: v.optional(v.boolean()),
    // People per registration: unset or 1 = one person; 2+ = a team, and maxParticipants counts teams
    teamSize: v.optional(v.number()),
    // Wall-clock time at the venue, like `date`; unset = open until the event starts
    registrationDeadline: v.optional(v.string()),
    clubId: v.optional(v.id("clubs")),
    registrationFields: v.optional(v.array(v.object({
      id: v.string(),
      label: v.string(),
      type: v.string(),
      required: v.boolean(),
      placeholder: v.optional(v.string()),
    }))),
  })
    .index("by_date", ["date"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status", "date"])
    .index("by_category", ["categoryId"])
    .index("by_club", ["clubId", "date"]),

  // Sections of the association: petanca, sueca, futsal, theatre…
  clubs: defineTable({
    name: v.string(),
    slug: v.string(),
    modality: v.string(), // free text; matches a tournament preset when it can
    tagline: v.optional(v.string()),
    description: v.optional(v.string()), // sanitised HTML
    rules: v.optional(v.string()), // house rules, sanitised HTML
    schedule: v.optional(v.string()), // "Sábados, 15:00"
    venue: v.optional(v.string()),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    image: v.optional(v.union(v.id("_storage"), v.null())),
    externalImage: v.optional(v.string()),
    published: v.boolean(),
    order: v.number(),
    // Season ranking: points by final place (index 0 = 1st) and whether names are public
    rankingPoints: v.optional(v.array(v.number())),
    rankingParticipation: v.optional(v.number()),
    showRanking: v.optional(v.boolean()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_order", ["order"]),

  // Prize draws with numbered tickets
  raffles: defineTable({
    title: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    clubId: v.optional(v.id("clubs")),
    eventId: v.optional(v.id("events")),
    image: v.optional(v.union(v.id("_storage"), v.null())),
    externalImage: v.optional(v.string()),
    ticketPrice: v.number(), // 0 = free draw
    firstNumber: v.number(),
    ticketCount: v.number(),
    drawDate: v.optional(v.string()), // wall-clock time at the venue, like events.date
    prizes: v.array(v.object({
      id: v.string(),
      name: v.string(),
      winningNumber: v.optional(v.number()),
      drawnAt: v.optional(v.number()),
      poolSize: v.optional(v.number()), // how many numbers were in the draw
      // Results set aside by a second draw. Kept here because the activity log is erased after 90 days
      redraws: v.optional(v.array(v.object({ number: v.number(), reason: v.string(), at: v.number() }))),
    })),
    // Running totals, so the public page never reads thousands of tickets
    soldCount: v.optional(v.number()),
    paidCount: v.optional(v.number()),
    permitReference: v.optional(v.string()), // the authorisation the association got, when one is needed
    status: v.union(v.literal("draft"), v.literal("open"), v.literal("drawn"), v.literal("cancelled")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_event", ["eventId"])
    .index("by_status", ["status"]),

  raffleTickets: defineTable({
    raffleId: v.id("raffles"),
    number: v.number(),
    buyerName: v.string(),
    buyerPhone: v.optional(v.string()),
    seller: v.optional(v.string()),
    paid: v.boolean(),
    // What a winning ticket said before each change. Only added to, and only read in the raffles area
    history: v.optional(v.array(v.object({
      at: v.number(),
      by: v.string(),
      reason: v.string(),
      buyerName: v.string(),
      buyerPhone: v.optional(v.string()),
      seller: v.optional(v.string()),
      paid: v.boolean(),
    }))),
    createdAt: v.number(),
  })
    .index("by_raffle_number", ["raffleId", "number"])
    .index("by_raffle_paid", ["raffleId", "paid", "number"]),

  // Blog Posts
  posts: defineTable({
    title: v.string(),
    excerpt: v.string(),
    content: v.string(), // Rich text/HTML
    author: v.string(),
    authorRole: v.optional(v.string()), // e.g., "Presidente", "Diretor"
    authorAvatar: v.optional(v.string()), // URL or Storage ID
    date: v.string(),
    readTime: v.optional(v.string()), // e.g., "5 min"
    tags: v.optional(v.array(v.string())),
    categoryId: v.string(),
    slug: v.string(),
    coverImage: v.optional(v.union(v.id("_storage"), v.null())),
    externalImage: v.optional(v.string()),
    published: v.boolean(),
  })
    .index("by_date", ["date"])
    .index("by_slug", ["slug"])
    .index("by_category", ["categoryId", "date"])
    .index("by_published", ["published", "date"]),

  // Members (Team/Founders)
  members: defineTable({
    name: v.string(),
    role: v.string(),
    bio: v.optional(v.string()),
    photo: v.optional(v.union(v.id("_storage"), v.null())),
    externalPhoto: v.optional(v.string()),
    group: v.string(), // 'Direção', 'Assembleia Geral', 'Conselho Fiscal', 'founder'
    order: v.number(),
  })
    .index("by_group", ["group", "order"]),

  // Sponsors/Partners
  sponsors: defineTable({
    name: v.string(),
    tier: v.string(), // 'gold', 'silver', 'bronze'
    logo: v.optional(v.union(v.id("_storage"), v.null())),
    externalLogo: v.optional(v.string()),
    website: v.optional(v.string()),
    active: v.boolean(),
  })
    .index("by_tier", ["tier"])
    .index("by_active", ["active"]),

  // Categories (For events and blog)
  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    type: v.string(), // 'event', 'blog'
    color: v.optional(v.string()),
  })
    .index("by_slug", ["slug"])
    .index("by_name", ["name"]),

  // Event Registrations
  registrations: defineTable({
    eventId: v.id("events"),
    userId: v.optional(v.id("users")), // Optional if guest
    name: v.string(), // Main contact name
    email: v.string(), // Main contact email
    phone: v.optional(v.string()),
    customData: v.optional(v.record(v.string(), v.union(v.string(), v.number(), v.boolean()))), // Dynamic form fields for tournament registrations
    status: v.union(v.literal("pending"), v.literal("confirmed"), v.literal("cancelled")),
    timestamp: v.number(),
    // When the privacy notice was shown with the form (guest registrations)
    noticeAcceptedAt: v.optional(v.number()),
    // Team events: the team's name and the other players (the contact above is the first)
    teamName: v.optional(v.string()),
    teamMembers: v.optional(v.array(v.string())),
    // Entered by the board in the backoffice (a phone call, someone at the bar)
    addedByAdmin: v.optional(v.boolean()),
  })
    .index("by_event", ["eventId"])
    .index("by_event_email", ["eventId", "email"])
    .index("by_user", ["userId"])
    .index("by_status", ["status"])
    .index("by_timestamp", ["timestamp"])
    // Retention purge reads only rows without an account (userId unset)
    .index("by_user_timestamp", ["userId", "timestamp"]),

  // Documents
  documents: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    fileId: v.optional(v.id("_storage")),
    externalUrl: v.optional(v.string()),
    category: v.string(),
    date: v.optional(v.string()),
    size: v.optional(v.string()),
    uploadedAt: v.number(),
  })
    .index("by_category", ["category"]),

  // Notifications
  notifications: defineTable({
    title: v.string(),
    message: v.string(),
    type: v.union(v.literal("info"), v.literal("success"), v.literal("warning"), v.literal("urgent")),
    target: v.union(v.literal("all"), v.literal("admin"), v.literal("user")),
    read: v.boolean(),
    timestamp: v.number(),
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_target", ["target"]),

  // Notification Read Status (per-user tracking)
  notificationReads: defineTable({
    notificationId: v.id("notifications"),
    userId: v.id("users"),
    readAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_notification_user", ["notificationId", "userId"]),

  // Gallery Albums
  albums: defineTable({
    title: v.string(),
    date: v.string(),
    coverId: v.optional(v.union(v.id("_storage"), v.null())),
    externalCover: v.optional(v.string()),
    // Cover chosen among the album's own photos (takes precedence over
    // coverId/externalCover); cleared automatically if that photo is removed
    coverImageId: v.optional(v.id("galleryImages")),
    description: v.optional(v.string()),
    // Denormalized so the public list does not read every photo row; rows
    // written before it existed fall back to a count (albums.backfillPhotoCounts fills them)
    photoCount: v.optional(v.number()),
  })
    .index("by_date", ["date"]),

  // Gallery Images
  galleryImages: defineTable({
    albumId: v.id("albums"),
    storageId: v.optional(v.union(v.id("_storage"), v.null())),
    externalUrl: v.optional(v.string()),
    caption: v.optional(v.string()),
    // Display position inside the album; legacy rows without it fall back to uploadedAt
    order: v.optional(v.number()),
    uploadedAt: v.number(),
  })
    .index("by_album", ["albumId"]),

  // Activity Logs
  activityLogs: defineTable({
    action: v.string(),
    target: v.string(),
    description: v.string(),
    user: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_action", ["action"]),

  // Settings (Singleton-ish)
  // Outgoing email: one row, edited in Admin > Email. Secrets are write-only
  // (getAdmin returns has* flags); the deployment's env fills what is left empty
  emailSettings: defineTable({
    provider: v.union(v.literal("none"), v.literal("resend"), v.literal("brevo"), v.literal("postmark"), v.literal("graph"), v.literal("smtp")),
    fromName: v.optional(v.string()),
    fromAddress: v.optional(v.string()),
    replyTo: v.optional(v.string()),
    boardAddress: v.optional(v.string()),
    notifyParticipants: v.optional(v.boolean()),
    notifyBoard: v.optional(v.boolean()),
    resendApiKey: v.optional(v.string()),
    brevoApiKey: v.optional(v.string()),
    postmarkToken: v.optional(v.string()),
    // Microsoft 365: an Entra app with Mail.Send (application); sends as the sender's mailbox
    graphTenantId: v.optional(v.string()),
    graphClientId: v.optional(v.string()),
    graphClientSecret: v.optional(v.string()),
    smtpHost: v.optional(v.string()),
    smtpPort: v.optional(v.number()),
    smtpSecurity: v.optional(v.union(v.literal("ssl"), v.literal("starttls"))),
    smtpUser: v.optional(v.string()),
    smtpPassword: v.optional(v.string()),
    updatedAt: v.number(),
  }),

  // Every email queued, with what was sent and what happened. Purged after 90 days
  emailLogs: defineTable({
    kind: v.string(),
    to: v.string(),
    toName: v.optional(v.string()),
    subject: v.string(),
    html: v.string(),
    text: v.string(),
    replyTo: v.optional(v.string()),
    status: v.union(v.literal("queued"), v.literal("sending"), v.literal("sent"), v.literal("failed"), v.literal("skipped")),
    provider: v.optional(v.string()),
    attempts: v.number(),
    error: v.optional(v.string()),
    messageId: v.optional(v.string()),
    // The registration, message or request it is about, for the backoffice to link back
    relatedId: v.optional(v.string()),
    // The delivery run allowed to send; a stale scheduled retry carries an older one
    deliveryToken: v.optional(v.string()),
    // When the current attempt started, to take over a run that died mid-send
    sendingAt: v.optional(v.number()),
    createdAt: v.number(),
    sentAt: v.optional(v.number()),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_related", ["relatedId"]),

  settings: defineTable({
    siteName: v.string(),
    maintenanceMode: v.boolean(),
    contactEmail: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
    currentMandate: v.optional(v.string()), // e.g., "2024-2026"
    // Identity and editorial copy (white-label: every public string that names
    // the association or its locality comes from here, never from code)
    siteFullName: v.optional(v.string()),
    locality: v.optional(v.string()),
    region: v.optional(v.string()),
    foundedYear: v.optional(v.string()),
    heroTagline: v.optional(v.string()),
    heroSubtitle: v.optional(v.string()),
    heroImageUrl: v.optional(v.string()),
    // Per-instance brand: one colour (the scales are derived client-side), an
    // optional accent (absent = automatic) and three Google fonts
    brandColor: v.optional(v.string()),
    accentColor: v.optional(v.string()),
    fontHeading: v.optional(v.string()),
    fontBody: v.optional(v.string()),
    fontMono: v.optional(v.string()),
    // Public link to the instance brand guide / media kit (shown in the footer when set)
    brandGuideUrl: v.optional(v.string()),
    // Image engine for AI posters: Gemini direct or an OpenRouter image model (e.g. GPT Image)
    imageProvider: v.optional(v.union(v.literal("gemini"), v.literal("openrouter"))),
    openrouterImageModel: v.optional(v.string()),
    // Monthly AI spend the admin wants to stay under (USD); a warning, never a block
    aiMonthlyBudgetUsd: v.optional(v.number()),
    historyIntro: v.optional(v.string()),
    historyQuote: v.optional(v.string()),
    venueName: v.optional(v.string()),
    venueDescription: v.optional(v.string()),
    foundersNote: v.optional(v.string()),
    contentTone: v.optional(v.string()),
    defaultImageStyle: v.optional(v.string()),
    // AI Configuration (runtime-configurable via admin UI)
    enableChatbot: v.optional(v.boolean()),
    chatModel: v.optional(v.string()),
    chatModelFallback: v.optional(v.string()),
    imageModel: v.optional(v.string()),
    thinkingBudget: v.optional(v.number()),
    aiSystemPromptExtra: v.optional(v.string()), // Admin-customizable prompt addition
    aiAllowedTopics: v.optional(v.string()), // Comma-separated for simplicity
    aiForbiddenTopics: v.optional(v.string()), // Comma-separated
    aiGuardrailsEnabled: v.optional(v.boolean()),
    imageResolution: v.optional(v.string()), // "1k", "2k", "4k"
    // Contact & Location (runtime-configurable via admin UI)
    phone: v.optional(v.string()),
    openingHours: v.optional(v.string()),
    address: v.optional(v.string()),
    mapsUrl: v.optional(v.string()),
    latitude: v.optional(v.string()),
    longitude: v.optional(v.string()),
    // Quota payments: shown to members in the member area; all optional so
    // the UI degrades to a "contacta a direção" state when unconfigured
    quotaAmount: v.optional(v.string()), // free text, e.g. "12€ / ano"
    mbwayNumber: v.optional(v.string()),
    iban: v.optional(v.string()),
    multibancoEntity: v.optional(v.string()),
    multibancoReference: v.optional(v.string()),
    // About page content (mission paragraph + pillars grid)
    aboutMission: v.optional(v.string()),
    aboutPillars: v.optional(v.array(v.object({
      icon: v.string(), // Lucide icon name resolved client-side
      title: v.string(),
      description: v.string(),
    }))),
    // Social Media
    facebookPageId: v.optional(v.string()),
    instagramUrl: v.optional(v.string()),
    // Deprecated in 2.9.0: collected by nobody and read by nobody. Kept so
    // documents written before the removal stay valid; a stored value can be
    // cleared from the Convex dashboard. Drops in the next major.
    facebookAccessToken: v.optional(v.string()),
    showChatbotBubble: v.optional(v.boolean()),
    ttsModel: v.optional(v.string()),
    // AI provider selection: 'gemini' (default) | 'openrouter' | 'custom'
    // (any OpenAI-compatible endpoint, e.g. Ollama/LM Studio). Keys are
    // write-only: stripped from getPublic/getAdmin responses.
    aiProvider: v.optional(v.string()),
    // Assistant option picked in the backoffice (tiers in lib/aiDefaults.ts); unset or
    // "manual" = the model chosen by hand, as every instance before 2.26 has it
    chatQuality: v.optional(v.union(v.literal("fast"), v.literal("balanced"), v.literal("quality"), v.literal("manual"))),
    openrouterApiKey: v.optional(v.string()),
    openrouterModel: v.optional(v.string()),
    customApiUrl: v.optional(v.string()),
    customApiKey: v.optional(v.string()),
    customModel: v.optional(v.string()),
  }),

  // Homepage Action Areas
  actionAreas: defineTable({
    title: v.string(),
    subtitle: v.string(),
    description: v.string(),
    longDescription: v.string(),
    features: v.array(v.string()),
    image: v.optional(v.union(v.id("_storage"), v.null())),
    externalImage: v.optional(v.string()),
    iconName: v.string(), // Name of the Lucide icon
    order: v.number(),
  }).index("by_order", ["order"])
    .index("by_title", ["title"]),

  // History Page Timeline (editable milestones)
  milestones: defineTable({
    year: v.number(),
    title: v.string(),
    description: v.string(),
    image: v.optional(v.union(v.id("_storage"), v.null())),
    externalImage: v.optional(v.string()),
    order: v.number(),
  }).index("by_order", ["order"]),

  // Homepage / Site Stats
  stats: defineTable({
    label: v.string(),
    value: v.string(),
    order: v.number(),
  }).index("by_order", ["order"])
    .index("by_label", ["label"]),

  // Sponsor Tiers
  sponsorTiers: defineTable({
    name: v.string(), // gold, silver, bronze
    price: v.string(),
    benefits: v.array(v.string()),
    order: v.number(),
    color: v.optional(v.string()), // Gradient class for styling
    textColor: v.optional(v.string()), // Text color class
  }).index("by_order", ["order"])
    .index("by_name", ["name"]),

  // Contact Form Submissions
  contactSubmissions: defineTable({
    name: v.string(),
    email: v.string(),
    subject: v.string(),
    message: v.string(),
    timestamp: v.number(),
    status: v.union(v.literal("pending"), v.literal("replied"), v.literal("archived")),
  }).index("by_timestamp", ["timestamp"]),

  // Sponsorship/Partnership Requests
  sponsorshipRequests: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    tier: v.string(),
    timestamp: v.number(),
    status: v.union(v.literal("pending"), v.literal("contacted"), v.literal("confirmed"), v.literal("rejected")),
  }).index("by_timestamp", ["timestamp"]),

  // Rate Limits (for AI action throttling)
  rateLimits: defineTable({
    key: v.string(),
    tokens: v.number(),
    lastRefill: v.number(),
  }).index("by_key", ["key"]).index("by_lastRefill", ["lastRefill"]),

  // AI Usage Logs (analytics tracking)
  aiUsageLogs: defineTable({
    userId: v.string(),
    action: v.string(), // "chat", "tts", "generateImage", "enhanceText", "geoQuery"
    model: v.string(),
    classification: v.optional(v.string()), // "ASSOCIACAO", "LOCAL", "GERAL", "FORA_DE_TEMA", "INJECTION"
    latencyMs: v.number(),
    success: v.boolean(),
    errorMessage: v.optional(v.string()),
    // USD: OpenRouter's reported price or an estimate from Gemini token counts; absent on rows before 2.17
    costUsd: v.optional(v.number()),
    // Admin-facing feature name ("Cartaz", "Assistente"...); absent rows fall back to the action
    feature: v.optional(v.string()),
    timestamp: v.number(),
  }).index("by_timestamp", ["timestamp"]).index("by_action", ["action"]).index("by_user", ["userId"]),

  // Files uploaded from the admin MediaStudio, counted by the records that use their URL
  // (convex/lib/uploads.ts)
  uploads: defineTable({
    storageId: v.id("_storage"),
    url: v.string(),
    refs: v.number(),
    createdAt: v.number(),
  })
    .index("by_url", ["url"])
    .index("by_refs_created", ["refs", "createdAt"]),

  // Tournament run on top of an event: rules, teams and matches (convex/tournaments*.ts)
  tournaments: defineTable({
    eventId: v.id("events"),
    preset: v.string(),
    // "rounds": a fixed number of rounds for everyone, then the best go to the knockout
    format: v.union(v.literal("league"), v.literal("groups"), v.literal("knockout"), v.literal("rounds")),
    legs: v.number(), // 1 = single round robin, 2 = home and away
    teamSize: v.number(),
    scoreLabel: v.string(),
    gamesPerMatch: v.optional(v.number()), // Sueca: games per match; the fixed total is games x 120
    scoring: v.object({
      fixedTotal: v.optional(v.number()),
      rankBy: v.union(v.literal("scored"), v.literal("points")),
      winPoints: v.number(),
      drawPoints: v.number(),
      lossPoints: v.number(),
      allowDraws: v.boolean(),
      // First to this many points wins (petanca: 13); the knockout may use another (11)
      targetScore: v.optional(v.number()),
      targetScoreKnockout: v.optional(v.number()),
      targetScoreBarrage: v.optional(v.number()), // the decider of a pool
      // Tie-breaks in order (lib/tournament/rules.ts); unset = the order of each rankBy
      tieBreaks: v.optional(v.array(v.string())),
    }),
    roundCount: v.optional(v.number()), // format "rounds": how many
    pairing: v.optional(v.union(v.literal("random"), v.literal("swiss"))),
    qualifiers: v.optional(v.number()), // format "rounds": how many go to the knockout; 0 = the table decides
    groupMode: v.optional(v.union(v.literal("all"), v.literal("barrage"))), // barrage: pools of 4, winners/losers/decider
    redraw: v.optional(v.boolean()), // new draw at every knockout round instead of a fixed bracket
    consolation: v.optional(v.boolean()), // second bracket for those out early
    complementary: v.optional(v.boolean()), // third one, for the early losers of the consolation
    sideThirdPlace: v.optional(v.boolean()), // those two have a 3rd place match too
    timeLimitMinutes: v.optional(v.number()),
    freeTables: v.optional(v.boolean()), // courts are handed out as they become free
    groupCount: v.optional(v.number()),
    qualifiersPerGroup: v.optional(v.number()),
    thirdPlace: v.boolean(),
    tables: v.optional(v.number()), // tables, courts or pitches at the venue
    feePerPlayer: v.optional(v.number()),
    status: v.union(v.literal("setup"), v.literal("running"), v.literal("finished")),
    publicResults: v.boolean(),
    showPlayers: v.boolean(),
    notes: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_event", ["eventId"]),

  tournamentTeams: defineTable({
    tournamentId: v.id("tournaments"),
    code: v.string(), // A, B, ... printed on the round sheets
    name: v.string(),
    players: v.array(v.string()),
    registrationId: v.optional(v.id("registrations")),
    phone: v.optional(v.string()),
    club: v.optional(v.string()), // the club a visiting team represents
    paid: v.boolean(),
    // Partners drawn on the day: what each one brought, to take the draw back or correct one name
    melee: v.optional(v.array(v.object({
      player: v.string(),
      registrationId: v.optional(v.id("registrations")),
      phone: v.optional(v.string()),
      club: v.optional(v.string()),
      paid: v.boolean(),
      since: v.optional(v.number()),
    }))),
    seed: v.optional(v.number()),
    group: v.optional(v.string()),
    withdrawn: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_tournament", ["tournamentId"])
    .index("by_registration", ["registrationId"]),

  tournamentMatches: defineTable({
    tournamentId: v.id("tournaments"),
    stage: v.union(v.literal("league"), v.literal("group"), v.literal("knockout"), v.literal("consolation"), v.literal("complementary")),
    round: v.number(),
    group: v.optional(v.string()),
    slot: v.number(), // order inside the round; knockout: bracket position
    table: v.optional(v.number()),
    teamA: v.optional(v.id("tournamentTeams")),
    teamB: v.optional(v.id("tournamentTeams")),
    scoreA: v.optional(v.number()),
    scoreB: v.optional(v.number()),
    winner: v.optional(v.id("tournamentTeams")), // set for knockout; a level match names who goes through
    status: v.union(v.literal("scheduled"), v.literal("played"), v.literal("postponed"), v.literal("void"), v.literal("bye")),
    thirdPlace: v.optional(v.boolean()),
    startedAt: v.optional(v.number()), // called to a court; drives the clock and the call on the venue screen
    skipped: v.optional(v.boolean()), // void by the board ("Não se joga"), not by a withdrawal
    updatedAt: v.number(),
  }).index("by_tournament", ["tournamentId", "stage", "round"]),

  // Newest platform release seen on GitHub (convex/platform.ts), one row, refreshed by a cron
  platformRelease: defineTable({
    version: v.string(),
    url: v.string(),
    checkedAt: v.number(),
  }),
});
