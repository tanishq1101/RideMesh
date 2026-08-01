import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const providers = [
  {
    code: 'mock-uber',
    name: 'Uber Sandbox',
    environment: 'SANDBOX' as const,
    status: 'ENABLED' as const,
    requiresAccountLink: false,
  },
  {
    code: 'mock-ola',
    name: 'Ola Sandbox',
    environment: 'SANDBOX' as const,
    status: 'ENABLED' as const,
    requiresAccountLink: false,
  },
  {
    code: 'mock-rapido',
    name: 'Rapido Sandbox',
    environment: 'SANDBOX' as const,
    status: 'ENABLED' as const,
    requiresAccountLink: false,
  },
  ...['uber', 'ola', 'rapido'].map((code) => ({
    code,
    name: code.charAt(0).toUpperCase() + code.slice(1),
    environment: 'PRODUCTION' as const,
    status: 'BLOCKED_BY_PROVIDER_APPROVAL' as const,
    requiresAccountLink: true,
  })),
];

async function main(): Promise<void> {
  for (const provider of providers) {
    await prisma.provider.upsert({
      where: { code: provider.code },
      update: provider,
      create: provider,
    });
  }
}

main()
  .finally(async () => prisma.$disconnect())
  .catch((error: unknown) => {
    console.error('Seed failed');
    throw error;
  });

