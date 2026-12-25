import { useCallback } from 'react';
import { useMutation } from 'convex/react';
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { ActionResult } from '../../types';
import type { EventCreateArgs } from './types';
import { toActionResult } from './helpers';
import { slugify } from '../../utils/text';
import type { ActionDeps } from './deps';

/** Event wrappers: Convex mutations behind an ActionResult and an activity log entry. */
export function useEventActions({ logActivity, describeAction }: ActionDeps) {
  const createEventMut = useMutation(api.events.create);
  const updateEventMut = useMutation(api.events.update);
  const deleteEventMut = useMutation(api.events.remove);

  const addEvent = useCallback(
    async (data: EventCreateArgs): Promise<ActionResult> => {
      try {
        // category is joined client-side and drawDone worked out by the server; the validator rejects both
        const { imageUrl, category: _category, drawDone: _drawDone, ...rest } = data as EventCreateArgs & { category?: string; drawDone?: boolean };
        // Fill schema-required fields so a minimal form saves without errors.
        await createEventMut({
          ...rest,
          description: data.description || '',
          date: data.date || new Date().toISOString(),
          location: data.location || 'Sede da associação',
          slug: data.slug?.trim() || slugify(data.title),
          categoryId: String(data.categoryId),
          clubId: (data.clubId || undefined) as Id<"clubs"> | undefined,
          externalImage: imageUrl || data.externalImage,
          status: (data.status || 'published') as 'published' | 'draft',
        });
        logActivity('create', 'Evento', `Evento criado: ${data.title}`);
        return { success: true };
      } catch (e) {
        console.error("addEvent error:", e);
        return toActionResult(e);
      }
    },
    [createEventMut, logActivity]
  );

  const updateEvent = useCallback(
    async (id: string, data: Partial<EventCreateArgs>): Promise<ActionResult> => {
      try {
        // category is joined client-side and drawDone worked out by the server; the validator rejects both
        const { imageUrl, status, clubId, category: _category, drawDone: _drawDone, ...rest } =
          data as Partial<EventCreateArgs> & { category?: string; drawDone?: boolean };
        if (rest.categoryId) rest.categoryId = String(rest.categoryId);
        // '' means the admin removed the image; undefined means untouched
        if (imageUrl !== undefined) rest.externalImage = imageUrl;
        await updateEventMut({
          id: id as Id<"events">,
          ...rest,
          ...(status !== undefined ? { status: status as 'published' | 'draft' } : {}),
          ...(clubId !== undefined ? { clubId: clubId as Id<"clubs"> | null } : {}),
        });
        logActivity('update', 'Evento', describeAction('Evento atualizado', id));
        return { success: true };
      } catch (e) {
        console.error("updateEvent error:", e);
        return toActionResult(e);
      }
    },
    [updateEventMut, logActivity, describeAction]
  );

  const deleteEvent = useCallback(
    async (id: string): Promise<ActionResult> => {
      try {
        await deleteEventMut({ id: id as Id<"events"> });
        logActivity('delete', 'Evento', describeAction('Evento removido', id));
        return { success: true };
      } catch (e) {
        console.error("deleteEvent error:", e);
        return toActionResult(e);
      }
    },
    [deleteEventMut, logActivity, describeAction]
  );

  return { addEvent, updateEvent, deleteEvent };
}
