'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import type { Category } from '@/types';

type CategorySummary = Pick<Category, 'id' | 'name' | 'description' | 'image'>;

interface HomePageClientProps {
  categories: CategorySummary[];
}

export default function HomePageClient({ categories }: HomePageClientProps) {
  return (
    <main className="min-h-screen p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-16"
      >
        <Image
          src="/logo.png"
          alt="C4 Vitamin Bar"
          width={200}
          height={200}
          className="mx-auto mb-8"
        />
        <h1 className="text-4xl md:text-6xl font-bold glow-text mb-4">C4 Vitamin Bar</h1>
        <p className="text-xl text-gray-400">Geleceğin enerjisini keşfet</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {categories.map((category, index) => (
          <motion.div
            key={category.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="category-card group"
          >
            <Link href={`/category/${category.id}`} className="block h-full">
              <div className="relative h-48 mb-4 overflow-hidden rounded-lg">
                <Image
                  src={category.image || '/logo.png'}
                  alt={category.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-110"
                />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-primary">{category.name}</h2>
              <p className="text-gray-400">{category.description}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </main>
  );
}
