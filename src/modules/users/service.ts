import { getPrisma } from '../../infra/database/prisma';
import { hashPassword } from '../auth/service';
import ApiError from '../../common/ApiError';

type UpdateProfileInput = {
  name?: string;
  password?: string;
};

export const updateUserProfile = async (
  userId: string,
  input: UpdateProfileInput
): Promise<{ id: string; name: string; email: string | null }> => {
  const prisma = getPrisma();

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const updateData: { name?: string; passwordHash?: string } = {};

  if (input.name) {
    updateData.name = input.name;
  }

  if (input.password) {
    updateData.passwordHash = await hashPassword(input.password);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: updateData,
  });

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
  };
};
