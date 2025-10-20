import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function updateUserPasswords() {
  try {
    console.log('🔄 Mise à jour des mots de passe utilisateurs...');

    const hashedPassword = await bcrypt.hash('pass123', 10);

    const updateResult = await prisma.user.updateMany({
      data: {
        password: hashedPassword
      }
    });

    console.log(`✅ Mots de passe mis à jour pour ${updateResult.count} utilisateurs`);

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true
      },
      orderBy: { createdAt: 'asc' }
    });

    console.log('\n📋 Utilisateurs actuels :');
    users.forEach(user => {
      console.log(`- ${user.firstName} ${user.lastName} (${user.email}) - Rôle: ${user.role}`);
    });

    const adminData = {
      email: 'admin@fotoljay.com',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'Fotoljay',
      role: 'ADMIN' as const,
      phone: '+221771234567',
      isActive: true
    };

    const moderatorData = {
      email: 'moderator@fotoljay.com',
      password: hashedPassword,
      firstName: 'Modérateur',
      lastName: 'Fotoljay',
      role: 'MODERATOR' as const,
      phone: '+221771234568',
      isActive: true
    };

    const admin = await prisma.user.upsert({
      where: { email: adminData.email },
      update: adminData,
      create: adminData
    });

    const moderator = await prisma.user.upsert({
      where: { email: moderatorData.email },
      update: moderatorData,
      create: moderatorData
    });

    console.log('\n✅ Comptes créés/mis à jour :');
    console.log(`- Admin: ${admin.email} (pass123)`);
    console.log(`- Modérateur: ${moderator.email} (pass123)`);

    try {
      await prisma.user.deleteMany({
        where: { email: 'system-admin@fotoljay.com' }
      });
      console.log('\n🗑️ Compte système automatique supprimé');
    } catch (error) {
      console.log('\nℹ️ Aucun compte système à supprimer');
    }

    
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  } catch (error) {
    console.error('❌ Erreur lors de la mise à jour:', error);
  } finally {
    await prisma.$disconnect();
  }
}

updateUserPasswords();
