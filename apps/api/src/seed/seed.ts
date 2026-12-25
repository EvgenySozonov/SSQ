import type { Kysely } from 'kysely';
import type { DB } from '../platform/db-types.js';
import { hashPassword } from '../modules/identity/password.js';
import { defaultScope } from '../modules/identity/repo.js';
import { clients, demoPassword, ids, leads, projects, users } from './data.js';

export async function seed(db: Kysely<DB>, password: string = demoPassword): Promise<void> {
  const passwordHash = await hashPassword(password);

  await db.transaction().execute(async (trx) => {
    for (const user of users) {
      await trx
        .insertInto('identity.users')
        .values({
          id: user.id,
          email: user.email,
          name: user.name,
          password_hash: passwordHash,
          status: 'active',
        })
        .onConflict((oc) => oc.column('id').doUpdateSet({ name: user.name, status: 'active' }))
        .execute();
      for (const role of user.roles) {
        await trx
          .insertInto('identity.user_roles')
          .values({ user_id: user.id, role_code: role, scope: defaultScope(role) })
          .onConflict((oc) => oc.columns(['user_id', 'role_code']).doNothing())
          .execute();
      }
    }

    for (const client of clients) {
      await trx
        .insertInto('clients.clients')
        .values({ id: client.id, kind: client.kind, display_name: client.displayName, inn: client.inn ?? null })
        .onConflict((oc) => oc.column('id').doUpdateSet({ display_name: client.displayName }))
        .execute();
      for (const contact of client.contacts) {
        const exists = await trx
          .selectFrom('clients.contacts')
          .select('id')
          .where('client_id', '=', client.id)
          .where('phone_norm', '=', contact.phoneNorm)
          .executeTakeFirst();
        if (!exists) {
          await trx
            .insertInto('clients.contacts')
            .values({
              id: crypto.randomUUID(),
              client_id: client.id,
              full_name: contact.fullName,
              phone_raw: contact.phone,
              phone_norm: contact.phoneNorm,
              is_primary: contact.isPrimary,
            })
            .execute();
        }
      }
    }

    for (const project of projects) {
      await trx
        .insertInto('projects.projects')
        .values({
          id: project.id,
          client_id: project.clientId,
          title: project.title,
          address: project.address,
          status: project.status,
        })
        .onConflict((oc) => oc.column('id').doUpdateSet({ title: project.title, status: project.status }))
        .execute();
      for (const member of project.members) {
        await trx
          .insertInto('projects.project_members')
          .values({ project_id: project.id, user_id: member.userId, role: member.role })
          .onConflict((oc) => oc.columns(['project_id', 'user_id']).doNothing())
          .execute();
      }
      const stageCount = await trx
        .selectFrom('projects.project_stages')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('project_id', '=', project.id)
        .executeTakeFirstOrThrow();
      if (Number(stageCount.n) === 0) {
        await trx
          .insertInto('projects.project_stages')
          .values(project.stages.map((stage) => ({ id: crypto.randomUUID(), project_id: project.id, ...stage })))
          .execute();
      }
    }

    for (const lead of leads) {
      await trx
        .insertInto('leads.leads')
        .values({
          id: lead.id,
          source: lead.source,
          name: lead.name,
          phone_raw: lead.phoneRaw,
          phone_norm: lead.phoneNorm,
          message: lead.message,
          status: lead.status,
          consent_at: new Date('2026-12-01T09:00:00Z'),
          converted_client_id: lead.clientId,
          converted_project_id: lead.projectId,
        })
        .onConflict((oc) => oc.column('id').doUpdateSet({ status: lead.status }))
        .execute();
      const eventExists = await trx
        .selectFrom('leads.lead_events')
        .select('id')
        .where('lead_id', '=', lead.id)
        .where('kind', '=', 'lead.created')
        .executeTakeFirst();
      if (!eventExists) {
        await trx
          .insertInto('leads.lead_events')
          .values({ lead_id: lead.id, kind: 'lead.created', to_status: 'new' })
          .execute();
      }
    }
  });

  void ids;
}
