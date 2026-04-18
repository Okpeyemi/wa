'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { apiClient } from '@/lib/api-client';

type State = 'idle' | 'connecting' | 'polling_qr' | 'connected' | 'error';

export default function WhatsappConnectPage() {
  const { getToken } = useAuth();
  const [state, setState] = useState<State>('idle');
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pollStatus = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    try {
      const { state: connState } = await apiClient.getWhatsappStatus(token);
      if (connState === 'open') {
        setState('connected');
        return;
      }
      const { qr: qrData } = await apiClient.getWhatsappQr(token);
      setQr(qrData);
    } catch {
      // keep polling
    }
  }, [getToken]);

  useEffect(() => {
    if (state !== 'polling_qr') return;
    const interval = setInterval(pollStatus, 3000);
    return () => clearInterval(interval);
  }, [state, pollStatus]);

  async function handleConnect() {
    setState('connecting');
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await apiClient.connectWhatsapp(token);
      setState('polling_qr');
    } catch (err) {
      setError((err as Error).message);
      setState('error');
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Connecter WhatsApp</h1>
      <p className="text-gray-500 mb-8">
        Connectez votre WhatsApp Business pour importer automatiquement votre catalogue de produits.
      </p>

      {state === 'idle' && (
        <button
          onClick={handleConnect}
          className="w-full py-3 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 transition-colors"
        >
          Connecter WhatsApp
        </button>
      )}

      {state === 'connecting' && (
        <div className="text-center py-8 text-gray-500">
          <div className="animate-spin w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full mx-auto mb-4" />
          Création de la session...
        </div>
      )}

      {state === 'polling_qr' && (
        <div className="text-center">
          {qr ? (
            <>
              <p className="text-sm text-gray-600 mb-4">
                Ouvrez WhatsApp → Appareils connectés → Scanner ce QR code
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR Code WhatsApp" className="mx-auto rounded-xl border border-gray-200 w-64 h-64" />
              <p className="mt-4 text-xs text-gray-400 animate-pulse">En attente du scan...</p>
            </>
          ) : (
            <div className="py-8 text-gray-500">
              <div className="animate-spin w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full mx-auto mb-4" />
              Génération du QR code...
            </div>
          )}
        </div>
      )}

      {state === 'connected' && (
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">WhatsApp connecté !</h2>
          <p className="text-gray-500">
            Votre catalogue est en cours d'importation. Votre boutique sera en ligne dans quelques minutes.
          </p>
        </div>
      )}

      {state === 'error' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700">
          <p className="font-medium">Erreur de connexion</p>
          <p className="text-sm mt-1">{error}</p>
          <button
            onClick={() => setState('idle')}
            className="mt-3 text-sm font-medium underline"
          >
            Réessayer
          </button>
        </div>
      )}
    </div>
  );
}
