import Image from 'next/image';
import type { ProductPublic } from '@/lib/api-client';

export function ProductCard({ product }: { product: ProductPublic }) {
  const formattedPrice = product.price.toLocaleString('fr-FR') + ' FCFA';

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative aspect-square bg-gray-100">
        {product.images[0] ? (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 50vw, 33vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 text-4xl">
            🛍️
          </div>
        )}
        {product.stockStatus === 'out_of_stock' && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="text-white text-sm font-medium">Épuisé</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="font-medium text-gray-900 text-sm line-clamp-2">{product.name}</h3>
        <p className="mt-1 text-green-700 font-semibold text-sm">{formattedPrice}</p>
        <button
          disabled={product.stockStatus === 'out_of_stock'}
          className="mt-2 w-full py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Commander
        </button>
      </div>
    </div>
  );
}
