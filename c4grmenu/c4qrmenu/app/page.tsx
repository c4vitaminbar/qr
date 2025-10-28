import HomePageClient from '@/components/HomePageClient';
import { getCategories } from '@/lib/menuData';

export const revalidate = 0;

export default async function Home() {
  const categories = await getCategories();

  const categorySummaries = categories.map(({ id, name, description, image }) => ({
    id,
    name,
    description,
    image,
  }));

  return <HomePageClient categories={categorySummaries} />;
}
