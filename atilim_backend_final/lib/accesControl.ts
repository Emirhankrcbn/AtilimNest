import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function checkNoteAccess(noteId: string) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value },
      },
    }
  );

 
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { hasAccess: false, reason: 'unauthorized' };


  const { data: note, error: noteError } = await supabase
    .from('notes')
    .select('price, author_id')
    .eq('id', noteId)
    .single();

  if (noteError || !note) return { hasAccess: false, reason: 'not_found' };

  
  if (note.author_id === user.id) return { hasAccess: true, reason: 'author' };

  
  if (note.price === 0) return { hasAccess: true, reason: 'free' };

  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('status, expires_at')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .gte('expires_at', new Date().toISOString()) 
    .single();

  if (subscription) return { hasAccess: true, reason: 'subscription' };

  
  const { data: purchase } = await supabase
    .from('purchases')
    .select('id')
    .eq('user_id', user.id)
    .eq('note_id', noteId)
    .single();

  if (purchase) return { hasAccess: true, reason: 'purchased' };

  
  return { hasAccess: false, reason: 'payment_required' };
}

// pdf'i ekrana basmadan önce checkNoteAcces fonksiyonunu çağırılarak kullanılacak