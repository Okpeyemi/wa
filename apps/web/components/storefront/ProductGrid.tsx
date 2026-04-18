import { ProductCard } from './ProductCard';
import type { ProductPublic } from '@/lib/api-client';

export function ProductGrid({ products }: { products: ProductPublic[] }) {
  if (products.length === 0) {
    return (
      <div className="py-16 text-center text-gray-400">
        <p className="text-lg">Aucun produit disponible pour l'instant.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
