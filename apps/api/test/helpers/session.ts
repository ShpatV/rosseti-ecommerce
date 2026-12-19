import request from 'supertest';
import type { FastifyInstance } from 'fastify';

/** Logs in through the real endpoint and returns an agent that carries the cookie. */
export async function loginAs(app: FastifyInstance, email: string, password: string) {
  const agent = request.agent(app.server);
  const res = await agent.post('/v1/admin/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${res.text}`);
  return agent;
}
