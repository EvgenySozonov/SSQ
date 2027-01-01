import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { ZodError } from 'zod';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Config } from './config.js';
import { ApiError } from './errors.js';

export type App = FastifyInstance<import('node:http').Server, import('node:http').IncomingMessage, import('node:http').ServerResponse, import('fastify').FastifyBaseLogger, ZodTypeProvider>;

export async function buildHttp(config: Config): Promise<App> {
  const app = Fastify({
    logger: config.isProduction ? true : { level: 'warn' },
    // Порт API наружу не публикуется: единственный клиент — Caddy, он и передаёт реальный адрес.
    trustProxy: true,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet);
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  if (config.docsEnabled) {
    await app.register(swagger, {
      openapi: {
        openapi: '3.1.0',
        info: { title: 'SSQ платформа', version: '1.0.0' },
      },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, { routePrefix: '/docs' });
  }

  app.setErrorHandler((rawError, request, reply) => {
    const error = rawError as Error & { statusCode?: number; code?: string };
    if (error instanceof ZodError) {
      return reply.status(400).send({
        code: 'validation_error',
        message: 'Некорректные данные',
        details: error.issues,
      });
    }
    if (error instanceof ApiError) {
      return reply
        .status(error.status)
        .send({ code: error.code, message: error.message, details: error.details });
    }
    const status = error.statusCode;
    if (status && status < 500) {
      return reply.status(status).send({ code: error.code ?? 'bad_request', message: error.message });
    }
    request.log.error(error);
    return reply.status(500).send({ code: 'internal_error', message: 'Внутренняя ошибка' });
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ code: 'not_found', message: 'Маршрут не найден' }),
  );

  return app;
}
