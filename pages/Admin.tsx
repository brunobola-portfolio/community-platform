
/**
 * Admin OS (Backoffice) -- Thin orchestrator
 *
 * Delegates rendering to specialized sub-components under pages/admin/.
 * Owns top-level state (activeTab, modal, formData) and routes to the correct tab.
 */

import React, { useState, useMemo, useEffect, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { Menu, PenTool, Calendar, Bell } from 'lucide-react';
import { useAction, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";

import type { Tab, ToastState, AIStats, AdminFormData, AdminRecord, GenerateImageOptions } from './admin/types';
import type { ActionResult, Registration } from '../types';
import { canOpenTab, TAB_NAMES, TAB_DESCRIPTIONS, NEW_LABELS, formatDateForInput, getGreeting } from './admin/constants';
import { describeActionError } from './admin/errors';
import { Toast } from './admin/components/Toast';
import { AdminSidebar } from './admin/components/AdminSidebar';
import { AdminPageHeader } from './admin/components/AdminPageHeader';
import { DeleteConfirmDialog } from './admin/components/DeleteConfirmDialog';
import type { DeleteConfirmState } from './admin/components/DeleteConfirmDialog';
import { RegistrationModal } from './admin/components/RegistrationModal';
import { RegistrationsTab } from './admin/tabs/RegistrationsTab';
import { ClubsTab } from './admin/clubs/ClubsTab';
import { RafflesTab } from './admin/raffles/RafflesTab';
import { PromoProvider } from './admin/promo/PromoProvider';
import { TournamentsTab } from './admin/tournaments/TournamentsTab';
import { AdminDashboard } from './admin/AdminDashboard';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { AdminAITab } from './admin/AdminAITab';
import { AdminEmailTab } from './admin/email/AdminEmailTab';
import { AdminLeadsTab } from './admin/AdminLeadsTab';
import { AdminMemberQuotasTab } from './admin/AdminMemberQuotasTab';
import { AdminAccessTab } from './admin/AdminAccessTab';
import { AdminFormModal } from './admin/AdminFormModal';
import { HomepageTab } from './admin/tabs/HomepageTab';
import { EventsTab } from './admin/tabs/EventsTab';
import { NewsTab } from './admin/tabs/NewsTab';
import { MembersTab } from './admin/tabs/MembersTab';
import { SponsorsTab } from './admin/tabs/SponsorsTab';
import { CategoriesTab } from './admin/tabs/CategoriesTab';
import { TiersTab } from './admin/tabs/TiersTab';
import { DocumentsTab } from './admin/tabs/DocumentsTab';
import { NotificationsTab } from './admin/tabs/NotificationsTab';
import { MilestonesTab } from './admin/tabs/MilestonesTab';
import { AdminGalleryManager } from './admin/gallery/AdminGalleryManager';
import { AdminHelpTab } from './admin/help/AdminHelpTab';
import { useHelpParam } from './admin/help/useHelpParam';
import { AI_DRAFT_FLAG } from './admin/studio/draftToForm';
import { formatUsd } from '../convex/lib/aiCost';

const AIStudioModal = lazy(() => import('./admin/studio/AIStudioModal').then(m => ({ default: m.AIStudioModal })));

/**
 * The wrappers return either an ActionResult (`error`) or the category shape
 * (`message`); this reads the failure text from both without narrowing games.
 */
const failureText = (result: unknown): string | undefined => {
    if (!result || typeof result !== 'object') return undefined;
    const r = result as { error?: unknown; message?: unknown };
    if (typeof r.error === 'string') return r.error;
    if (typeof r.message === 'string') return r.message;
    return undefined;
};

/** Derived media URLs the queries attach to records for display (`url` is a document's resolved link). */
const MEDIA_KEYS = ['imageUrl', 'coverUrl', 'logoUrl', 'photoUrl', 'url'] as const;
const pickMedia = (item: AdminRecord): Record<string, unknown> =>
    Object.fromEntries(MEDIA_KEYS.filter(k => k in item).map(k => [k, item[k]]));

/** Raw storage references: a copy must not share them, or replacing one image deletes the other's file. */
const STORAGE_KEYS = ['image', 'coverImage', 'photo', 'logo', 'coverId', 'coverImageId', 'fileId'] as const;

/** The image field each entity form edits; AI output must not leak into another entity's alias. */
const IMAGE_KEY_BY_ENTITY: Record<string, string> = {
    event: 'imageUrl', post: 'coverUrl', member: 'photoUrl', sponsor: 'logoUrl',
    milestone: 'imageUrl', actionArea: 'imageUrl', album: 'coverUrl',
};

/** The long text each entity form edits, which "Melhorar com IA" reads and rewrites. */
const TEXT_KEY_BY_ENTITY: Record<string, string> = {
    event: 'description', post: 'content', notification: 'message', actionArea: 'longDescription',
    milestone: 'description', album: 'description', member: 'bio',
};

/** A numeric order the admin may leave empty or set to 0; parseInt of '' is NaN. */
const toOrder = (value: unknown, fallback: number): number => {
    const n = Number(value);
    return value === '' || value === undefined || value === null || !Number.isFinite(n) ? fallback : n;
};

/** Entity type created by the primary action of each list tab. */
const NEW_ENTITY_BY_TAB: Partial<Record<Tab, string>> = {
    news: 'post', events: 'event', members: 'member', gallery: 'album', notifications: 'notification',
    sponsors: 'sponsor', categories: 'category', tiers: 'tier', documents: 'document',
    homepage: 'actionArea', historia: 'milestone',
};

const MOBILE_SHORTCUTS: { label: string; icon: typeof PenTool; tab: Tab; type: string }[] = [
    { label: 'Notícia', icon: PenTool, tab: 'news', type: 'post' },
    { label: 'Evento', icon: Calendar, tab: 'events', type: 'event' },
    { label: 'Aviso', icon: Bell, tab: 'notifications', type: 'notification' },
];

export const AdminPage: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
    const {
        adminEvents: events, adminPosts: posts, members, categories, settings, activityLogs, registrations, adminSponsors: sponsors, sponsorTiers,
        documents, notifications, albums, actionAreas, stats, isLoading,
        addEvent, updateEvent, deleteEvent,
        addPost, updatePost, deletePost,
        addMember, updateMember, deleteMember,
        addCategory, updateCategory, deleteCategory,
        addSponsor, updateSponsor, deleteSponsor,
        updateSettings, updateRegistrationStatus, bulkUpdateRegistrationStatus, removeRegistration,
        addDocument, deleteDocument, updateDocument,
        sendNotification, deleteNotification, updateNotification,
        createAlbum, deleteAlbum, updateAlbum,
        addActionArea, updateActionArea, deleteActionArea,
        upsertStat, deleteStat,
        milestones, addMilestone, updateMilestone, deleteMilestone,
        upsertSponsorTier, deleteSponsorTier
    } = useData();

    const generateImageAction = useAction(api.aiMedia.generateImage);
    const enhanceTextAction = useAction(api.aiText.enhanceText);
    const me = useQuery(api.users.me);
    const areas: readonly string[] = me?.areas ?? [];
    const aiStats = useQuery(api.aiLogs.getStats, areas.includes('ai') ? { days: 7 } : 'skip') as AIStats | undefined;

    // ── State ────────────────────────────────────────────────────────────────
    const helpParam = useHelpParam();
    const [selectedTab, setActiveTab] = useState<Tab>(() => (helpParam.isOpen ? 'help' : 'dashboard'));
    // Access can change while the page is open: a tab outside it gives way to Início
    const activeTab: Tab = canOpenTab(selectedTab, areas) ? selectedTab : 'dashboard';
    const [showModal, setShowModal] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTierId, setEditingTierId] = useState<string | null>(null);
    const [formData, setFormData] = useState<AdminFormData>({});
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);
    const [isEnhancingText, setIsEnhancingText] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isSavingSettings, setIsSavingSettings] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [settingsForm, setSettingsForm] = useState(settings);
    const [toast, setToast] = useState<ToastState | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
    const [tempPhotoUrl, setTempPhotoUrl] = useState('');
    const [viewRegistration, setViewRegistration] = useState<Registration | null>(null);
    // Set when Eventos sends the board to one event's registrations
    const [registrationsEventId, setRegistrationsEventId] = useState<string | undefined>();
    const [tournamentEventId, setTournamentEventId] = useState<string | undefined>();
    const [studioKind, setStudioKind] = useState<'event' | 'post' | null>(null);

    useEffect(() => { setSettingsForm(settings); }, [settings]);

    const dashboardStats = useMemo(() => {
        const confirmedRegistrations = registrations.filter(r => r.status === 'confirmed').length;
        const pendingRegistrations = registrations.filter(r => r.status === 'pending');
        const publishedPosts = posts.filter(p => p.published !== false).length;
        return { confirmedRegistrations, pendingRegistrations, publishedPosts, draftPosts: posts.length - publishedPosts };
    }, [posts, registrations]);

    const notify = (message: string, type: ToastState['type'] = 'success') => setToast({ message, type });

    // ── AI Handlers ──────────────────────────────────────────────────────────
    const handleGenerateImage = async (customPrompt?: string, options?: GenerateImageOptions) => {
        setIsGeneratingImage(true);
        const prompt = customPrompt || String(formData.title ?? '') || "Community event";
        try {
            const result = await generateImageAction({ prompt, style: settings.defaultImageStyle, model: options?.model, resolution: options?.resolution, referenceUrl: options?.referenceUrl, engine: options?.engine });
            // A failed generation answers with a stock photo; saving it as "generated" would mislead
            if (!result.isGenerated || !result.imageUrl) {
                notify('Não foi possível gerar a imagem. Tente outro pedido ou carregue uma imagem sua.', 'error');
                return;
            }
            const key = IMAGE_KEY_BY_ENTITY[showModal ?? ''] ?? 'imageUrl';
            setFormData(prev => ({ ...prev, [key]: result.imageUrl }));
            notify(result.costUsd === undefined ? 'Imagem gerada.' : `Imagem gerada. Custou ${formatUsd(result.costUsd)}.`);
        } catch (e: unknown) {
            console.error("Image generation error:", e);
            notify('Não foi possível gerar a imagem. Tente outro pedido ou carregue uma imagem sua.', 'error');
        } finally { setIsGeneratingImage(false); }
    };

    const handleEnhanceText = async () => {
        const textKey = TEXT_KEY_BY_ENTITY[showModal ?? ''] ?? 'description';
        const currentText = String(formData[textKey] ?? '');
        if (!currentText) {
            notify('Escreva algum texto antes de pedir ajuda à IA.', 'info');
            return;
        }
        setIsEnhancingText(true);
        try {
            const result = await enhanceTextAction({ text: currentText, tone: settings.contentTone });
            if (result.enhancedText) setFormData(prev => ({ ...prev, [textKey]: result.enhancedText }));
        } catch (e: unknown) {
            console.error("AI Enhancement error:", e);
            notify('O assistente de texto está indisponível de momento.', 'error');
        } finally { setIsEnhancingText(false); }
    };

    const setRegistrationStatus = async (id: string, status: 'confirmed' | 'cancelled') => {
        const result = await updateRegistrationStatus(id, status);
        if (!result.success) {
            notify(describeActionError(failureText(result), 'Não foi possível atualizar a inscrição.'), 'error');
            return;
        }
        setViewRegistration(null);
        notify(status === 'confirmed' ? 'Inscrição confirmada.' : 'Inscrição cancelada.', status === 'confirmed' ? 'success' : 'info');
    };

    // ── Modal Helpers ────────────────────────────────────────────────────────
    const openEditModal = (type: string, item: AdminRecord) => {
        setEditingId(item.id);
        setEditingTierId(type === 'tier' ? item.id : null);
        // Queries return derived fields (resolved storage URLs, photo counts,
        // the photo list of an album). Keep them for display but remember the
        // originals so an untouched image is not re-saved as an external URL and
        // an album edit never rewrites its photo set
        const { photos: _photos, photoCount: _photoCount, ...editable } = item;
        void _photos; void _photoCount;
        const d: AdminFormData = { ...editable, _originalMedia: pickMedia(item) };
        if ((type === 'event' || type === 'post') && typeof item.date === 'string') d.date = formatDateForInput(item.date);
        if (type === 'event' && !item.registrationFields) d.registrationFields = [];
        if (type === 'tier' && Array.isArray(item.benefits)) d.benefits = item.benefits.join('\n');
        setFormData(d);
        setShowModal(type);
    };

    const handleDuplicate = (type: string, item: AdminRecord) => {
        const copy: AdminFormData = { ...item, id: null };
        for (const key of STORAGE_KEYS) delete copy[key];
        if (typeof item.title === 'string') copy.title = `${item.title} (Cópia)`;
        if (typeof item.name === 'string') copy.name = `${item.name} (Cópia)`;
        if (type === 'event') { copy.date = formatDateForInput(new Date().toISOString()); copy.currentParticipants = 0; copy.slug = ''; copy.registrationOpen = false; copy.registrationDeadline = ''; }
        else if (type === 'post') { copy.date = formatDateForInput(new Date().toISOString()); copy.published = false; copy.slug = ''; }
        else if (type === 'document' || type === 'album') { copy.date = new Date().toISOString().split('T')[0]; }
        else if (type === 'notification') { copy.date = new Date().toISOString(); }
        setEditingId(null); setFormData(copy); setShowModal(type);
        notify('Cópia aberta. Reveja os dados e guarde para criar o novo registo.', 'info');
    };

    const handleDeleteRequest = (type: string, id: string, title: string) => setDeleteConfirm({ type, id, title });

    const confirmDelete = async () => {
        if (!deleteConfirm || isDeleting) return;
        const { type, id } = deleteConfirm;
        setIsDeleting(true);
        try {
            const map: Record<string, () => Promise<{ success: boolean; message?: string; error?: string }>> = {
                event: () => deleteEvent(id), post: () => deletePost(id), member: () => deleteMember(id),
                category: () => deleteCategory(id), sponsor: () => deleteSponsor(id), document: () => deleteDocument(id),
                notification: () => deleteNotification(id), album: () => deleteAlbum(id),
                actionArea: () => deleteActionArea(id), stat: () => deleteStat(id), tier: () => deleteSponsorTier(id),
                milestone: () => deleteMilestone(id),
            };
            const fn = map[type];
            if (!fn) return;
            const r = await fn();
            // Wrappers return either `error` (ActionResult) or `message` (categories)
            if (r.success) notify(`"${deleteConfirm.title}" foi removido.`);
            else notify(describeActionError(failureText(r), 'Não foi possível apagar o registo.'), 'error');
        } catch (e: unknown) {
            notify(describeActionError(e instanceof Error ? e.message : undefined, 'Não foi possível apagar o registo.'), 'error');
        } finally {
            setIsDeleting(false);
            setDeleteConfirm(null);
        }
    };

    // ── Submit ────────────────────────────────────────────────────────────────
    const buildPayload = (type: string, rest: AdminFormData): AdminFormData => {
        switch (type) {
            case 'event':
                {
                // currentParticipants is owned by the registrations mutations: sending the snapshot
                // taken when the modal opened would roll back sign-ups made meanwhile
                const { currentParticipants: _count, ...event } = rest;
                const limit = Number(event.maxParticipants);
                // 0 clears the limit: undefined would be dropped by the client and keep the old one
                return { ...event, categoryId: event.categoryId || categories[0]?.id || '', entryPrice: Number(event.entryPrice) || 0, maxParticipants: limit > 0 ? limit : (editingId ? 0 : undefined), registrationFields: event.registrationFields || [],
                    // null takes the event out of its club; undefined would be dropped and keep the old one
                    clubId: event.clubId || (editingId ? null : undefined),
                    // 1 and "" clear them on the server; undefined would be dropped and keep the old value
                    teamSize: Number(event.teamSize) >= 2 ? Number(event.teamSize) : (editingId ? 1 : undefined),
                    registrationDeadline: event.registrationDeadline ? String(event.registrationDeadline) : (editingId ? '' : undefined) };
            }
            case 'post':
                return {
                    ...rest,
                    categoryId: rest.categoryId || categories[0]?.id || '',
                    tags: typeof rest.tags === 'string' ? rest.tags.split(',').map(t => t.trim()).filter(Boolean) : rest.tags,
                };
            case 'member':
                // Order and group render visual fallbacks without writing to formData
                return { ...rest, order: toOrder(rest.order, 1), group: rest.group || 'Direção' };
            case 'tier':
                return { ...rest, benefits: typeof rest.benefits === 'string' ? rest.benefits.split('\n').filter(x => x.trim()) : (rest.benefits ?? []), order: toOrder(rest.order, sponsorTiers.length + 1) };
            case 'stat':
                return { ...rest, order: toOrder(rest.order, stats.length + 1) };
            case 'actionArea':
                return {
                    ...rest,
                    order: toOrder(rest.order, 0),
                    // A trailing line break in the textarea is not a feature
                    features: Array.isArray(rest.features) ? (rest.features as string[]).map(f => f.trim()).filter(Boolean) : [],
                };
            case 'document':
                // Whitelist mutation args: edits carry read-only fields the validator rejects. The form
                // edits the resolved `url`, which only survives the media filter above when it changed
                return { title: rest.title, description: rest.description, category: rest.category || 'Outros', date: rest.date, size: rest.size, externalUrl: rest.url || undefined };
            case 'notification':
                return { title: rest.title, message: rest.message, type: rest.type || 'info', target: rest.target || 'all' };
            case 'milestone':
                return { ...rest, year: Number(rest.year) || new Date().getFullYear(), order: toOrder(rest.order, milestones.length + 1) };
            case 'album':
                return { ...rest, date: rest.date || new Date().toISOString().split('T')[0] };
            case 'sponsor':
                // tier/active render visual defaults without writing to formData
                return { ...rest, active: rest.active !== false, tier: rest.tier || sponsorTiers[0]?.id || '' };
            default:
                return rest;
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!showModal || isSubmitting) return;
        setIsSubmitting(true);
        try {
            const { _id, _creationTime, id, _originalMedia, [AI_DRAFT_FLAG]: _aiDraft, ...rest } = formData;
            void _id; void _creationTime; void id; void _aiDraft;
            // An image the admin did not change must not travel back as a URL
            const original = (_originalMedia ?? {}) as Record<string, unknown>;
            for (const key of MEDIA_KEYS) {
                if (key in rest && rest[key] === original[key]) delete rest[key];
            }
            const payload = buildPayload(showModal, rest);

            // The wrappers each take their own args type; the form is a loose record
            const p = payload as never;
            const save: Record<string, () => Promise<ActionResult>> = {
                event: () => (editingId ? updateEvent(editingId, p) : addEvent(p)),
                post: () => (editingId ? updatePost(editingId, p) : addPost(p)),
                member: () => (editingId ? updateMember(editingId, p) : addMember(p)),
                category: () => (editingId ? updateCategory(editingId, p) : addCategory(p)),
                // Upserts key on the id when editing; without it a renamed record is created anew
                tier: () => upsertSponsorTier({ ...(payload as object), id: editingId ?? undefined } as never),
                stat: () => upsertStat({ ...(payload as object), id: editingId ?? undefined } as never),
                actionArea: () => (editingId ? updateActionArea(editingId, p) : addActionArea(p)),
                document: () => (editingId ? updateDocument(editingId, p) : addDocument(p)),
                notification: () => (editingId ? updateNotification(editingId, p) : sendNotification(p)),
                milestone: () => (editingId ? updateMilestone(editingId, p) : addMilestone(p)),
                album: () => (editingId ? updateAlbum(editingId, p) : createAlbum(p)),
                sponsor: () => (editingId ? updateSponsor(editingId, p) : addSponsor(p)),
            };

            const run = save[showModal];
            if (!run) return;
            const result = await run();

            if (result.success) {
                notify(editingId ? 'Alterações guardadas.' : 'Registo criado com sucesso.');
                setShowModal(null); setFormData({}); setEditingId(null); setEditingTierId(null);
            } else {
                notify(describeActionError(failureText(result), 'Não foi possível guardar. Verifique os campos obrigatórios.'), 'error');
            }
        } catch (err: unknown) {
            notify(describeActionError(err instanceof Error ? err.message : undefined, 'Não foi possível guardar.'), 'error');
        } finally { setIsSubmitting(false); }
    };

    const handleSaveSettings = async (label: string) => {
        if (isSavingSettings) return;
        // The settings tabs are not one form, so the browser never checks these two
        if (!settingsForm.siteName?.trim()) { notify('O nome do site não pode ficar vazio.', 'error'); return; }
        if (settingsForm.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settingsForm.contactEmail.trim())) {
            notify('O email de contacto não parece válido.', 'error');
            return;
        }
        setIsSavingSettings(true);
        try {
            const result = await updateSettings(settingsForm);
            if (result.success) {
                notify(`${label} guardadas.`);
                // Stored keys never come back from the server, so nothing else would empty these fields
                setSettingsForm(form => ({ ...form, openrouterApiKey: undefined, customApiKey: undefined }));
            }
            else notify(describeActionError(failureText(result), 'Não foi possível guardar as definições.'), 'error');
        } finally { setIsSavingSettings(false); }
    };

    const openRegistrations = (eventId: string) => { setRegistrationsEventId(eventId); setActiveTab('registrations'); };
    const openTournament = (eventId: string) => { setTournamentEventId(eventId); setActiveTab('tournaments'); };

    // ── New Record ────────────────────────────────────────────────────────────
    // Someone limited to some clubs may only create events for them; the server refuses one without a club
    const newEventClub = me?.clubIds?.[0] ? { clubId: me.clubIds[0] } : {};
    const openModalFor = (type: string, preset: AdminFormData = {}) => {
        setEditingId(null); setTempPhotoUrl('');
        if (type === 'actionArea') setFormData({ iconName: 'Users', order: 0, features: [] });
        else if (type === 'event') setFormData({ categoryId: categories[0]?.id ?? '', status: 'published', registrationOpen: false, allowGuestRegistration: true, currentParticipants: 0, isTournament: false, ...newEventClub, ...preset });
        // A news item is written about now; an empty required date only surfaced on save
        else if (type === 'post') setFormData({ categoryId: categories[0]?.id ?? '', published: true, date: formatDateForInput(new Date().toISOString()) });
        else setFormData({});
        setShowModal(type);
    };

    /** Opens a create form already filled in (the AI studio); nothing is saved until Guardar. */
    const openPrefilled = (type: string, data: AdminFormData) => {
        setEditingId(null); setEditingTierId(null); setTempPhotoUrl('');
        setFormData(type === 'event' ? { ...newEventClub, ...data } : data);
        setShowModal(type);
    };

    const openNewModal = () => {
        const type = NEW_ENTITY_BY_TAB[activeTab];
        if (type) openModalFor(type);
    };

    const handleTabSelect = (tab: Tab) => { if (!canOpenTab(tab, areas)) { notify('O seu perfil não inclui esta área.', 'info'); return; } setActiveTab(tab); setMobileMenuOpen(false); if (tab === 'help' || helpParam.isOpen) helpParam.set(tab === 'help' ? '' : null); };
    const openHelp = (id: string | null) => { setActiveTab('help'); helpParam.set(id ?? ''); };
    const showNewButton = NEW_ENTITY_BY_TAB[activeTab] !== undefined;
    // Header counter for list tabs; the toolbar inside each tab shows the filtered subset
    const tabCounts: Partial<Record<Tab, number>> = {
        events: events.length, news: posts.length, members: members.length, sponsors: sponsors.length,
        gallery: albums.length, documents: documents.length, notifications: notifications.length,
        categories: categories.length, tiers: sponsorTiers.length, historia: milestones.length,
    };

    const mobileShortcuts = MOBILE_SHORTCUTS.filter(shortcut => canOpenTab(shortcut.tab, areas));

    const handlers = { openEditModal, handleDeleteRequest, handleDuplicate, onCreate: openNewModal, isLoading };

    // The backoffice is dark-only: the `dark` class on the root makes every
    // shared component rendered inside it (dialogs, empty states) match
    return (
        <div className="dark flex h-screen overflow-hidden bg-dark-bg font-sans text-slate-200">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            <AdminSidebar activeTab={activeTab} mobileMenuOpen={mobileMenuOpen} onTabSelect={handleTabSelect} onClose={() => setMobileMenuOpen(false)} onLogout={onLogout} pendingRegistrations={dashboardStats.pendingRegistrations.length} areas={areas} />
            {mobileMenuOpen && <div className="fixed inset-0 z-55 bg-black/60 md:hidden" onClick={() => setMobileMenuOpen(false)} />}

            <PromoProvider
                notify={notify}
                onCreatePost={areas.includes('news') ? data => { openPrefilled('post', { categoryId: categories[0]?.id ?? '', ...data }); notify('Notícia preenchida. Reveja e guarde para publicar.', 'info'); } : undefined}
                onAiPoster={event => { openEditModal('event', event as unknown as AdminRecord); notify('Em Cartaz ou imagem, escolha Gerar com IA.', 'info'); }}
            >
            <main className="relative flex-1 overflow-y-auto bg-dark-bg pt-16 md:pt-0">
                <div className="fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between border-b border-white/10 bg-dark-surface/95 px-4 backdrop-blur-xl md:hidden">
                    <div className="truncate font-serif text-lg font-bold text-white">{settings.siteName} <span className="font-sans font-light text-brand-400">OS</span></div>
                    <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="rounded-lg p-2 text-slate-400 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500" aria-label="Abrir menu" aria-expanded={mobileMenuOpen}><Menu /></button>
                </div>

                <div className="mx-auto max-w-7xl p-4 pb-24 md:p-8 md:pb-8">
                    {activeTab !== 'help' && <AdminPageHeader
                        title={activeTab === 'dashboard' ? [getGreeting(), me?.name?.split(' ')[0]].filter(Boolean).join(', ') : TAB_NAMES[activeTab]}
                        description={TAB_DESCRIPTIONS[activeTab]}
                        count={tabCounts[activeTab]}
                        action={showNewButton ? { label: NEW_LABELS[activeTab] ?? 'Novo registo', onClick: openNewModal } : undefined}
                        aiAction={activeTab === 'events' || activeTab === 'news' ? { label: 'Criar com IA', onClick: () => setStudioKind(activeTab === 'events' ? 'event' : 'post') } : undefined}
                        help={{ tab: activeTab, siteName: settings.siteName, onOpenCenter: openHelp }}
                    />}

                    {activeTab !== 'dashboard' && mobileShortcuts.length > 0 && <div className="mb-4 flex gap-3 overflow-x-auto pb-4 no-scrollbar md:hidden">
                        {mobileShortcuts.map(shortcut => (
                            <button
                                key={shortcut.type}
                                onClick={() => { setActiveTab(shortcut.tab); openModalFor(shortcut.type); }}
                                className="flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-dark-surface px-4 py-2 text-xs font-bold text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"
                            >
                                <shortcut.icon size={14} /> {shortcut.label}
                            </button>
                        ))}
                    </div>}

                    {activeTab === 'dashboard' && (
                        <AdminDashboard
                            areas={areas}
                            limitedToClubs={Boolean(me?.clubIds)}
                            events={events}
                            registrations={registrations}
                            dashboardStats={dashboardStats}
                            activityLogs={activityLogs}
                            aiStats={aiStats}
                            onViewRegistration={setViewRegistration}
                            onShortcut={({ tab, create }) => { setActiveTab(tab); if (create) openModalFor(create); }}
                            onNewEvent={() => { setActiveTab('events'); openModalFor('event'); }}
                            onOpenRegistrations={openRegistrations}
                            onOpenTournament={openTournament}
                        />
                    )}
                    {activeTab === 'settings' && <AdminSettingsTab settingsForm={settingsForm} onSettingsChange={setSettingsForm} onSave={() => void handleSaveSettings('Definições')} isSaving={isSavingSettings} />}
                    {activeTab === 'ai' && <AdminAITab aiStats={aiStats} settingsForm={settingsForm} onSettingsChange={setSettingsForm} onSave={() => void handleSaveSettings('Definições de IA')} isSaving={isSavingSettings} />}
                    {activeTab === 'leads' && <AdminLeadsTab onOpenEmailSettings={canOpenTab('email', areas) ? () => setActiveTab('email') : undefined} />}
                    {activeTab === 'member-quotas' && <AdminMemberQuotasTab />}
                    {activeTab === 'email' && <AdminEmailTab adminEmail={me?.email ?? undefined} notify={notify} />}
                    {activeTab === 'access' && <AdminAccessTab siteName={settings.siteName} notify={notify} />}
                    {activeTab === 'homepage' && <HomepageTab actionAreas={actionAreas} stats={stats} {...handlers} onNewStat={() => openModalFor('stat')} />}
                    {activeTab === 'events' && <EventsTab events={events} registrations={registrations} onOpenRegistrations={openRegistrations} onOpenTournament={openTournament} {...handlers} />}
                    {activeTab === 'tournaments' && <TournamentsTab key={tournamentEventId} initialEventId={tournamentEventId} events={events} notify={notify} onOpenRegistrations={openRegistrations} onNewEvent={() => { setActiveTab('events'); openModalFor('event'); }} />}
                    {activeTab === 'clubs' && <ClubsTab notify={notify} onOpenTournament={openTournament} onNewEvent={preset => openModalFor('event', preset)} onEditEvent={event => openEditModal('event', event as unknown as AdminRecord)} />}
                    {activeTab === 'raffles' && <RafflesTab notify={notify} />}
                    {activeTab === 'registrations' && <RegistrationsTab key={registrationsEventId} initialEventId={registrationsEventId} events={events} registrations={registrations} onView={setViewRegistration} onSetStatus={(id, status) => updateRegistrationStatus(id, status)} onBulkStatus={bulkUpdateRegistrationStatus} onRemove={removeRegistration} notify={notify} />}
                    {activeTab === 'news' && <NewsTab posts={posts} {...handlers} />}
                    {activeTab === 'members' && <MembersTab members={members} {...handlers} />}
                    {activeTab === 'sponsors' && <SponsorsTab sponsors={sponsors} sponsorTiers={sponsorTiers} {...handlers} />}
                    {activeTab === 'categories' && <CategoriesTab categories={categories} {...handlers} />}
                    {activeTab === 'tiers' && <TiersTab sponsorTiers={sponsorTiers} {...handlers} />}
                    {activeTab === 'documents' && <DocumentsTab documents={documents} {...handlers} />}
                    {activeTab === 'notifications' && <NotificationsTab notifications={notifications} {...handlers} />}
                    {activeTab === 'gallery' && (
                        <AdminGalleryManager
                            albums={albums}
                            openEditModal={openEditModal}
                            handleDeleteRequest={handleDeleteRequest}
                            onNewAlbum={openNewModal}
                            notify={(message, type) => notify(message, type)}
                        />
                    )}
                    {activeTab === 'historia' && <MilestonesTab milestones={milestones} {...handlers} />}
                    {activeTab === 'help' && <AdminHelpTab areas={areas} siteName={settings.siteName} selectedId={helpParam.id} onSelect={id => helpParam.set(id ?? '')} onGoToTab={handleTabSelect} />}
                </div>
            </main>
            </PromoProvider>

            {deleteConfirm && <DeleteConfirmDialog deleteConfirm={deleteConfirm} isDeleting={isDeleting} onCancel={() => setDeleteConfirm(null)} onConfirm={confirmDelete} />}
            {viewRegistration && (
                <RegistrationModal
                    registration={viewRegistration}
                    fields={events.find(e => e.id === viewRegistration.eventId)?.registrationFields}
                    eventTitle={events.find(e => e.id === viewRegistration.eventId)?.title}
                    onClose={() => setViewRegistration(null)}
                    onConfirm={(id) => { void setRegistrationStatus(id, 'confirmed'); }}
                    onCancel={(id) => { void setRegistrationStatus(id, 'cancelled'); }}
                />
            )}
            {studioKind && (
                <Suspense fallback={null}>
                    <AIStudioModal
                        kind={studioKind}
                        onClose={() => setStudioKind(null)}
                        onDraft={(type, data, notes) => {
                            setStudioKind(null);
                            openPrefilled(type, data);
                            notify(['Rascunho criado com IA — reveja e guarde.', ...notes].join(' '), 'info');
                        }}
                    />
                </Suspense>
            )}
            {showModal && <AdminFormModal showModal={showModal} editingId={editingId} editingTierId={editingTierId} formData={formData} isSubmitting={isSubmitting} isGeneratingImage={isGeneratingImage} isEnhancingText={isEnhancingText} categories={categories} sponsorTiers={sponsorTiers} tempPhotoUrl={tempPhotoUrl} settings={settings} onFormDataChange={setFormData} onTempPhotoUrlChange={setTempPhotoUrl} onSubmit={handleSubmit} onClose={() => { setShowModal(null); setEditingTierId(null); }} onGenerateImage={handleGenerateImage} onEnhanceText={handleEnhanceText} />}
        </div>
    );
};

/** Router wrapper -- handles logout navigation */
export const AdminPageWrapper: React.FC = () => {
    const navigate = useNavigate();
    const { signOut } = useAuthActions();
    const handleLogout = async () => { await signOut(); navigate('/'); };
    return <AdminPage onLogout={handleLogout} />;
};
