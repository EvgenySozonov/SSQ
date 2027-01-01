import type { Kysely } from 'kysely';
import type { DB, LeadStatus } from '../../platform/db-types.js';
import { badRequest, conflict, notFound } from '../../platform/errors.js';
import { emit } from '../../platform/outbox.js';
import { recordAudit } from '../audit/repo.js';
import { normalizePhone } from './phone.js';
import { addLeadEvent, getLead, insertLead, listLeadEvents, updateLeadStatus, type Lead } from './repo.js';

export const TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  new: ['contacted', 'rejected'],
  contacted: ['qualified', 'rejected'],
  qualified: ['converted', 'rejected'],
  converted: [],
  rejected: ['new'],
};

export type PublicLeadInput = {
  name: string;
  phone: string;
  email?: string | null;
  message?: string;
  source: string;
  consent: boolean;
  honeypot?: string;
};

export async function createLead(
  db: Kysely<DB>,
  input: PublicLeadInput,
): Promise<{ id: string; stored: boolean }> {
  if (input.honeypot && input.honeypot.trim() !== '') {
    return { id: '00000000-0000-7000-8000-000000000000', stored: false };
  }
  if (!input.consent) throw badRequest('consent_required', 'Нужно согласие на обработку персональных данных');
  const lead = await insertLead(db, {
    source: input.source,
    name: input.name,
    phoneRaw: input.phone,
    phoneNorm: normalizePhone(input.phone),
    email: input.email ?? null,
    message: input.message ?? '',
    consentAt: new Date(),
  });
  await addLeadEvent(db, {
    leadId: lead.id,
    kind: 'lead.created',
    fromStatus: null,
    toStatus: 'new',
    actorUserId: null,
    comment: null,
  });
  await emit(db, {
    aggregate: 'lead',
    aggregateId: lead.id,
    event: 'lead.created',
    payload: { id: lead.id, name: lead.name, phone: lead.phone_norm, email: lead.email, source: lead.source, message: lead.message },
  });
  return { id: lead.id, stored: true };
}

export async function changeStatus(
  db: Kysely<DB>,
  input: { leadId: string; to: LeadStatus; actorId: string; comment?: string; ip?: string },
): Promise<Lead> {
  const lead = await getLead(db, input.leadId);
  if (!lead) throw notFound('lead_not_found', 'Заявка не найдена');
  if (input.to === 'converted') throw conflict('use_convert', 'Заявка переводится в статус converted только через конвертацию');
  if (!TRANSITIONS[lead.status].includes(input.to)) {
    throw conflict('invalid_transition', `Нельзя перейти из ${lead.status} в ${input.to}`);
  }
  const updated = await updateLeadStatus(db, lead.id, input.to);
  await addLeadEvent(db, {
    leadId: lead.id,
    kind: 'lead.status_changed',
    fromStatus: lead.status,
    toStatus: input.to,
    actorUserId: input.actorId,
    comment: input.comment ?? null,
  });
  await recordAudit(db, {
    actorId: input.actorId,
    action: 'lead.status_changed',
    entity: 'lead',
    entityId: lead.id,
    before: { status: lead.status },
    after: { status: input.to },
    ip: input.ip,
  });
  return updated;
}

export async function events(db: Kysely<DB>, leadId: string) {
  return listLeadEvents(db, leadId);
}
