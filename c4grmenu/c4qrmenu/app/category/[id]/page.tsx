import { notFound } from 'next/navigation';
import CategoryPageClient from './CategoryPageClient';
import { getCategories, getCategoryById } from '@/lib/menuData';

export const revalidate = 0;

interface CategoryPageProps {
  params: {
    id: string;
  };
}

export async function generateStaticParams() {
  const categories = await getCategories();

  return categories.map((category) => ({
    id: category.id,
  }));
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { id } = await params;
  const category = await getCategoryById(id);
  
  if (!category) {
    notFound();
  }

  return <CategoryPageClient category={category} />;
}
