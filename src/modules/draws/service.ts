import { format } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { getPrisma } from '../../infra/database/prisma';
import { DrawResult } from './providers/types';
import { emitToAll } from '../../infra/realtime/socket';
import { logger } from '../../infra/logger';
import ApiError from '../../common/ApiError';

type DrawResponse = {
  id: string;
  date: string;
  session: 'MORNING' | 'AFTERNOON';
  twoD: string | null;
  threeD: string | null;
  publishedAt: string | null;
  source: string | null;
};

export const getTodayDraws = async (): Promise<DrawResponse[]> => {
  const prisma = getPrisma();
  const today = new Date(format(toZonedTime(new Date(), 'Asia/Yangon'), 'yyyy-MM-dd'));

  const draws = await prisma.draw.findMany({
    where: { date: today },
    orderBy: { session: 'asc' },
  });

  const response = draws.map((d) => ({
    id: d.id,
    date: format(d.date, 'yyyy-MM-dd'),
    session: d.session,
    twoD: d.twoD,
    threeD: d.threeD,
    publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
    source: d.source,
  }));

  return response;
};

export const getDrawHistory = async (
  before?: string,
  limit = 60
): Promise<DrawResponse[]> => {
  const prisma = getPrisma();
  const beforeDate = before ? new Date(before) : toZonedTime(new Date(), 'Asia/Yangon');

  const draws = await prisma.draw.findMany({
    where: {
      date: { lt: beforeDate },
      publishedAt: { not: null },
    },
    orderBy: [{ date: 'desc' }, { session: 'desc' }],
    take: limit,
  });

  const response = draws.map((d) => ({
    id: d.id,
    date: format(d.date, 'yyyy-MM-dd'),
    session: d.session,
    twoD: d.twoD,
    threeD: d.threeD,
    publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
    source: d.source,
  }));

  return response;
};

export const upsertDraw = async (drawData: DrawResult): Promise<DrawResponse> => {
  const prisma = getPrisma();
  // Normalize date to YYYY-MM-DD (Yangon) to align with DB date semantics
  const normalizedDate = new Date(
    format(toZonedTime(drawData.date, 'Asia/Yangon'), 'yyyy-MM-dd')
  );

  const existing = await prisma.draw.findUnique({
    where: {
      date_session: {
        date: normalizedDate,
        session: drawData.session,
      },
    },
  });

  const now = new Date();
  const shouldPublish = drawData.twoD || drawData.threeD;

  const draw = await prisma.draw.upsert({
    where: {
      date_session: {
        date: normalizedDate,
        session: drawData.session,
      },
    },
    create: {
      date: normalizedDate,
      session: drawData.session,
      twoD: drawData.twoD || null,
      threeD: drawData.threeD || null,
      source: drawData.source || null,
      publishedAt: shouldPublish ? now : null,
    },
    update: {
      twoD: drawData.twoD || undefined,
      threeD: drawData.threeD || undefined,
      source: drawData.source || undefined,
      publishedAt: shouldPublish && !existing?.publishedAt ? now : undefined,
    },
  });

  // Log audit
  await prisma.auditLog.create({
    data: {
      event: 'draw.upserted',
      payload: {
        drawId: draw.id,
        date: format(draw.date, 'yyyy-MM-dd'),
        session: draw.session,
        twoD: draw.twoD,
        threeD: draw.threeD,
        isNew: !existing,
      },
    },
  });

  const response: DrawResponse = {
    id: draw.id,
    date: format(draw.date, 'yyyy-MM-dd'),
    session: draw.session,
    twoD: draw.twoD,
    threeD: draw.threeD,
    publishedAt: draw.publishedAt ? draw.publishedAt.toISOString() : null,
    source: draw.source,
  };

  // Emit realtime update
  emitToAll({
    type: 'draw:update',
    payload: response,
  });

  logger.info('Draw upserted', {
    drawId: draw.id,
    date: response.date,
    session: draw.session,
  });

  return response;
};

export const correctDraw = async (
  date: string,
  session: 'MORNING' | 'AFTERNOON',
  data: { twoD?: string; threeD?: string; note?: string }
): Promise<DrawResponse> => {
  const prisma = getPrisma();
  const drawDate = new Date(date);

  const draw = await prisma.draw.findUnique({
    where: {
      date_session: {
        date: drawDate,
        session,
      },
    },
  });

  if (!draw) {
    throw ApiError.notFound('Draw not found');
  }

  const updated = await prisma.draw.update({
    where: { id: draw.id },
    data: {
      twoD: data.twoD || draw.twoD,
      threeD: data.threeD || draw.threeD,
    },
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      event: 'draw.corrected',
      payload: {
        drawId: updated.id,
        oldValues: { twoD: draw.twoD, threeD: draw.threeD },
        newValues: { twoD: updated.twoD, threeD: updated.threeD },
        note: data.note,
      },
    },
  });

  const response: DrawResponse = {
    id: updated.id,
    date: format(updated.date, 'yyyy-MM-dd'),
    session: updated.session,
    twoD: updated.twoD,
    threeD: updated.threeD,
    publishedAt: updated.publishedAt ? updated.publishedAt.toISOString() : null,
    source: updated.source,
  };

  // Emit realtime
  emitToAll({
    type: 'draw:update',
    payload: response,
  });

  logger.warn('Draw corrected', {
    drawId: updated.id,
    oldValues: { twoD: draw.twoD, threeD: draw.threeD },
    newValues: { twoD: updated.twoD, threeD: updated.threeD },
  });

  return response;
};
