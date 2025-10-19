import { getPrisma } from '../../infra/database/prisma';

type RegisterDeviceInput = {
  platform: string;
  pushToken: string;
  userId?: string;
};

type DeviceResponse = {
  id: string;
  platform: string;
  pushToken: string;
  createdAt: string;
};

export const registerDevice = async (
  input: RegisterDeviceInput
): Promise<DeviceResponse> => {
  const prisma = getPrisma();

  // Upsert device by pushToken
  const device = await prisma.device.upsert({
    where: { pushToken: input.pushToken },
    create: {
      platform: input.platform,
      pushToken: input.pushToken,
      userId: input.userId || null,
    },
    update: {
      platform: input.platform,
      userId: input.userId || undefined,
    },
  });

  return {
    id: device.id,
    platform: device.platform,
    pushToken: device.pushToken,
    createdAt: device.createdAt.toISOString(),
  };
};
