import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class GetPublicProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: 'ACTIVE' },
      select: {
        id: true,
        displayName: true,
        avatarKey: true,
        bio: true,
        cityId: true,
        subcityId: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        pickupPhone: true,
        supabaseUserId: true,
        ratingAvg: true,
        ratingCount: true,
        createdAt: true,
        listings: {
          where: { status: { in: ['ACTIVE', 'RESERVED'] } },
          select: {
            id: true,
            sellerId: true,
            categoryId: true,
            title: true,
            description: true,
            condition: true,
            priceCents: true,
            isNegotiable: true,
            attributes: true,
            landmark: true,
            status: true,
            publishedAt: true,
            createdAt: true,
            viewCount: true,
            saveCount: true,
            category: { select: { id: true, nameEn: true } },
            city: { select: { nameEn: true } },
            subcity: { select: { nameEn: true } },
            images: {
              orderBy: { position: 'asc' },
              select: { id: true, storageKey: true, width: true, height: true },
            },
          },
          orderBy: { publishedAt: 'desc' },
        },
      },
    });

    if (!user) throw new NotFoundException('Seller profile not found.');

    const locations = await this.prisma.location.findMany({
      where: { id: { in: [user.cityId, user.subcityId].filter((id): id is string => Boolean(id)) } },
      select: { id: true, nameEn: true, nameAm: true },
    });
    const locationById = new Map(locations.map((location) => [location.id, location]));

    return {
      profile: {
        id: user.id,
        displayName: user.displayName,
        avatarKey: user.avatarKey,
        bio: user.bio,
        city: user.cityId ? locationById.get(user.cityId) ?? null : null,
        subcity: user.subcityId ? locationById.get(user.subcityId) ?? null : null,
        emailVerified: Boolean(user.emailVerifiedAt),
        phoneVerified: Boolean(user.phoneVerifiedAt),
        pickupPhoneConfirmed: Boolean(user.pickupPhone),
        googleVerified: Boolean(user.supabaseUserId),
        ratingAvg: Number(user.ratingAvg),
        ratingCount: user.ratingCount,
        memberSince: user.createdAt,
      },
      listings: user.listings,
    };
  }
}
