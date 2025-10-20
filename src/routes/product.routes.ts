import { Router } from 'express';
import productController from '../controllers/product.controller';
import { authenticateToken } from '../middlewares/auth.middleware';
import { requireRole, requireModerator, canPerformAdminActions } from '../middlewares/rbac.middleware';
import { UserRole } from '@prisma/client';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

const uploadDir = path.join(__dirname, '../../public/uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, 
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  },
});

router.get('/', productController.getProducts.bind(productController));

router.get(
  '/seller',
  authenticateToken,
  productController.getCurrentSellerProducts.bind(productController)
);

router.get('/:id', productController.getProductById.bind(productController));

router.post('/:id/view', productController.incrementProductViews.bind(productController));

router.post(
  '/',
  authenticateToken,
  upload.array('photos', 5), 
  productController.createProduct.bind(productController)
);

router.get(
  '/moderation/pending',
  authenticateToken,
  requireModerator,
  productController.getPendingProducts.bind(productController)
);

router.post(
  '/:id/approve',
  authenticateToken,
  requireModerator,
  productController.approveProduct.bind(productController)
);

router.post(
  '/:id/reject',
  authenticateToken,
  requireModerator,
  productController.rejectProduct.bind(productController)
);

router.delete(
  '/:id',
  authenticateToken,
  canPerformAdminActions,
  productController.deleteProduct.bind(productController)
);

export default router;
