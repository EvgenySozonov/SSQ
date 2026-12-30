import type { Kysely } from 'kysely';
import type { DB, ProjectRole } from '../../platform/db-types.js';
import type { Dbx } from '../../platform/db.js';
import { newId } from '../../platform/ids.js';

export type Project = {
  id: string;
  client_id: string;
  title: string;
  address: string | null;
  status: 'draft' | 'active' | 'paused' | 'done' | 'cancelled';
  started_on: Date | null;
  planned_finish_on: Date | null;
  created_at: Date;
};

export async function createProject(
  db: Dbx,
  input: { clientId: string; title: string; address?: string | null; status?: Project['status'] },
): Promise<Project> {
  const row = await db
    .insertInto('projects.projects')
    .values({
      id: newId(),
      client_id: input.clientId,
      title: input.title,
      address: input.address ?? null,
      status: input.status ?? 'active',
    })
    .returningAll()
    .executeTakeFirstOrThrow();
  return row as Project;
}

export async function addMember(db: Dbx, projectId: string, userId: string, role: ProjectRole): Promise<void> {
  await db
    .insertInto('projects.project_members')
    .values({ project_id: projectId, user_id: userId, role })
    .onConflict((oc) => oc.columns(['project_id', 'user_id']).doUpdateSet({ role }))
    .execute();
}

export async function isMember(db: Kysely<DB>, projectId: string, userId: string): Promise<boolean> {
  const row = await db
    .selectFrom('projects.project_members')
    .select('user_id')
    .where('project_id', '=', projectId)
    .where('user_id', '=', userId)
    .executeTakeFirst();
  return Boolean(row);
}

export async function listProjectsForUser(
  db: Kysely<DB>,
  userId: string,
  all: boolean,
): Promise<Project[]> {
  let query = db.selectFrom('projects.projects as p').selectAll('p');
  if (!all) {
    query = query
      .innerJoin('projects.project_members as m', 'm.project_id', 'p.id')
      .where('m.user_id', '=', userId);
  }
  return (await query.orderBy('p.created_at', 'desc').execute()) as Project[];
}

export async function getProject(db: Kysely<DB>, id: string): Promise<Project | null> {
  const row = await db.selectFrom('projects.projects').selectAll().where('id', '=', id).executeTakeFirst();
  return (row as Project | undefined) ?? null;
}

export async function listMembers(db: Kysely<DB>, projectId: string) {
  return db
    .selectFrom('projects.project_members')
    .select(['user_id', 'role'])
    .where('project_id', '=', projectId)
    .execute();
}
