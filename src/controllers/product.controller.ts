import { Request, Response } from 'express';
import productService from '../services/product.service';
import { ProductStatus } from '@prisma/client';
import CloudinaryUtil from '../utils/cloudinary.util';

export class ProductController {
  async createProduct(req: Request, res: Response) {
    try {
      console.log('=== CREATE PRODUCT REQUEST ===');
      console.log('Body:', req.body);
      console.log('Files:', req.files);
      console.log('User:', (req as any).user);

      const { title, description } = req.body;
      const userId = (req as any).user?.id;

      console.log('Extracted data:', { title, description, userId });

      if (!title || !description) {
        return res.status(400).json({ error: 'Title and description are required' });
      }

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: 'At least one photo is required' });
      }

      if (files.length > 5) {
        return res.status(400).json({ error: 'Maximum 5 photos allowed' });
      }

      const uploadedPhotos = await CloudinaryUtil.uploadMultipleImages(files);

      const product = await productService.createProduct({
        title,
        description,
        sellerId: userId,
        photos: uploadedPhotos,
      });

      res.status(201).json({
        message: 'Product submitted successfully. It will be reviewed by our team.',
        product,
      });
    } catch (error: any) {
      console.error('Error creating product:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async getProducts(req: Request, res: Response) {
    try {
      const { status, search, page, limit } = req.query;

      const filters: any = {
        status: status as ProductStatus | undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      };

      if (!filters.status) {
        filters.status = ProductStatus.APPROVED;
      }

      const result = await productService.getProducts(filters);
      res.json(result);
    } catch (error: any) {
      console.error('Error fetching products:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async getCurrentSellerProducts(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { status, search, page, limit } = req.query;

      const filters: any = {
        sellerId: userId,
        status: status as ProductStatus | undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      };

      const result = await productService.getProducts(filters);
      res.json(result);
    } catch (error: any) {
      console.error('Error fetching current seller products:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async getProductById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const product = await productService.getProductById(id);
      res.json(product);
    } catch (error: any) {
      console.error('Error fetching product:', error);
      if (error.message === 'Product not found') {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async incrementProductViews(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const product = await productService.incrementProductViews(id);
      res.json(product);
    } catch (error: any) {
      console.error('Error incrementing product views:', error);
      if (error.message === 'Product not found') {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async deleteProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await productService.deleteProduct(id);
      res.json(result);
    } catch (error: any) {
      console.error('Error deleting product:', error);
      if (error.message === 'Product not found') {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async getPendingProducts(req: Request, res: Response) {
    try {
      const { page, limit } = req.query;

      const result = await productService.getPendingProducts(
        page ? parseInt(page as string) : undefined,
        limit ? parseInt(limit as string) : undefined
      );

      res.json(result);
    } catch (error: any) {
      console.error('Error fetching pending products:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async approveProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const product = await productService.approveProduct(id);
      res.json(product);
    } catch (error: any) {
      console.error('Error approving product:', error);
      if (error.message === 'Product not found') {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }

  async rejectProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      const product = await productService.rejectProduct(id, reason);
      res.json(product);
    } catch (error: any) {
      console.error('Error rejecting product:', error);
      if (error.message === 'Product not found') {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  }
}

export default new ProductController();
