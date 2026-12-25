import type { Kysely } from 'kysely';
import type { DB } from '../../platform/db-types.js';
import { conflict, notFound } from '../../platform/errors.js';
import { newId } from '../../platform/ids.js';
import { emit } from '../../platform/outbox.js';
import { recordAudit } from '../audit/repo.js';
import { createClient, type ContactInput } from '../clients/repo.js';
import { addMember, createProject } from '../projects/repo.js';
import { normalizePhone } from './phone.js';
import { addLeadEvent } from './repo.js';

export type ConvertChoice =
  | { mode: 'existing'; clientId: string }
  | {
      mode: 'new';
      client: { kind: 'person' | 'company'; displayName: string; inn?: string; contacts?: ContactInput[] };
    };

export async function convertLead(
  db: Kysely<DB>,
  input: {
    leadId: string;
    choice: ConvertChoice;
    project: { title: string; address?: string | null };
    actorId: string;
    ip?: string;
  },
): Promise<{ clientId: string; projectId: string }> {
  return db.transaction().execute(async (trx) => {
    const lead = await trx
      .selectFrom('leads.leads')
      .selectAll()
      .where('id', '=', input.leadId)
      .forUpdate()
      .executeTakeFirst();
    if (!lead) throw notFound('lead_not_found', 'Заявка не найдена');
    if (lead.status === 'converted') throw conflict('already_converted', 'Заявка уже конвертирована');
    if (lead.status !== 'contacted' && lead.status !== 'qualified') {
      throw conflict('invalid_state', `Из статуса ${lead.status} конвертировать нельзя`);
    }

    let clientId: string;
    if (input.choice.mode === 'existing') {
      const client = await trx
        .selectFrom('clients.clients')
        .select('id')
        .where('id', '=', input.choice.clientId)
        .executeTakeFirst();
      if (!client) throw notFound('client_not_found', 'Клиент не найден');
      clientId = client.id;
      const contact = await trx
        .selectFrom('clients.contacts')
        .select('id')
        .where('client_id', '=', clientId)
        .where('phone_norm', '=', lead.phone_norm)
        .executeTakeFirst();
      if (!contact) {
        await trx
          .insertInto('clients.contacts')
          .values({
            id: newId(),
            client_id: clientId,
            full_name: lead.name,
            phone_raw: lead.phone_raw,
            phone_norm: lead.phone_norm,
            email: lead.email,
            role: null,
            is_primary: false,
          })
          .execute();
      }
    } else {
      const contacts: ContactInput[] = [
        {
          fullName: lead.name,
          phone: lead.phone_raw,
          phoneNorm: lead.phone_norm,
          email: lead.email,
          isPrimary: true,
        },
        ...(input.choice.client.contacts ?? []),
      ];
      const client = await createClient(trx, {
        kind: input.choice.client.kind,
        displayName: input.choice.client.displayName,
        inn: input.choice.client.inn,
        contacts,
      });
      clientId = client.id;
    }

    const project = await createProject(trx, {
      clientId,
      title: input.project.title,
      address: input.project.address ?? lead.message.slice(0, 200) ?? null,
      status: 'active',
    });
    await addMember(trx, project.id, input.actorId, 'manager');

    await trx
      .updateTable('leads.leads')
      .set({
        status: 'converted',
        converted_client_id: clientId,
        converted_project_id: project.id,
        updated_at: new Date(),
      })
      .where('id', '=', lead.id)
      .execute();

    await addLeadEvent(trx, {
      leadId: lead.id,
      kind: 'lead.converted',
      fromStatus: lead.status as never,
      toStatus: 'converted',
      actorUserId: input.actorId,
      comment: null,
    });
    await recordAudit(trx, {
      actorId: input.actorId,
      action: 'lead.converted',
      entity: 'lead',
      entityId: lead.id,
      after: { clientId, projectId: project.id },
      ip: input.ip,
    });
    await emit(trx, {
      aggregate: 'lead',
      aggregateId: lead.id,
      event: 'lead.converted',
      payload: { leadId: lead.id, clientId, projectId: project.id },
    });

    return { clientId, projectId: project.id };
  });
}
