import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';

export default async function DashboardPage() {
  await auth();

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Tableau de bord</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-medium text-gray-700 mb-1">Produits</h2>
          <p className="text-3xl font-bold text-gray-900">0</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-medium text-gray-700 mb-1">Commandes</h2>
          <p className="text-3xl font-bold text-gray-900">0</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-medium text-gray-700 mb-1">Statut boutique</h2>
          <p className="text-sm font-medium text-orange-500">Profil incomplet</p>
        </div>
      </div>

      <div className="mt-8 bg-green-50 border border-green-200 rounded-xl p-6">
        <h2 className="font-semibold text-green-900 mb-2">
          Connectez votre WhatsApp
        </h2>
        <p className="text-green-700 text-sm mb-4">
          Connectez votre compte WhatsApp Business pour importer automatiquement votre catalogue.
        </p>
        <Link
          href="/dashboard/whatsapp"
          className="inline-block bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
        >
          Connecter WhatsApp
        </Link>
      </div>
    </div>
  );
}
