"use client";

import { useParams } from 'next/navigation';
import { CollectionDetail } from '@/components/collections/CollectionDetail';

export default function CollectionPage() {
  const { slug } = useParams<{ slug: string }>();
  return <CollectionDetail slug={slug} />;
}
