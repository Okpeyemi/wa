import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { nameFr: 'Alimentation', slug: 'alimentation' },
    { nameFr: 'Textile & Mode', slug: 'textile-mode' },
    { nameFr: 'Électronique', slug: 'electronique' },
    { nameFr: 'Beauté & Cosmétiques', slug: 'beaute-cosmetiques' },
    { nameFr: 'Artisanat', slug: 'artisanat' },
    { nameFr: 'Mobilier & Décoration', slug: 'mobilier-decoration' },
    { nameFr: 'Services', slug: 'services' },
    { nameFr: 'Agriculture', slug: 'agriculture' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  console.log('Seed complete — 8 categories created.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
