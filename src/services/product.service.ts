import { PrismaClient, ProductStatus } from '@prisma/client';
import CloudinaryUtil from '../utils/cloudinary.util';
import EmailService from '../utils/email.util';

const prisma = new PrismaClient();

export class ProductService {
  async createProduct(data: {
    title: string;
    description: string;
    sellerId: string;
    photos: { url: string; publicId: string }[];
  }) {
    const seller = await prisma.user.findUnique({
      where: { id: data.sellerId },
      select: { email: true, firstName: true, lastName: true, isVip: true }
    });

    if (!seller) {
      throw new Error('Seller not found');
    }

    const product = await prisma.product.create({
      data: {
        title: data.title,
        description: data.description,
        sellerId: data.sellerId,
        isVip: seller.isVip,
        photos: {
          create: data.photos.map((photo, index) => ({
            url: photo.url,
            publicId: photo.publicId,
            isPrimary: index === 0,
          })),
        },
      },
      include: {
        photos: true,
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isVip: true
          }
        }
      },
    });

    await EmailService.sendProductSubmittedEmail({
      sellerName: `${seller.firstName} ${seller.lastName}`,
      sellerEmail: seller.email,
      productTitle: data.title,
    });

    return product;
  }

  async getProducts(filters?: {
    status?: ProductStatus;
    sellerEmail?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.sellerEmail) {
      where.sellerEmail = filters.sellerEmail;
    }

    if (filters?.search) {
      where.OR = [
        { title: { contains: filters.search } },
        { description: { contains: filters.search } },
      ];
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          { isVip: 'desc' }, 
          { publishedAt: 'desc' },
          { createdAt: 'desc' },
        ],
        include: {
          photos: true,
          seller: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              phone: true,
              isVip: true
            }
          }
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getProductById(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        photos: true,
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isVip: true
          }
        }
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    return product;
  }

  async incrementProductViews(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        photos: true,
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isVip: true
          }
        }
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: { views: { increment: 1 } },
      include: {
        photos: true,
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isVip: true
          }
        }
      },
    });

    return updatedProduct;
  }

  async deleteProduct(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: { photos: true },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    if (product.photos.length > 0) {
      const publicIds = product.photos
        .filter((photo) => photo.publicId)
        .map((photo) => photo.publicId as string);
      
      if (publicIds.length > 0) {
        try {
          await CloudinaryUtil.deleteMultipleImages(publicIds);
        } catch (error) {
          console.error('Error deleting images from Cloudinary:', error);
        }
      }
    }

    await prisma.product.delete({
      where: { id },
    });

    return { message: 'Product deleted successfully' };
  }

  async approveProduct(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        status: ProductStatus.APPROVED,
        publishedAt: new Date(),
      },
      include: {
        photos: true,
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true
          }
        }
      },
    });

    await prisma.notification.create({
      data: {
        type: 'PRODUCT_APPROVED',
        message: `Votre produit "${product.title}" a été approuvé et est maintenant en ligne.`,
        recipientEmail: updatedProduct.seller.email,
        productId: updatedProduct.id,
      },
    });

    await EmailService.sendProductApprovedEmail({
      sellerName: `${updatedProduct.seller.firstName} ${updatedProduct.seller.lastName}`,
      sellerEmail: updatedProduct.seller.email,
      productTitle: updatedProduct.title,
    });

    return updatedProduct;
  }

  async rejectProduct(id: string, reason?: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            email: true,
            firstName: true,
            lastName: true
          }
        }
      }
    });

    if (!product) {
      throw new Error('Product not found');
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        status: ProductStatus.REJECTED,
      },
      include: {
        photos: true,
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true
          }
        }
      },
    });

    const message = reason
      ? `Votre produit "${product.title}" a été rejeté. Raison: ${reason}`
      : `Votre produit "${product.title}" a été rejeté.`;

    await prisma.notification.create({
      data: {
        type: 'PRODUCT_REJECTED',
        message,
        recipientEmail: product.seller.email,
        productId: product.id,
      },
    });

    await EmailService.sendProductRejectedEmail({
      sellerName: `${product.seller.firstName} ${product.seller.lastName}`,
      sellerEmail: product.seller.email,
      productTitle: product.title,
      reason,
    });

    return updatedProduct;
  }

  async getPendingProducts(page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: { status: ProductStatus.PENDING },
        skip,
        take: limit,
        orderBy: { createdAt: 'asc' },
        include: {
          photos: true,
          seller: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              phone: true,
              isVip: true
            }
          }
        },
      }),
      prisma.product.count({ where: { status: ProductStatus.PENDING } }),
    ]);

    return {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async expireOldProducts() {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const expiredProducts = await prisma.product.findMany({
      where: {
        status: ProductStatus.APPROVED,
        publishedAt: {
          lte: oneWeekAgo,
        },
      },
      include: {
        seller: {
          select: {
            email: true,
            firstName: true,
            lastName: true
          }
        }
      }
    });

    await prisma.product.updateMany({
      where: {
        status: ProductStatus.APPROVED,
        publishedAt: {
          lte: oneWeekAgo,
        },
      },
      data: {
        status: ProductStatus.EXPIRED,
      },
    });

    for (const product of expiredProducts) {
      await prisma.notification.create({
        data: {
          type: 'PRODUCT_EXPIRED',
          message: `Votre produit "${product.title}" a expiré.`,
          recipientEmail: product.seller.email,
          productId: product.id,
        },
      });
    }

    return { expired: expiredProducts.length };
  }

  async notifyExpiringProducts() {
    const sixDaysAgo = new Date();
    sixDaysAgo.setDate(sixDaysAgo.getDate() - 6);

    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

    const expiringProducts = await prisma.product.findMany({
      where: {
        status: ProductStatus.APPROVED,
        publishedAt: {
          gte: sixDaysAgo,
          lte: fiveDaysAgo,
        },
      },
      include: {
        seller: {
          select: {
            email: true,
            firstName: true,
            lastName: true
          }
        }
      }
    });

    for (const product of expiringProducts) {
      const existingNotification = await prisma.notification.findFirst({
        where: {
          type: 'PRODUCT_EXPIRING',
          productId: product.id,
          recipientEmail: product.seller.email,
        },
      });

      if (!existingNotification) {
        await prisma.notification.create({
          data: {
            type: 'PRODUCT_EXPIRING',
            message: `Votre produit "${product.title}" expirera dans 1 jour.`,
            recipientEmail: product.seller.email,
            productId: product.id,
          },
        });
      }
    }

    return { notified: expiringProducts.length };
  }
}

export default new ProductService();
