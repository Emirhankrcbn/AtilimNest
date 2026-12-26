// Bu endpoint artık kullanılmıyor.
export async function POST() {
  return new Response(JSON.stringify({ error: 'Bu endpoint kaldırıldı.' }), { status: 410 });
}
