import cron from 'node-cron';
import productService from '../services/product.service';

export class CronService {
  static init() {
    cron.schedule('0 0 * * *', async () => {
      console.log('Running cron job: Expiring old products...');
      try {
        const result = await productService.expireOldProducts();
        console.log(`Cron job completed: ${result.expired} products expired`);
      } catch (error) {
        console.error('Error in cron job (expiring products):', error);
      }
    });

    cron.schedule('0 10 * * *', async () => {
      console.log('Running cron job: Notifying expiring products...');
      try {
        const result = await productService.notifyExpiringProducts();
        console.log(`Cron job completed: ${result.notified} users notified`);
      } catch (error) {
        console.error('Error in cron job (notifying expiring products):', error);
      }
    });

    console.log('Cron jobs initialized');
  }
}
