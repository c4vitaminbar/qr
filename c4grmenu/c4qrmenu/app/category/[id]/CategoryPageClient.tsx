'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';
import type { Category } from '@/types';

interface CategoryPageClientProps {
  category: Category;
}

const currencyFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
});

export default function CategoryPageClient({
  category,
}: CategoryPageClientProps) {
  return (
    <main className="min-h-screen p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-16"
      >
        <div className="relative h-64 mb-8 rounded-lg overflow-hidden">
          <Image
            src={category.image || '/logo.png'}
            alt={category.name}
            fill
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-dark to-transparent" />
          <h1 className="absolute bottom-8 left-0 right-0 text-4xl md:text-6xl font-bold glow-text">
            {category.name}
          </h1>
        </div>
        <p className="text-xl text-gray-400">{category.description}</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {category.products.map((product, index) => (
          <motion.div
            key={product.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="card group"
          >
            <div className="relative h-48 mb-4 overflow-hidden rounded-lg">
              <Image
                src={product.image || '/logo.png'}
                alt={product.name}
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-110"
              />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-start">
                <h2 className="text-2xl font-bold text-primary">
                  {product.name}
                </h2>
                <span className="text-xl font-bold text-secondary">
                  {currencyFormatter.format(product.price)}
                </span>
              </div>
              <p className="text-gray-400">{product.description}</p>
              {product.ingredients && (
                <div className="pt-2">
                  <h3 className="text-sm font-semibold text-primary-light mb-1">
                    İçindekiler:
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {product.ingredients.map((ingredient) => (
                      <span
                        key={ingredient}
                        className="text-xs px-2 py-1 rounded-full bg-dark-lighter text-gray-400"
                      >
                        {ingredient}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {product.energy && (
                <div className="text-sm text-secondary-light">
                  Enerji: {product.energy}
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </main>
  );
}
