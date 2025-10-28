export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  ingredients?: string[];
  category: string;
  energy?: string;
  tags?: string[];
}

export interface Category {
  id: string;
  name: string;
  description: string;
  image: string;
  products: Product[];
}
