/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as actionAreas from "../actionAreas.js";
import type * as activityLogs from "../activityLogs.js";
import type * as ai from "../ai.js";
import type * as aiLogs from "../aiLogs.js";
import type * as aiMedia from "../aiMedia.js";
import type * as aiProviderTools from "../aiProviderTools.js";
import type * as aiStream from "../aiStream.js";
import type * as aiStudio from "../aiStudio.js";
import type * as aiStudioInfo from "../aiStudioInfo.js";
import type * as aiText from "../aiText.js";
import type * as albums from "../albums.js";
import type * as auth from "../auth.js";
import type * as categories from "../categories.js";
import type * as clubs from "../clubs.js";
import type * as contact from "../contact.js";
import type * as crons from "../crons.js";
import type * as documents from "../documents.js";
import type * as email from "../email.js";
import type * as emailChecks from "../emailChecks.js";
import type * as emailDelivery from "../emailDelivery.js";
import type * as events from "../events.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as lib_accessRules from "../lib/accessRules.js";
import type * as lib_accessStore from "../lib/accessStore.js";
import type * as lib_actionAuth from "../lib/actionAuth.js";
import type * as lib_aiChat_accumulator from "../lib/aiChat/accumulator.js";
import type * as lib_aiChat_data from "../lib/aiChat/data.js";
import type * as lib_aiChat_dates from "../lib/aiChat/dates.js";
import type * as lib_aiChat_diagnose from "../lib/aiChat/diagnose.js";
import type * as lib_aiChat_errors from "../lib/aiChat/errors.js";
import type * as lib_aiChat_followUps from "../lib/aiChat/followUps.js";
import type * as lib_aiChat_help from "../lib/aiChat/help.js";
import type * as lib_aiChat_hours from "../lib/aiChat/hours.js";
import type * as lib_aiChat_loop from "../lib/aiChat/loop.js";
import type * as lib_aiChat_models from "../lib/aiChat/models.js";
import type * as lib_aiChat_prompt from "../lib/aiChat/prompt.js";
import type * as lib_aiChat_request from "../lib/aiChat/request.js";
import type * as lib_aiChat_route from "../lib/aiChat/route.js";
import type * as lib_aiChat_run from "../lib/aiChat/run.js";
import type * as lib_aiChat_search from "../lib/aiChat/search.js";
import type * as lib_aiChat_shape from "../lib/aiChat/shape.js";
import type * as lib_aiChat_sse from "../lib/aiChat/sse.js";
import type * as lib_aiChat_tools from "../lib/aiChat/tools.js";
import type * as lib_aiChat_tournament from "../lib/aiChat/tournament.js";
import type * as lib_aiChat_types from "../lib/aiChat/types.js";
import type * as lib_aiCost from "../lib/aiCost.js";
import type * as lib_aiDefaults from "../lib/aiDefaults.js";
import type * as lib_aiGuards from "../lib/aiGuards.js";
import type * as lib_aiImage from "../lib/aiImage.js";
import type * as lib_aiProvider from "../lib/aiProvider.js";
import type * as lib_aiShared from "../lib/aiShared.js";
import type * as lib_aiStudioDates from "../lib/aiStudioDates.js";
import type * as lib_aiStudioDraft from "../lib/aiStudioDraft.js";
import type * as lib_aiStudioPrompts from "../lib/aiStudioPrompts.js";
import type * as lib_aiStudioText from "../lib/aiStudioText.js";
import type * as lib_aiUsageStats from "../lib/aiUsageStats.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_cascade from "../lib/cascade.js";
import type * as lib_cleanupTestUsers from "../lib/cleanupTestUsers.js";
import type * as lib_clubs_input from "../lib/clubs/input.js";
import type * as lib_clubs_ranking from "../lib/clubs/ranking.js";
import type * as lib_clubs_season from "../lib/clubs/season.js";
import type * as lib_clubs_similarNames from "../lib/clubs/similarNames.js";
import type * as lib_clubs_store from "../lib/clubs/store.js";
import type * as lib_customEndpoint from "../lib/customEndpoint.js";
import type * as lib_email_eventFormat from "../lib/email/eventFormat.js";
import type * as lib_email_kinds from "../lib/email/kinds.js";
import type * as lib_email_layout from "../lib/email/layout.js";
import type * as lib_email_notify from "../lib/email/notify.js";
import type * as lib_email_providers from "../lib/email/providers.js";
import type * as lib_email_queue from "../lib/email/queue.js";
import type * as lib_email_templates from "../lib/email/templates.js";
import type * as lib_fileUse from "../lib/fileUse.js";
import type * as lib_keyHash from "../lib/keyHash.js";
import type * as lib_openRouterRequest from "../lib/openRouterRequest.js";
import type * as lib_permissions from "../lib/permissions.js";
import type * as lib_raffles_amend from "../lib/raffles/amend.js";
import type * as lib_raffles_draw from "../lib/raffles/draw.js";
import type * as lib_raffles_numbers from "../lib/raffles/numbers.js";
import type * as lib_raffles_rules from "../lib/raffles/rules.js";
import type * as lib_raffles_store from "../lib/raffles/store.js";
import type * as lib_raffles_totals from "../lib/raffles/totals.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_referenceUrl from "../lib/referenceUrl.js";
import type * as lib_registrationRules from "../lib/registrationRules.js";
import type * as lib_semver from "../lib/semver.js";
import type * as lib_shareHtml from "../lib/shareHtml.js";
import type * as lib_shareTarget from "../lib/shareTarget.js";
import type * as lib_text from "../lib/text.js";
import type * as lib_time from "../lib/time.js";
import type * as lib_tokenBucket from "../lib/tokenBucket.js";
import type * as lib_tournament_barrage from "../lib/tournament/barrage.js";
import type * as lib_tournament_bracket from "../lib/tournament/bracket.js";
import type * as lib_tournament_consolation from "../lib/tournament/consolation.js";
import type * as lib_tournament_constants from "../lib/tournament/constants.js";
import type * as lib_tournament_courts from "../lib/tournament/courts.js";
import type * as lib_tournament_draw from "../lib/tournament/draw.js";
import type * as lib_tournament_engine from "../lib/tournament/engine.js";
import type * as lib_tournament_estimate from "../lib/tournament/estimate.js";
import type * as lib_tournament_matching from "../lib/tournament/matching.js";
import type * as lib_tournament_melee from "../lib/tournament/melee.js";
import type * as lib_tournament_model from "../lib/tournament/model.js";
import type * as lib_tournament_pairing from "../lib/tournament/pairing.js";
import type * as lib_tournament_phase from "../lib/tournament/phase.js";
import type * as lib_tournament_placings from "../lib/tournament/placings.js";
import type * as lib_tournament_presets from "../lib/tournament/presets.js";
import type * as lib_tournament_qualify from "../lib/tournament/qualify.js";
import type * as lib_tournament_rules from "../lib/tournament/rules.js";
import type * as lib_tournament_schedule from "../lib/tournament/schedule.js";
import type * as lib_tournament_settings from "../lib/tournament/settings.js";
import type * as lib_tournament_standings from "../lib/tournament/standings.js";
import type * as lib_tournament_store from "../lib/tournament/store.js";
import type * as lib_tournament_tables from "../lib/tournament/tables.js";
import type * as lib_tournament_teamNames from "../lib/tournament/teamNames.js";
import type * as lib_tournament_tieBreaks from "../lib/tournament/tieBreaks.js";
import type * as lib_tournament_withdrawal from "../lib/tournament/withdrawal.js";
import type * as lib_uploads from "../lib/uploads.js";
import type * as lib_validation from "../lib/validation.js";
import type * as maintenance from "../maintenance.js";
import type * as memberProfiles from "../memberProfiles.js";
import type * as members from "../members.js";
import type * as milestones from "../milestones.js";
import type * as mockData from "../mockData.js";
import type * as notifications from "../notifications.js";
import type * as platform from "../platform.js";
import type * as posts from "../posts.js";
import type * as raffleDraws from "../raffleDraws.js";
import type * as raffleTickets from "../raffleTickets.js";
import type * as raffles from "../raffles.js";
import type * as registrationEdits from "../registrationEdits.js";
import type * as registrations from "../registrations.js";
import type * as seed from "../seed.js";
import type * as seedHelpers from "../seedHelpers.js";
import type * as settings from "../settings.js";
import type * as setup from "../setup.js";
import type * as share from "../share.js";
import type * as sponsorTiers from "../sponsorTiers.js";
import type * as sponsors from "../sponsors.js";
import type * as sponsorshipRequests from "../sponsorshipRequests.js";
import type * as stats from "../stats.js";
import type * as tournamentCourts from "../tournamentCourts.js";
import type * as tournamentMatches from "../tournamentMatches.js";
import type * as tournamentMelee from "../tournamentMelee.js";
import type * as tournamentPublic from "../tournamentPublic.js";
import type * as tournamentTeams from "../tournamentTeams.js";
import type * as tournaments from "../tournaments.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  actionAreas: typeof actionAreas;
  activityLogs: typeof activityLogs;
  ai: typeof ai;
  aiLogs: typeof aiLogs;
  aiMedia: typeof aiMedia;
  aiProviderTools: typeof aiProviderTools;
  aiStream: typeof aiStream;
  aiStudio: typeof aiStudio;
  aiStudioInfo: typeof aiStudioInfo;
  aiText: typeof aiText;
  albums: typeof albums;
  auth: typeof auth;
  categories: typeof categories;
  clubs: typeof clubs;
  contact: typeof contact;
  crons: typeof crons;
  documents: typeof documents;
  email: typeof email;
  emailChecks: typeof emailChecks;
  emailDelivery: typeof emailDelivery;
  events: typeof events;
  files: typeof files;
  http: typeof http;
  "lib/accessRules": typeof lib_accessRules;
  "lib/accessStore": typeof lib_accessStore;
  "lib/actionAuth": typeof lib_actionAuth;
  "lib/aiChat/accumulator": typeof lib_aiChat_accumulator;
  "lib/aiChat/data": typeof lib_aiChat_data;
  "lib/aiChat/dates": typeof lib_aiChat_dates;
  "lib/aiChat/diagnose": typeof lib_aiChat_diagnose;
  "lib/aiChat/errors": typeof lib_aiChat_errors;
  "lib/aiChat/followUps": typeof lib_aiChat_followUps;
  "lib/aiChat/help": typeof lib_aiChat_help;
  "lib/aiChat/hours": typeof lib_aiChat_hours;
  "lib/aiChat/loop": typeof lib_aiChat_loop;
  "lib/aiChat/models": typeof lib_aiChat_models;
  "lib/aiChat/prompt": typeof lib_aiChat_prompt;
  "lib/aiChat/request": typeof lib_aiChat_request;
  "lib/aiChat/route": typeof lib_aiChat_route;
  "lib/aiChat/run": typeof lib_aiChat_run;
  "lib/aiChat/search": typeof lib_aiChat_search;
  "lib/aiChat/shape": typeof lib_aiChat_shape;
  "lib/aiChat/sse": typeof lib_aiChat_sse;
  "lib/aiChat/tools": typeof lib_aiChat_tools;
  "lib/aiChat/tournament": typeof lib_aiChat_tournament;
  "lib/aiChat/types": typeof lib_aiChat_types;
  "lib/aiCost": typeof lib_aiCost;
  "lib/aiDefaults": typeof lib_aiDefaults;
  "lib/aiGuards": typeof lib_aiGuards;
  "lib/aiImage": typeof lib_aiImage;
  "lib/aiProvider": typeof lib_aiProvider;
  "lib/aiShared": typeof lib_aiShared;
  "lib/aiStudioDates": typeof lib_aiStudioDates;
  "lib/aiStudioDraft": typeof lib_aiStudioDraft;
  "lib/aiStudioPrompts": typeof lib_aiStudioPrompts;
  "lib/aiStudioText": typeof lib_aiStudioText;
  "lib/aiUsageStats": typeof lib_aiUsageStats;
  "lib/auth": typeof lib_auth;
  "lib/cascade": typeof lib_cascade;
  "lib/cleanupTestUsers": typeof lib_cleanupTestUsers;
  "lib/clubs/input": typeof lib_clubs_input;
  "lib/clubs/ranking": typeof lib_clubs_ranking;
  "lib/clubs/season": typeof lib_clubs_season;
  "lib/clubs/similarNames": typeof lib_clubs_similarNames;
  "lib/clubs/store": typeof lib_clubs_store;
  "lib/customEndpoint": typeof lib_customEndpoint;
  "lib/email/eventFormat": typeof lib_email_eventFormat;
  "lib/email/kinds": typeof lib_email_kinds;
  "lib/email/layout": typeof lib_email_layout;
  "lib/email/notify": typeof lib_email_notify;
  "lib/email/providers": typeof lib_email_providers;
  "lib/email/queue": typeof lib_email_queue;
  "lib/email/templates": typeof lib_email_templates;
  "lib/fileUse": typeof lib_fileUse;
  "lib/keyHash": typeof lib_keyHash;
  "lib/openRouterRequest": typeof lib_openRouterRequest;
  "lib/permissions": typeof lib_permissions;
  "lib/raffles/amend": typeof lib_raffles_amend;
  "lib/raffles/draw": typeof lib_raffles_draw;
  "lib/raffles/numbers": typeof lib_raffles_numbers;
  "lib/raffles/rules": typeof lib_raffles_rules;
  "lib/raffles/store": typeof lib_raffles_store;
  "lib/raffles/totals": typeof lib_raffles_totals;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/referenceUrl": typeof lib_referenceUrl;
  "lib/registrationRules": typeof lib_registrationRules;
  "lib/semver": typeof lib_semver;
  "lib/shareHtml": typeof lib_shareHtml;
  "lib/shareTarget": typeof lib_shareTarget;
  "lib/text": typeof lib_text;
  "lib/time": typeof lib_time;
  "lib/tokenBucket": typeof lib_tokenBucket;
  "lib/tournament/barrage": typeof lib_tournament_barrage;
  "lib/tournament/bracket": typeof lib_tournament_bracket;
  "lib/tournament/consolation": typeof lib_tournament_consolation;
  "lib/tournament/constants": typeof lib_tournament_constants;
  "lib/tournament/courts": typeof lib_tournament_courts;
  "lib/tournament/draw": typeof lib_tournament_draw;
  "lib/tournament/engine": typeof lib_tournament_engine;
  "lib/tournament/estimate": typeof lib_tournament_estimate;
  "lib/tournament/matching": typeof lib_tournament_matching;
  "lib/tournament/melee": typeof lib_tournament_melee;
  "lib/tournament/model": typeof lib_tournament_model;
  "lib/tournament/pairing": typeof lib_tournament_pairing;
  "lib/tournament/phase": typeof lib_tournament_phase;
  "lib/tournament/placings": typeof lib_tournament_placings;
  "lib/tournament/presets": typeof lib_tournament_presets;
  "lib/tournament/qualify": typeof lib_tournament_qualify;
  "lib/tournament/rules": typeof lib_tournament_rules;
  "lib/tournament/schedule": typeof lib_tournament_schedule;
  "lib/tournament/settings": typeof lib_tournament_settings;
  "lib/tournament/standings": typeof lib_tournament_standings;
  "lib/tournament/store": typeof lib_tournament_store;
  "lib/tournament/tables": typeof lib_tournament_tables;
  "lib/tournament/teamNames": typeof lib_tournament_teamNames;
  "lib/tournament/tieBreaks": typeof lib_tournament_tieBreaks;
  "lib/tournament/withdrawal": typeof lib_tournament_withdrawal;
  "lib/uploads": typeof lib_uploads;
  "lib/validation": typeof lib_validation;
  maintenance: typeof maintenance;
  memberProfiles: typeof memberProfiles;
  members: typeof members;
  milestones: typeof milestones;
  mockData: typeof mockData;
  notifications: typeof notifications;
  platform: typeof platform;
  posts: typeof posts;
  raffleDraws: typeof raffleDraws;
  raffleTickets: typeof raffleTickets;
  raffles: typeof raffles;
  registrationEdits: typeof registrationEdits;
  registrations: typeof registrations;
  seed: typeof seed;
  seedHelpers: typeof seedHelpers;
  settings: typeof settings;
  setup: typeof setup;
  share: typeof share;
  sponsorTiers: typeof sponsorTiers;
  sponsors: typeof sponsors;
  sponsorshipRequests: typeof sponsorshipRequests;
  stats: typeof stats;
  tournamentCourts: typeof tournamentCourts;
  tournamentMatches: typeof tournamentMatches;
  tournamentMelee: typeof tournamentMelee;
  tournamentPublic: typeof tournamentPublic;
  tournamentTeams: typeof tournamentTeams;
  tournaments: typeof tournaments;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
