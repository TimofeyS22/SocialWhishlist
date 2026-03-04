import { PublicWishlistView } from "@/components/public-wishlist";

export default async function PublicWishlistPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-8">
      <PublicWishlistView slug={slug} />
    </main>
  );
}
